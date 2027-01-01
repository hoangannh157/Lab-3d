from __future__ import annotations

import base64
import json
import os
import re
import threading
import time
from pathlib import Path
from typing import Any

import httpx
from dotenv import load_dotenv

REPO_ROOT = Path(__file__).resolve().parents[1]
BACKEND_ENV = REPO_ROOT / "backend" / ".env"

load_dotenv(BACKEND_ENV)


class GeminiPipelineClient:
    """
    Client dùng chung cho Data Pipeline (Đợt 0):
    - Xoay vòng tự động toàn bộ GEMINI_API_KEYS từ backend/.env
    - Tự retry + exponential backoff khi gặp 429 / 500 / 503 / timeout
    - Hỗ trợ Vision (PNG -> JSON / Markdown) và Embedding (gemini-embedding-001, 768 dims)
    """

    def __init__(self) -> None:
        raw_list = os.getenv("GEMINI_API_KEYS", "").strip()
        single = os.getenv("GEMINI_API_KEY", "").strip()
        keys = [k.strip() for k in raw_list.split(",") if k.strip()]
        if single and single not in keys:
            keys.append(single)
        if not keys:
            raise RuntimeError(
                "Không tìm thấy GEMINI_API_KEYS hoặc GEMINI_API_KEY trong backend/.env"
            )
        self._keys = keys
        self._index = 0
        self._lock = threading.Lock()
        self.vision_model = os.getenv("GEMINI_MODEL", "gemini-2.5-flash").strip() or "gemini-2.5-flash"
        self.embed_model = os.getenv("GEMINI_EMBED_MODEL", "gemini-embedding-001").strip() or "gemini-embedding-001"

    @property
    def key_count(self) -> int:
        return len(self._keys)

    def _next_key_order(self) -> list[tuple[int, str]]:
        with self._lock:
            n = len(self._keys)
            start = self._index % n
            self._index = (self._index + 1) % n
            return [((start + i) % n, self._keys[(start + i) % n]) for i in range(n)]

    def _post_with_rotation(
        self,
        endpoint_template: str,
        payload: dict[str, Any],
        timeout: float = 45.0,
        max_rounds: int = 6,
    ) -> dict[str, Any]:
        last_err: str = "Unknown error"
        with httpx.Client(timeout=timeout) as client:
            for round_idx in range(max_rounds):
                hit_rate_limit = False
                for key_idx, api_key in self._next_key_order():
                    url = endpoint_template.format(key=api_key)
                    try:
                        resp = client.post(url, json=payload)
                        if resp.status_code == 200:
                            return resp.json()
                        last_err = f"HTTP {resp.status_code} (key #{key_idx + 1})"
                        if resp.status_code == 429:
                            hit_rate_limit = True
                            continue
                        if resp.status_code in (401, 403, 500, 502, 503, 504):
                            continue
                        resp.raise_for_status()
                    except httpx.HTTPError as exc:
                        last_err = f"{type(exc).__name__} (key #{key_idx + 1})"
                        continue
                wait_s = min(62.0, 12.0 * (round_idx + 1)) if hit_rate_limit else min(15.0, 2.0 * (2**round_idx))
                time.sleep(wait_s)

        raise RuntimeError(f"Gọi Gemini API thất bại sau {max_rounds} vòng xoay key: {last_err}")

    @staticmethod
    def _extract_text(response_json: dict[str, Any]) -> str:
        candidates = response_json.get("candidates") or []
        if not candidates:
            return ""
        cand = candidates[0]
        parts = cand.get("content", {}).get("parts") or []
        text = "".join(
            p.get("text", "") for p in parts if isinstance(p, dict) and not p.get("thought")
        ).strip()
        if not text:
            finish = cand.get("finishReason", "UNKNOWN")
            raise ValueError(f"EMPTY_RESPONSE:{finish}")
        return text

    @staticmethod
    def parse_json_text(raw_text: str) -> Any:
        cleaned = raw_text.strip()
        fence = re.search(r"```(?:json)?\s*([\s\S]*?)```", cleaned)
        if fence:
            cleaned = fence.group(1).strip()
        try:
            return json.loads(cleaned, strict=False)
        except json.JSONDecodeError:
            # Sửa các backslash LaTeX chưa escape trong JSON (vd: \xrightarrow, \circ, \cdot, \Omega)
            fixed = re.sub(r'(?<!\\)\\(?!["\\/bfnrtu])', r"\\\\", cleaned)
            try:
                return json.loads(fixed, strict=False)
            except json.JSONDecodeError:
                # Fallback mạnh hơn: thoát mọi backslash đơn không phải chuỗi escape JSON hợp lệ
                fixed2 = re.sub(r'\\(?!(?:["\\/bfnrt]|u[0-9a-fA-F]{4}))', r"\\\\", cleaned)
                return json.loads(fixed2, strict=False)

    def generate_vision_json(
        self,
        prompt: str,
        png_images: list[bytes],
        temperature: float = 0.1,
        max_output_tokens: int = 8192,
    ) -> Any:
        parts: list[dict[str, Any]] = [{"text": prompt}]
        for img_bytes in png_images:
            parts.append(
                {
                    "inlineData": {
                        "mimeType": "image/png",
                        "data": base64.b64encode(img_bytes).decode("ascii"),
                    }
                }
            )
        payload = {
            "contents": [{"role": "user", "parts": parts}],
            "generationConfig": {
                "temperature": temperature,
                "maxOutputTokens": max_output_tokens,
                "responseMimeType": "application/json",
                "thinkingConfig": {"thinkingBudget": 0},
            },
        }
        endpoint = (
            f"https://generativelanguage.googleapis.com/v1beta/models/"
            f"{self.vision_model}:generateContent?key={{key}}"
        )
        data = self._post_with_rotation(endpoint, payload, timeout=90.0)
        text = self._extract_text(data)
        return self.parse_json_text(text)

    def generate_text_json(
        self,
        prompt: str,
        temperature: float = 0.1,
        max_output_tokens: int = 4096,
    ) -> Any:
        payload = {
            "contents": [{"role": "user", "parts": [{"text": prompt}]}],
            "generationConfig": {
                "temperature": temperature,
                "maxOutputTokens": max_output_tokens,
                "responseMimeType": "application/json",
                "thinkingConfig": {"thinkingBudget": 0},
            },
        }
        endpoint = (
            f"https://generativelanguage.googleapis.com/v1beta/models/"
            f"{self.vision_model}:generateContent?key={{key}}"
        )
        data = self._post_with_rotation(endpoint, payload, timeout=60.0)
        text = self._extract_text(data)
        return self.parse_json_text(text)

    def embed_text(self, text: str, output_dim: int = 768) -> list[float]:
        payload = {
            "model": f"models/{self.embed_model}",
            "content": {"parts": [{"text": text[:8000]}]},
            "outputDimensionality": output_dim,
        }
        endpoint = (
            f"https://generativelanguage.googleapis.com/v1beta/models/"
            f"{self.embed_model}:embedContent?key={{key}}"
        )
        data = self._post_with_rotation(endpoint, payload, timeout=30.0)
        values = data.get("embedding", {}).get("values")
        if not isinstance(values, list) or len(values) != output_dim:
            raise RuntimeError(
                f"Embedding trả về không khớp số chiều kỳ vọng ({output_dim}): nhận {len(values) if isinstance(values, list) else 'None'}"
            )
        return values
