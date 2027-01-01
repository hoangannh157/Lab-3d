"""
Unit tests cho Admin CMS API (`backend/app/routers/admin.py`):
  (a) Chặn 401 khi thiếu hoặc sai header X-Admin-Key
  (b) Chặn 400 khi nhập phương trình hóa học mất cân bằng (`H2 + O2 -> H2O`)
  (c) CRUD đầy đủ 1 bài `realworld_lessons` mẫu trên Supabase rồi tự dọn sạch dữ liệu test.
"""
from __future__ import annotations

import os
import sys
import unittest
from pathlib import Path

from fastapi.testclient import TestClient

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.main import app


class TestAdminCmsApi(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.client = TestClient(app)
        cls.admin_key = (
            os.getenv("ADMIN_SECRET", "").strip()
            or os.getenv("ADMIN_API_KEY", "").strip()
        )
        if not cls.admin_key:
            os.environ["ADMIN_SECRET"] = "test-admin-secret-local"
            cls.admin_key = "test-admin-secret-local"
        cls.headers = {"X-Admin-Key": cls.admin_key}

    def test_01_unauthorized_without_or_wrong_key(self) -> None:
        res_missing = self.client.post(
            "/api/admin/verify",
            json={"pin": ""},
        )
        self.assertEqual(res_missing.status_code, 401)

        res_wrong = self.client.post(
            "/api/admin/rules",
            headers={"X-Admin-Key": "wrong-pin-000"},
            json={
                "id": "rule_unauth_test",
                "reactantIds": ["hcl_aq", "naoh_aq"],
                "kind": "chemical",
                "equationLatex": "HCl + NaOH -> NaCl + H2O",
                "phenomenonVi": "Test unauthorized",
            },
        )
        self.assertEqual(res_wrong.status_code, 401)

        res_ok = self.client.post("/api/admin/verify", headers=self.headers)
        self.assertEqual(res_ok.status_code, 200)
        self.assertTrue(res_ok.json().get("ok"))

    def test_02_reject_unbalanced_chemical_equation(self) -> None:
        res_bad = self.client.post(
            "/api/admin/rules",
            headers=self.headers,
            json={
                "id": "rule_bad_balance_test",
                "reactantIds": ["water_l"],
                "kind": "chemical",
                "equationLatex": "H2 + O2 -> H2O",
                "phenomenonVi": "Phương trình sai cân bằng O (trái 2 ≠ phải 1)",
            },
        )
        self.assertEqual(res_bad.status_code, 400)
        detail = res_bad.json().get("detail", {})
        self.assertEqual(detail.get("error"), "UNBALANCED_EQUATION")

        res_check_ok = self.client.post(
            "/api/admin/validate-equation",
            headers=self.headers,
            json={"equation": "2H2 + O2 -> 2H2O"},
        )
        self.assertEqual(res_check_ok.status_code, 200)
        self.assertTrue(res_check_ok.json().get("valid"))

    def test_03_crud_realworld_lesson_on_supabase_and_cleanup(self) -> None:
        test_id = "rw_unit_test_cms_demo"
        create_payload = {
            "id": test_id,
            "subject": "chemistry",
            "grade": 8,
            "title": "Bài kiểm thử CMS: Muối ăn hòa tan",
            "subtitle": "KHTN 8 • Bài mẫu kiểm thử tự động",
            "formula_badge": "NaCl(s) → Na⁺ + Cl⁻",
            "template_type": "compare_two",
            "template_config": {
                "leftLabel": "Nước lạnh (20 °C)",
                "leftResult": "Tan chậm",
                "rightLabel": "Nước nóng (70 °C)",
                "rightResult": "Tan nhanh hơn rõ rệt",
            },
            "mechanism_text": "Nhiệt độ cao làm các phân tử chuyển động nhanh hơn giúp muối tan nhanh.",
            "safety_text": "Cẩn thận khi dùng nước nóng để tránh bỏng.",
            "narration_steps": {
                "step1": "Hãy so sánh tốc độ tan muối trong nước lạnh và nước nóng.",
                "step2": "Khi tăng nhiệt độ, các phân tử nước va chạm mạnh giúp muối tan nhanh.",
                "step3": "Em hãy bấm so sánh hai cốc nước ngay bên dưới.",
            },
            "sgk_page_label": "KHTN 8, tr. 32",
            "image_url": "",
            "linked_rule_ids": [],
            "is_active": True,
        }

        try:
            # CREATE
            res_create = self.client.post(
                "/api/admin/realworld-lessons",
                headers=self.headers,
                json=create_payload,
            )
            self.assertEqual(res_create.status_code, 200, res_create.text)
            self.assertEqual(res_create.json().get("id"), test_id)

            # READ via public unified /api/catalog/all
            res_cat = self.client.get("/api/catalog/all?refresh=true")
            self.assertEqual(res_cat.status_code, 200)
            lessons = res_cat.json().get("realworld_lessons", [])
            found = next((item for item in lessons if item["id"] == test_id), None)
            self.assertIsNotNone(found, "Bài mẫu vừa tạo phải xuất hiện trong GET /api/catalog/all")
            self.assertEqual(found["title"], create_payload["title"])

            # UPDATE
            create_payload["title"] = "Bài kiểm thử CMS (Đã cập nhật)"
            res_upd = self.client.put(
                f"/api/admin/realworld-lessons/{test_id}",
                headers=self.headers,
                json=create_payload,
            )
            self.assertEqual(res_upd.status_code, 200)

            res_cat_after = self.client.get("/api/catalog/all?refresh=true")
            updated = next(
                (item for item in res_cat_after.json().get("realworld_lessons", []) if item["id"] == test_id),
                None,
            )
            self.assertIsNotNone(updated)
            self.assertEqual(updated["title"], "Bài kiểm thử CMS (Đã cập nhật)")
        finally:
            # DELETE cleanup so Supabase stays 100% spotless
            res_del = self.client.delete(
                f"/api/admin/realworld-lessons/{test_id}",
                headers=self.headers,
            )
            self.assertEqual(res_del.status_code, 200)

        res_cat_final = self.client.get("/api/catalog/all?refresh=true")
        remaining = [
            item for item in res_cat_final.json().get("realworld_lessons", []) if item["id"] == test_id
        ]
        self.assertEqual(len(remaining), 0)


if __name__ == "__main__":
    unittest.main()
