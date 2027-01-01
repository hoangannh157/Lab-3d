import sys
import unittest
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.engine.arena_scoring import ARENA_CHALLENGES, calculate_arena_score


class TestArenaScoring(unittest.TestCase):
    def test_eight_challenges_exist_four_chem_four_phys(self) -> None:
        self.assertEqual(len(ARENA_CHALLENGES), 8)
        chem = [c for c in ARENA_CHALLENGES if c["subject"] == "chemistry"]
        phys = [c for c in ARENA_CHALLENGES if c["subject"] == "physics"]
        self.assertEqual(len(chem), 4)
        self.assertEqual(len(phys), 4)

    def test_perfect_fast_run_scores_100(self) -> None:
        res = calculate_arena_score(
            target_achieved=True,
            safety_errors=0,
            wrong_attempts=0,
            elapsed_seconds=0,
            duration_seconds=180,
        )
        self.assertEqual(res["score"], 100)
        self.assertEqual(res["accuracy_pts"], 60)
        self.assertEqual(res["safety_pts"], 25)
        self.assertEqual(res["speed_pts"], 15)
        self.assertEqual(res["penalty_pts"], 0)

    def test_half_time_accurate_and_safe(self) -> None:
        res = calculate_arena_score(
            target_achieved=True,
            safety_errors=0,
            wrong_attempts=1,
            elapsed_seconds=90,
            duration_seconds=180,
        )
        # 60 + 25 + round(15 * 0.5 = 7.5 -> 8) - 5 = 88
        self.assertEqual(res["accuracy_pts"], 60)
        self.assertEqual(res["safety_pts"], 25)
        self.assertEqual(res["speed_pts"], 8)
        self.assertEqual(res["penalty_pts"], 5)
        self.assertEqual(res["score"], 88)

    def test_unsafe_run_forfeits_safety_and_speed_bonus(self) -> None:
        res = calculate_arena_score(
            target_achieved=True,
            safety_errors=1,
            wrong_attempts=0,
            elapsed_seconds=10,
            duration_seconds=180,
        )
        # Chỉ thưởng tốc độ khi ĐÚNG VÀ 0 LỖI AN TOÀN
        self.assertEqual(res["accuracy_pts"], 60)
        self.assertEqual(res["safety_pts"], 0)
        self.assertEqual(res["speed_pts"], 0)
        self.assertEqual(res["score"], 60)

    def test_wrong_result_forfeits_speed_bonus_even_when_fast(self) -> None:
        res = calculate_arena_score(
            target_achieved=False,
            safety_errors=0,
            wrong_attempts=2,
            elapsed_seconds=5,
            duration_seconds=180,
        )
        # 0 + 25 + 0 - 10 = 15
        self.assertEqual(res["speed_pts"], 0)
        self.assertEqual(res["score"], 15)

    def test_heavy_spam_penalty_clamps_to_zero(self) -> None:
        res = calculate_arena_score(
            target_achieved=False,
            safety_errors=2,
            wrong_attempts=10,
            elapsed_seconds=150,
            duration_seconds=180,
        )
        self.assertEqual(res["score"], 0)


if __name__ == "__main__":
    unittest.main()
