import json
import re
from collections import defaultdict
from pathlib import Path


def parse_formula(formula: str) -> dict[str, int]:
    """Tách công thức hóa học (hỗ trợ ngoặc đơn như Cu(OH)2, Al2(SO4)3) thành số nguyên tử."""
    # Bỏ ký hiệu trạng thái mũi tên nếu còn sót
    formula = re.sub(r"[↑↓\(\s\)]+$", "", formula.strip())
    # Nhưng giữ ngoặc nhóm hóa học hợp lệ
    tokens = re.findall(r"([A-Z][a-z]?|\(|\)|\d+)", formula)
    stack: list[dict[str, int]] = [defaultdict(int)]
    i = 0
    while i < len(tokens):
        tok = tokens[i]
        if tok == "(":
            stack.append(defaultdict(int))
            i += 1
        elif tok == ")":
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
    total = defaultdict(int)
    terms = [t.strip() for t in side_str.split("+") if t.strip()]
    for term in terms:
        # Bỏ ký hiệu kết tủa/khí và trạng thái (s), (l), (g), (aq)
        cleaned = re.sub(r"\s*(\(s\)|\(l\)|\(g\)|\(aq\)|v|\^|↓|↑)\s*$", "", term)
        m = re.match(r"^(\d+)\s*(.+)$", cleaned)
        coeff = int(m.group(1)) if m else 1
        formula = m.group(2) if m else cleaned
        atoms = parse_formula(formula)
        for elem, cnt in atoms.items():
            total[elem] += cnt * coeff
    return dict(total)


def validate_equation(equation: str) -> tuple[bool, str]:
    """Kiểm tra cân bằng nguyên tử hai vế của phương trình hóa học."""
    parts = re.split(r"->|→|⇌", equation)
    if len(parts) != 2:
        return False, f"Sai cú pháp mũi tên phản ứng: '{equation}'"
    lhs = parse_side(parts[0])
    rhs = parse_side(parts[1])
    if not lhs or not rhs:
        return False, f"Không tách được chất tham gia/sản phẩm: '{equation}'"
    if lhs != rhs:
        return False, f"MẤT CÂN BẰNG: Vế trái {lhs} != Vế phải {rhs}"
    return True, f"HỢP LỆ: {lhs}"


if __name__ == "__main__":
    # Kiểm thử nhanh 5 phương trình mẫu (cố tình cài 1 phương trình sai để kiểm chứng script)
    samples = [
        "CuSO4 + 2NaOH -> Cu(OH)2↓ + Na2SO4",
        "NaHCO3 + CH3COOH -> CH3COONa + H2O + CO2↑",
        "CaCO3 + 2HCl -> CaCl2 + H2O + CO2↑",
        "Fe + CuSO4 -> FeSO4 + Cu↓",
        "CuSO4 + NaOH -> Cu(OH)2↓ + Na2SO4",  # Cố tình thiếu hệ số 2 để test bắt lỗi
    ]
    for eq in samples:
        ok, msg = validate_equation(eq)
        status = "[PASS]" if ok else "[FAIL]"
        print(f"{status} {eq}\n       -> {msg}")
