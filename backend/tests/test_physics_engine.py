import json
import sys
import unittest
from pathlib import Path

BACKEND_ROOT = Path(__file__).resolve().parents[1]
REPO_ROOT = BACKEND_ROOT.parent
sys.path.insert(0, str(BACKEND_ROOT))

from app.engine.physics_engine import (
    solve_converging_lens,
    solve_density_archimedes,
    solve_light_reflection,
    solve_ohm_circuit,
    solve_refraction,
    solve_spring_dynamometer,
)

SHARED_PHYSICS_PATH = REPO_ROOT / "data-pipeline" / "shared_physics_tests.json"
CASES = json.loads(SHARED_PHYSICS_PATH.read_text(encoding="utf-8"))


class TestBackendPhysicsEngine(unittest.TestCase):
    def test_shared_25_physics_cases(self) -> None:
        self.assertGreaterEqual(len(CASES), 20)
        for tc in CASES:
            with self.subTest(case=tc["id"]):
                inp = tc["input"]
                lab = tc["lab"]
                if lab == "spring":
                    actual = solve_spring_dynamometer(inp["massesGrams"])
                elif lab == "reflection":
                    actual = solve_light_reflection(inp["incidentAngleDeg"])
                elif lab == "archimedes":
                    actual = solve_density_archimedes(inp["materialId"], inp["liquidId"])
                elif lab == "ohm":
                    actual = solve_ohm_circuit(
                        inp["voltageV"],
                        inp["switchClosed"],
                        inp["circuitMode"],
                        inp["r1Ohm"],
                        inp["r2Ohm"],
                        inp["rheostatOhm"],
                    )
                elif lab == "refraction":
                    actual = solve_refraction(inp["incidentAngleDeg"], inp["n1"], inp["n2"])
                else:
                    actual = solve_converging_lens(
                        inp["focalLengthCm"],
                        inp["objectDistanceCm"],
                        inp.get("objectHeightCm", 4.0),
                    )

                for key, exp_val in tc["expected"].items():
                    if isinstance(exp_val, (int, float)) and not isinstance(exp_val, bool):
                        self.assertAlmostEqual(actual[key], exp_val, places=2, msg=f"{tc['id']}.{key}")
                    else:
                        self.assertEqual(actual[key], exp_val, msg=f"{tc['id']}.{key}")


if __name__ == "__main__":
    unittest.main()
