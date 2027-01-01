import json
import sys
import unittest
from pathlib import Path

BACKEND_ROOT = Path(__file__).resolve().parents[1]
REPO_ROOT = BACKEND_ROOT.parent
sys.path.insert(0, str(BACKEND_ROOT))

from app.engine.rule_engine import evaluate_mixture

SHARED_CASES_PATH = REPO_ROOT / "data-pipeline" / "shared_test_cases.json"
SHARED_CASES = json.loads(SHARED_CASES_PATH.read_text(encoding="utf-8"))


class TestBackendRuleEngine(unittest.TestCase):
    def test_shared_40_cases_parity(self) -> None:
        self.assertGreaterEqual(len(SHARED_CASES), 35)
        for tc in SHARED_CASES:
            with self.subTest(case=tc["id"]):
                res = evaluate_mixture(tc["chemicalIds"], burner_on=tc["burnerOn"])
                self.assertEqual(res["kind"], tc["expectedKind"], msg=tc["id"])
                self.assertEqual(res["tier"], tc["expectedTier"], msg=tc["id"])
                if tc["expectBubbles"]:
                    self.assertGreater(res["targetVisual"]["bubbleRate"], 0, msg=tc["id"])
                else:
                    self.assertEqual(res["targetVisual"]["bubbleRate"], 0, msg=tc["id"])
                if tc["expectPrecipitate"]:
                    self.assertGreater(res["targetVisual"]["precipitateAmount"], 0, msg=tc["id"])
                else:
                    self.assertEqual(res["targetVisual"]["precipitateAmount"], 0, msg=tc["id"])
                if tc["expectedKind"] in ("physical", "out_of_scope"):
                    self.assertNotIn("equationLatex", res, msg=tc["id"])
                if tc.get("expectedEquationLatex"):
                    self.assertEqual(
                        res.get("equationLatex"),
                        tc["expectedEquationLatex"],
                        msg=tc["id"],
                    )

    def test_phenolphthalein_base_and_neutralization(self) -> None:
        pink = evaluate_mixture(["naoh_aq", "phenolphthalein_aq"])
        self.assertEqual(pink["targetVisual"]["liquidColorHex"], "#ec4899")
        neutral = evaluate_mixture(["naoh_aq", "hcl_aq", "phenolphthalein_aq"])
        self.assertEqual(neutral["kind"], "chemical")
        self.assertEqual(neutral["targetVisual"]["pH"], 7.0)
        self.assertNotEqual(neutral["targetVisual"]["liquidColorHex"], "#ec4899")


if __name__ == "__main__":
    unittest.main()
