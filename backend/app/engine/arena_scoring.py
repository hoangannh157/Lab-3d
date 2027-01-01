"""
Công thức chấm điểm sư phạm LabX Arena & Danh mục 8 thử thách thi đấu chuẩn SGK KHTN 6–9.
TUYỆT ĐỐI KHÔNG dùng AI chấm điểm — 100% xác định & công bằng.
"""

from __future__ import annotations

from typing import Any


ARENA_CHALLENGES: list[dict[str, Any]] = [
    {
        "id": "chem_1_precipitate",
        "subject": "chemistry",
        "grade": 8,
        "code": "Hóa 1",
        "titleVi": "Pha chế kết tủa xanh lam không sinh khí",
        "missionVi": "Hãy chọn đúng 2 hóa chất đổ vào cốc để tạo kết tủa keo xanh lam Cu(OH)2 lắng xuống đáy mà KHÔNG có bọt khí thoát ra.",
        "hintVi": "Kết hợp dung dịch muối copper(II) sulfate với một base mạnh tan trong nước.",
        "sgkRef": "KHTN 8 - KNTT, tr. 53",
        "targetSummaryVi": "CuSO4 + 2NaOH -> Cu(OH)2↓ + Na2SO4 (bubbleRate = 0)",
    },
    {
        "id": "chem_2_everyday_co2",
        "subject": "chemistry",
        "grade": 8,
        "code": "Hóa 2",
        "titleVi": "Tạo khí CO2 từ vật phẩm đời thường",
        "missionVi": "Sử dụng đúng 2 vật phẩm đời thường có trong nhà bếp để xảy ra phản ứng hóa học sủi bọt khí carbon dioxide (CO2) mạnh.",
        "hintVi": "Phân biệt phản ứng hóa học (Baking Soda + Giấm ăn) với biến đổi vật lý (Coca-Cola + Mentos).",
        "sgkRef": "KHTN 8 - KNTT, tr. 51",
        "targetSummaryVi": "NaHCO3 + CH3COOH -> CH3COONa + H2O + CO2↑",
    },
    {
        "id": "chem_3_detective_ph",
        "subject": "chemistry",
        "grade": 8,
        "code": "Hóa 3",
        "titleVi": "Thám tử hóa học: Nhận biết lọ mất nhãn",
        "missionVi": "Dùng giấy quỳ tím hoặc phenolphthalein kiểm tra để xác định chính xác 3 dung dịch: Hydrochloric acid (HCl), Sodium hydroxide (NaOH) và muối ăn (NaCl).",
        "hintVi": "Acid làm quỳ tím hóa đỏ (pH < 7), base làm quỳ tím hóa xanh và phenolphthalein hóa hồng (pH > 7), muối trung tính không đổi màu.",
        "sgkRef": "KHTN 8 - KNTT, tr. 40–44",
        "targetSummaryVi": "Nhận biết đúng cả 3 lọ HCl (đỏ), NaOH (xanh/hồng), NaCl (không đổi màu)",
    },
    {
        "id": "chem_4_silver_mirror",
        "subject": "chemistry",
        "grade": 9,
        "code": "Hóa 4",
        "titleVi": "Phản ứng tráng bạc chuẩn điều kiện nhiệt",
        "missionVi": "Thực hiện phản ứng tráng gương bạc từ Glucose bằng đúng thuốc thử Tollens (AgNO3 trong NH3) và đun nóng bằng đèn cồn, đạt 0 lỗi an toàn.",
        "hintVi": "AgNO3 trần không tự tráng bạc! Hãy chọn Glucose + dung dịch Tollens (AgNO3/NH3) rồi bật đèn cồn.",
        "sgkRef": "KHTN 9 - KNTT, tr. 132",
        "targetSummaryVi": "C6H12O6 + Ag2O (NH3, t°) -> C6H12O7 + 2Ag↓",
    },
    {
        "id": "phys_1_spring_target",
        "subject": "physics",
        "physicsLabId": "spring_dynamometer",
        "grade": 6,
        "code": "Lý 1",
        "titleVi": "Treo quả nặng đạt đúng trọng lượng 3.0 N",
        "missionVi": "Treo tổ hợp quả nặng lên lò xo để đạt chính xác trọng lượng P = 3.0 N (độ dãn Δl = 6.0 cm) mà tuyệt đối KHÔNG vượt quá giới hạn đo 5.0 N.",
        "hintVi": "Áp dụng P = 10·m (kg). 3.0 N tương ứng tổng khối lượng 300 g (ví dụ 200 g + 100 g).",
        "sgkRef": "KHTN 6 - KNTT, tr. 148, 155",
        "targetSummaryVi": "P = 3.0 N, Δl = 6.0 cm, không vượt GHĐ 5.0 N",
    },
    {
        "id": "phys_2_reflection_45",
        "subject": "physics",
        "physicsLabId": "light_reflection",
        "grade": 7,
        "code": "Lý 2",
        "titleVi": "Chỉnh đèn laser đạt góc phản xạ i' = 45°",
        "missionVi": "Điều chỉnh góc đèn chiếu tia laser trên bảng chia độ sao cho tia phản xạ hợp với pháp tuyến đúng góc i' = 45° (góc giữa 2 tia là 90°).",
        "hintVi": "Theo định luật phản xạ ánh sáng: góc phản xạ luôn bằng góc tới (i' = i).",
        "sgkRef": "KHTN 7 - KNTT, tr. 79, 82",
        "targetSummaryVi": "i = 45° => i' = 45° (góc hợp 2 tia = 90°)",
    },
    {
        "id": "phys_3_archimedes_mystery",
        "subject": "physics",
        "physicsLabId": "density_archimedes",
        "grade": 8,
        "code": "Lý 3",
        "titleVi": "Truy tìm khối lượng riêng vật bí ẩn X",
        "missionVi": "Chọn 'Vật bí ẩn X', đo khối lượng m trên cân điện tử và nhúng vào bình chia độ để tìm thể tích V, từ đó chọn đúng khối lượng riêng D = m/V.",
        "hintVi": "Đọc m (g) trên cân và độ dâng mực nước V = V2 - V1 (cm³), rồi đổi sang kg/m³.",
        "sgkRef": "KHTN 8 - KNTT, tr. 59–61, 74",
        "targetSummaryVi": "Vật bí ẩn X: m = 152 g, V = 80 cm³ => D = 1900 kg/m³",
    },
    {
        "id": "phys_4_ohm_target",
        "subject": "physics",
        "physicsLabId": "ohm_circuit",
        "grade": 9,
        "code": "Lý 4",
        "titleVi": "Chỉnh mạch Định luật Ohm đạt I = 0.60 A",
        "missionVi": "Đóng khóa K và điều chỉnh U, R1, R2, biến trở Rb sao cho cường độ dòng điện đạt I = 0.60 A (sai số ±0.05 A) mà KHÔNG gây quá dòng (> 2.5 A).",
        "hintVi": "Áp dụng I = U / Rtđ. Ví dụ: U = 6 V, mạch đơn R1 = 10 Ω, Rb = 0 Ω => I = 0.60 A.",
        "sgkRef": "KHTN 9 - KNTT, tr. 54, 60, 62",
        "targetSummaryVi": "Khóa K đóng, I ∈ [0.55 A, 0.65 A], không quá dòng",
    },
]

