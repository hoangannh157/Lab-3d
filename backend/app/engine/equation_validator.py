"""
Kiểm định cân bằng nguyên tử cho phương trình hóa học (dùng cho Admin CMS & Rule Engine).
Hỗ trợ công thức có ngoặc (Cu(OH)2, Al2(SO4)3), chỉ số dưới Unicode (H₂O), mũi tên (-> / → / ⇌),
trạng thái (s)/(l)/(g)/(aq), và dấu kết tủa/bay hơi (↓/↑/v/^).
"""
from __future__ import annotations

import re
from collections import defaultdict

_SUBSCRIPT_MAP = str.maketrans("₀₁₂₃₄₅₆₇₈₉", "0123456789")


def _normalize_equation(equation: str) -> str:
    cleaned = equation.strip().translate(_SUBSCRIPT_MAP)
    # Remove LaTeX \ce{...} wrapper if provided
    cleaned = re.sub(r"\\ce\{([^}]+)\}", r"\1", cleaned)
    cleaned = cleaned.replace("\\rightarrow", "->").replace("\\longrightarrow", "->")
    cleaned = cleaned.replace("\\downarrow", "↓").replace("\\uparrow", "↑")
    return cleaned


def parse_formula(formula: str) -> dict[str, int]:
    """Tách công thức hóa học (hỗ trợ ngoặc đơn như Cu(OH)2, Al2(SO4)3) thành số nguyên tử."""
    s = re.sub(r"[↑↓\s]+$", "", formula.strip())
    tokens = re.findall(r"([A-Z][a-z]?|\(|\)|\d+)", s)
    stack: list[dict[str, int]] = [defaultdict(int)]
    i = 0
    while i < len(tokens):
        tok = tokens[i]
        if tok == "(":
            stack.append(defaultdict(int))
            i += 1
        elif tok == ")":
            if len(stack) == 1:
                i += 1
                continue
            group = stack.pop()
            mult = 1
            if i + 1 < len(tokens) and tokens[i + 1].isdigit():
                mult = int(tokens[i + 1])
                i += 2
            else:
                i += 1
            for elem, count in group.items():
                stack[-1][elem] += count * mult
        elif re.match(r"^[A-Z][a-z]?$", tok):
            count = 1
            if i + 1 < len(tokens) and tokens[i + 1].isdigit():
                count = int(tokens[i + 1])
                i += 2
            else:
                i += 1
            stack[-1][tok] += count
        else:
            i += 1
    return dict(stack[0])


def parse_side(side_str: str) -> dict[str, int]:
    """Tính tổng nguyên tử của một vế phương trình (vd: 'CuSO4 + 2NaOH')."""
    total: dict[str, int] = defaultdict(int)
    terms = [t.strip() for t in side_str.split("+") if t.strip()]
    for term in terms:
        cleaned = re.sub(r"\s*(\(s\)|\(l\)|\(g\)|\(aq\)|v|\^|↓|↑)\s*$", "", term).strip()
        m = re.match(r"^(\d+)\s*(.+)$", cleaned)
        coeff = int(m.group(1)) if m else 1
        formula = m.group(2) if m else cleaned
        atoms = parse_formula(formula)
        for elem, cnt in atoms.items():
            total[elem] += cnt * coeff
    return dict(total)


def validate_chemical_equation(equation: str) -> tuple[bool, str, dict[str, int], dict[str, int]]:
    """
    Kiểm tra cân bằng nguyên tử hai vế của phương trình hóa học.
    Trả về: (is_valid, message_vi, lhs_atoms, rhs_atoms).
    """
    norm = _normalize_equation(equation)
    parts = re.split(r"->|→|⇌|=", norm)
    if len(parts) != 2:
        return (
            False,
            f"Sai cú pháp mũi tên phản ứng (cần đúng 1 mũi tên '->' hoặc '→'): '{equation}'",
            {},
            {},
        )
    lhs = parse_side(parts[0])
    rhs = parse_side(parts[1])
    if not lhs or not rhs:
        return (
            False,
            f"Không tách được công thức chất tham gia hoặc sản phẩm trong: '{equation}'",
            lhs,
            rhs,
        )
    if lhs != rhs:
        diffs: list[str] = []
        for elem in sorted(set(lhs.keys()) | set(rhs.keys())):
            lc = lhs.get(elem, 0)
            rc = rhs.get(elem, 0)
            if lc != rc:
                diffs.append(f"{elem}: trái {lc} ≠ phải {rc}")
        return (
            False,
            f"Phương trình mất cân bằng nguyên tử ({'; '.join(diffs)}).",
            lhs,
            rhs,
        )
    summary = ", ".join(f"{k}={v}" for k, v in sorted(lhs.items()))
    return True, f"Phương trình cân bằng nguyên tử hợp lệ ({summary}).", lhs, rhs