CHALLENGE_BY_ID: dict[str, dict[str, Any]] = {c["id"]: c for c in ARENA_CHALLENGES}


def calculate_arena_score(
    target_achieved: bool,
    safety_errors: int,
    wrong_attempts: int,
    elapsed_seconds: int,
    duration_seconds: int,
) -> dict[str, int]:
    """
    Công thức sư phạm công bằng:
    score = 60*(đúng) + 25*(an_toàn) + 15*(tốc_độ_nếu_đúng_và_an_toàn) - 5*(lỗi_thao_tác_bừa)
    Tối thiểu: 0 điểm. Tối đa: 100 điểm.
    """
    safe_errors = max(0, int(safety_errors))
    wrongs = max(0, int(wrong_attempts))
    duration = max(1, int(duration_seconds))
    elapsed = max(0, int(elapsed_seconds))

    accuracy_pts = 60 if target_achieved else 0
    safety_pts = 25 if safe_errors == 0 else 0

    # Chỉ thưởng tốc độ khi ĐẠT ĐÚNG MỤC TIÊU VÀ 0 LỖI AN TOÀN
    if target_achieved and safe_errors == 0:
        remaining_ratio = max(0.0, (duration - min(elapsed, duration)) / duration)
        speed_pts = int(round(15 * remaining_ratio))
    else:
        speed_pts = 0

    penalty_pts = 5 * wrongs
    total_score = max(0, accuracy_pts + safety_pts + speed_pts - penalty_pts)

    return {
        "score": total_score,
        "accuracy_pts": accuracy_pts,
        "safety_pts": safety_pts,
        "speed_pts": speed_pts,
        "penalty_pts": penalty_pts,
    }
