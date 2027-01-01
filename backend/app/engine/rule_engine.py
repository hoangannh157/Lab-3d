from __future__ import annotations

import re
from copy import deepcopy
from typing import Any

from app.db import repo

GHS_ORDER = {"safe": 0, "irritant": 1, "flammable": 2, "corrosive": 3, "toxic": 4}
PASSIVE_INDICATORS = {"litmus_paper", "phenolphthalein_aq"}
REACTIVITY_SERIES = ["K", "Na", "Ca", "Mg", "Al", "Zn", "Fe", "Pb", "H", "Cu", "Ag", "Au"]

CHEMICAL_PH_MAP: dict[str, float | None] = {
    "hcl_aq": 1.2,
    "h2so4_aq": 1.1,
    "hno3_aq": 1.2,
    "vinegar_aq": 2.9,
    "naoh_aq": 13.0,
    "koh_aq": 13.2,
    "caoh2_aq": 12.2,
    "baoh2_aq": 12.6,
    "cuso4_aq": 4.8,
    "nacl_s": 7.0,
    "caco3_s": 7.4,
    "na2co3_aq": 11.2,
    "baking_soda_s": 8.3,
    "agno3_aq": 5.8,
    "tollens_aq": 9.8,
    "bacl2_aq": 6.9,
    "na2so4_aq": 7.0,
    "feso4_aq": 4.6,
    "al2so43_aq": 3.8,
    "cao_s": 12.4,
    "mgo_s": 9.5,
    "c2h5oh_l": 7.0,
    "c6h12o6_aq": 7.0,
    "starch_aq": 6.8,
    "i2_aq": 5.5,
    "phenolphthalein_aq": 7.0,
    "water_l": 7.0,
    "h2o2_aq": 6.2,
    "cooking_oil_l": 7.0,
    "sugar_s": 7.0,
    "coca_cola": 2.6,
    "mentos_s": 7.0,
}


def _highest_ghs(reactants: list[dict[str, Any]]) -> str:
    best = "safe"
    for item in reactants:
        lvl = item.get("ghsLevel", "safe")
        if GHS_ORDER.get(lvl, 0) > GHS_ORDER.get(best, 0):
            best = lvl
    return best


def _apply_burner(
    visual: dict[str, Any], burner_on: bool, already_heated: bool = False
) -> dict[str, Any]:
    out = deepcopy(visual)
    out["burnerOn"] = burner_on
    if burner_on and not already_heated:
        has_liquid = float(out.get("liquidLevel", 0)) > 0.05
        out["temperatureC"] = round(
            float(out.get("temperatureC", 25.0)) + (32.5 if has_liquid else 18.0), 1
        )
        if has_liquid:
            out["smokeLevel"] = max(float(out.get("smokeLevel", 0)), 0.28)
    return out


def _apply_phenolphthalein(result: dict[str, Any], has_pp: bool) -> dict[str, Any]:
    if not has_pp:
        return result
    ph = result["targetVisual"].get("pH")
    if ph is not None and float(ph) >= 8.3:
        result["phenomenonVi"] = (
            f"{result['phenomenonVi']} Dung dịch phenolphthalein chuyển sang màu hồng cánh sen đậm (môi trường base)."
        )
        result["targetVisual"]["liquidColorHex"] = "#ec4899"
        result["targetVisual"]["liquidOpacity"] = max(
            0.45, float(result["targetVisual"].get("liquidOpacity", 0.2))
        )
    else:
        result["phenomenonVi"] = (
            f"{result['phenomenonVi']} Dung dịch phenolphthalein không đổi màu (môi trường trung tính hoặc acid)."
        )
    return result


def _evaluate_single(chem: dict[str, Any], burner_on: bool) -> dict[str, Any]:
    is_solid = chem["state"] == "solid"
    visual = {
        "liquidLevel": 0.14 if is_solid else 0.42,
        "liquidColorHex": "#e6f3fc" if is_solid else chem["defaultColorHex"],
        "liquidOpacity": 0.18 if is_solid else float(chem["defaultOpacity"]),
        "bubbleRate": 0.12 if chem["id"] == "coca_cola" else 0,
        "bubbleColorHex": "#e7ccb0" if chem["id"] == "coca_cola" else "#ffffff",
        "precipitateAmount": 0.24 if is_solid else 0,
        "precipitateColorHex": chem["defaultColorHex"] if is_solid else "#ffffff",
        "smokeLevel": 0,
        "temperatureC": 25.0,
        "pH": CHEMICAL_PH_MAP.get(chem["id"], 7.0 if not is_solid else None),
        "burnerOn": burner_on,
        "progress": 35,
    }
    return {
        "kind": "no_reaction",
        "tier": "tier1_sgk_verified",
        "phenomenonVi": f"Đã cho {chem['nameVi']} vào cốc thủy tinh.",
        "thermalStatus": "neutral",
        "ghsLevel": chem["ghsLevel"],
        "safetyAlertVi": chem["safetyNoteVi"],
        "sgkRef": chem.get("sgkRef"),
        "targetVisual": _apply_burner(visual, burner_on),
    }


def _build_heat_required_hold(
    reactants: list[dict[str, Any]], rule: dict[str, Any]
) -> dict[str, Any]:
    solid = next((r for r in reactants if r["state"] == "solid"), None)
    liquid = next((r for r in reactants if r["state"] != "solid"), None)
    return {
        "kind": "no_reaction",
        "tier": "tier1_sgk_verified",
        "requiresHeat": True,
        "phenomenonVi": (
            f"Hỗn hợp ({' + '.join(r['nameVi'] for r in reactants)}) cần đun nóng mới phản ứng rõ rệt. "
            "Hãy bật đèn cồn để kích hoạt phản ứng!"
        ),
        "thermalStatus": "neutral",
        "ghsLevel": _highest_ghs(reactants),
        "safetyAlertVi": rule["result"]["safetyAlertVi"],
        "sgkRef": rule["result"].get("sgkRef"),
        "targetVisual": {
            "liquidLevel": 0.48 if liquid else 0.14,
            "liquidColorHex": liquid["defaultColorHex"] if liquid else "#e2e8f0",
            "liquidOpacity": float(liquid["defaultOpacity"]) if liquid else 0.18,
            "bubbleRate": 0,
            "bubbleColorHex": "#ffffff",
            "precipitateAmount": 0.24 if solid else 0,
            "precipitateColorHex": solid["defaultColorHex"] if solid else "#ffffff",
            "smokeLevel": 0,
            "temperatureC": 25.0,
            "pH": CHEMICAL_PH_MAP.get(liquid["id"], 7.0) if liquid else None,
            "burnerOn": False,
            "progress": 25,
        },
    }


def _extract_salt_metal(formula: str) -> str | None:
    m = re.match(r"^(Cu|Ag|Fe|Zn|Al|Mg|Ca|Ba|Na|K)", formula)
    return m.group(1) if m else None


def _infer_tier2(reactants: list[dict[str, Any]], burner_on: bool) -> dict[str, Any] | None:
    if len(reactants) != 2:
        return None

    has_acid = next(
        (
            c
            for c in reactants
            if c["category"] == "acid"
            or any(ing in ("CH3COOH", "H3PO4") for ing in c.get("activeIngredients", []))
        ),
        None,
    )
    has_base = next((c for c in reactants if c["category"] == "base"), None)
    has_carbonate = next(
        (
            c
            for c in reactants
            if "CO3" in c["formula"]
            or any("CO3" in ing for ing in c.get("activeIngredients", []))
        ),
        None,
    )
    has_metal = next((c for c in reactants if c["category"] == "metal"), None)
    has_salt = next((c for c in reactants if c["category"] == "salt"), None)
    has_water = next((c for c in reactants if c["id"] == "water_l"), None)

    if has_metal and has_water:
        return {
            "kind": "no_reaction",
            "tier": "tier2_rule_inferred",
            "phenomenonVi": f"Suy luận dãy hoạt động hóa học (Tầng 2): Kim loại {has_metal['nameVi']} không phản ứng với nước ở nhiệt độ thường.",
            "thermalStatus": "neutral",
            "ghsLevel": _highest_ghs(reactants),
            "safetyAlertVi": has_metal["safetyNoteVi"],
            "sgkRef": "KHTN 9 - KNTT, tr. 93",
            "targetVisual": _apply_burner(
                {
                    "liquidLevel": 0.46,
                    "liquidColorHex": "#d8f0ff",
                    "liquidOpacity": 0.2,
                    "bubbleRate": 0,
                    "bubbleColorHex": "#ffffff",
                    "precipitateAmount": 0.16,
                    "precipitateColorHex": has_metal["defaultColorHex"],
                    "smokeLevel": 0,
                    "temperatureC": 25.0,
                    "pH": 7.0,
                    "burnerOn": False,
                    "progress": 100,
                },
                burner_on,
            ),
        }

    if has_metal and has_acid:
        m_idx = (
            REACTIVITY_SERIES.index(has_metal["formula"])
            if has_metal["formula"] in REACTIVITY_SERIES
            else -1
        )
        h_idx = REACTIVITY_SERIES.index("H")
        if 0 <= m_idx < h_idx:
            return {
                "kind": "chemical",
                "tier": "tier2_rule_inferred",
                "equationLatex": f"{has_metal['formula']} + 2H+ -> {has_metal['formula']}^{{2+}} + H2 ^",
                "phenomenonVi": f"Suy luận dãy hoạt động hóa học (Tầng 2): Kim loại {has_metal['nameVi']} đứng trước H nên phản ứng với {has_acid['nameVi']} sinh khí H2.",
                "thermalStatus": "exothermic",
                "ghsLevel": _highest_ghs(reactants),
                "safetyAlertVi": has_acid["safetyNoteVi"],
                "sgkRef": "KHTN 9 - KNTT, tr. 92–93",
                "targetVisual": _apply_burner(
                    {
                        "liquidLevel": 0.54,
                        "liquidColorHex": has_acid["defaultColorHex"],
                        "liquidOpacity": max(0.24, float(has_acid["defaultOpacity"])),
                        "bubbleRate": 0.78,
                        "bubbleColorHex": "#ffffff",
                        "precipitateAmount": 0.1,
                        "precipitateColorHex": has_metal["defaultColorHex"],
                        "smokeLevel": 0.06,
                        "temperatureC": 30.8,
                        "pH": 3.4,
                        "burnerOn": False,
                        "progress": 100,
                    },
                    burner_on,
                ),
            }
        return {
            "kind": "no_reaction",
            "tier": "tier2_rule_inferred",
            "phenomenonVi": f"Suy luận dãy hoạt động hóa học (Tầng 2): Kim loại {has_metal['nameVi']} đứng sau H nên không phản ứng với {has_acid['nameVi']}.",
            "thermalStatus": "neutral",
            "ghsLevel": _highest_ghs(reactants),
            "safetyAlertVi": has_acid["safetyNoteVi"],
            "sgkRef": "KHTN 9 - KNTT, tr. 92–93",
            "targetVisual": _apply_burner(
                {
                    "liquidLevel": 0.48,
                    "liquidColorHex": has_acid["defaultColorHex"],
                    "liquidOpacity": float(has_acid["defaultOpacity"]),
                    "bubbleRate": 0,
                    "bubbleColorHex": "#ffffff",
                    "precipitateAmount": 0.16,
                    "precipitateColorHex": has_metal["defaultColorHex"],
                    "smokeLevel": 0,
                    "temperatureC": 25.0,
                    "pH": CHEMICAL_PH_MAP.get(has_acid["id"], 2.8),
                    "burnerOn": False,
                    "progress": 100,
                },
                burner_on,
            ),
        }

    if has_metal and has_salt and has_salt["state"] == "aqueous":
        salt_metal = _extract_salt_metal(has_salt["formula"])
        m_idx = (
            REACTIVITY_SERIES.index(has_metal["formula"])
            if has_metal["formula"] in REACTIVITY_SERIES
            else -1
        )
        s_idx = (
            REACTIVITY_SERIES.index(salt_metal)
            if salt_metal and salt_metal in REACTIVITY_SERIES
            else -1
        )
        if m_idx >= 3 and s_idx != -1 and m_idx < s_idx:
            precip_hex = "#b85d30" if salt_metal == "Cu" else "#cbd5e1" if salt_metal == "Ag" else "#64748b"
            return {
                "kind": "chemical",
                "tier": "tier2_rule_inferred",
                "equationLatex": f"{has_metal['formula']} + {salt_metal}^{{2+}} -> {has_metal['formula']}^{{2+}} + {salt_metal} v",
                "phenomenonVi": f"Suy luận dãy hoạt động hóa học (Tầng 2): Kim loại {has_metal['nameVi']} đẩy {salt_metal} kết tủa khỏi dung dịch {has_salt['nameVi']}.",
                "thermalStatus": "neutral",
                "ghsLevel": _highest_ghs(reactants),
                "safetyAlertVi": has_salt["safetyNoteVi"],
                "sgkRef": "KHTN 9 - KNTT, tr. 92–93",
                "targetVisual": _apply_burner(
                    {
                        "liquidLevel": 0.54,
                        "liquidColorHex": "#cfe8f7",
                        "liquidOpacity": 0.36,
                        "bubbleRate": 0,
                        "bubbleColorHex": "#ffffff",
                        "precipitateAmount": 0.44,
                        "precipitateColorHex": precip_hex,
                        "smokeLevel": 0,
                        "temperatureC": 26.5,
                        "pH": 5.5,
                        "burnerOn": False,
                        "progress": 100,
                    },
                    burner_on,
                ),
            }

    has_ba = next((c for c in reactants if c["formula"].startswith("Ba")), None)
    has_so4 = next((c for c in reactants if "SO4" in c["formula"]), None)
    if has_ba and has_so4:
        return {
            "kind": "chemical",
            "tier": "tier2_rule_inferred",
            "equationLatex": "Ba^{2+} + SO4^{2-} -> BaSO4 v",
            "phenomenonVi": f"Suy luận bảng tính tan (Tầng 2): Tạo kết tủa trắng dày BaSO4 không tan, không có bọt khí.",
            "thermalStatus": "neutral",
            "ghsLevel": _highest_ghs(reactants),
            "safetyAlertVi": has_ba["safetyNoteVi"],
            "sgkRef": "KHTN 8 - KNTT, tr. 50",
            "targetVisual": _apply_burner(
                {
                    "liquidLevel": 0.6,
                    "liquidColorHex": "#f1f5f9",
                    "liquidOpacity": 0.78,
                    "bubbleRate": 0,
                    "bubbleColorHex": "#ffffff",
                    "precipitateAmount": 0.82,
                    "precipitateColorHex": "#ffffff",
                    "smokeLevel": 0,
                    "temperatureC": 25.5,
                    "pH": 7.0,
                    "burnerOn": False,
                    "progress": 100,
                },
                burner_on,
            ),
        }

    has_ag = next((c for c in reactants if c["formula"] == "AgNO3"), None)
    has_cl = next((c for c in reactants if "Cl" in c["formula"]), None)
    if has_ag and has_cl:
        return {
            "kind": "chemical",
            "tier": "tier2_rule_inferred",
            "equationLatex": "Ag+ + Cl- -> AgCl v",
            "phenomenonVi": "Suy luận bảng tính tan (Tầng 2): Tạo kết tủa trắng AgCl không tan, không có bọt khí.",
            "thermalStatus": "neutral",
            "ghsLevel": _highest_ghs(reactants),
            "safetyAlertVi": has_ag["safetyNoteVi"],
            "sgkRef": "KHTN 8 - KNTT, tr. 50",
            "targetVisual": _apply_burner(
                {
                    "liquidLevel": 0.6,
                    "liquidColorHex": "#f1f5f9",
                    "liquidOpacity": 0.74,
                    "bubbleRate": 0,
                    "bubbleColorHex": "#ffffff",
                    "precipitateAmount": 0.76,
                    "precipitateColorHex": "#f8fafc",
                    "smokeLevel": 0,
                    "temperatureC": 25.2,
                    "pH": 6.5,
                    "burnerOn": False,
                    "progress": 100,
                },
                burner_on,
            ),
        }

    if has_acid and has_carbonate:
        formula = has_carbonate["formula"]
        if "HCO3" in formula:
            ionic_eq = "HCO3- + H+ -> H2O + CO2 ^"
        elif formula == "CaCO3":
            ionic_eq = "CaCO3 + 2H+ -> Ca^{2+} + H2O + CO2 ^"
        else:
            ionic_eq = "CO3^{2-} + 2H+ -> H2O + CO2 ^"
        return {
            "kind": "chemical",
            "tier": "tier2_rule_inferred",
            "equationLatex": ionic_eq,
            "phenomenonVi": f"Suy luận luật ion (Tầng 2): {has_acid['nameVi']} tác dụng với muối {has_carbonate['nameVi']} giải phóng bọt khí CO2.",
            "thermalStatus": "endothermic",
            "ghsLevel": _highest_ghs(reactants),
            "safetyAlertVi": has_acid["safetyNoteVi"],
            "sgkRef": "KHTN 8 - KNTT, tr. 49–51",
            "targetVisual": _apply_burner(
                {
                    "liquidLevel": 0.6,
                    "liquidColorHex": has_acid["defaultColorHex"],
                    "liquidOpacity": max(0.28, float(has_acid["defaultOpacity"])),
                    "bubbleRate": 0.82,
                    "bubbleColorHex": "#f8fafc",
                    "precipitateAmount": 0,
                    "precipitateColorHex": "#ffffff",
                    "smokeLevel": 0.1,
                    "temperatureC": 22.8,
                    "pH": 5.8,
                    "burnerOn": False,
                    "progress": 100,
                },
                burner_on,
            ),
        }

    if has_acid and has_base:
        return {
            "kind": "chemical",
            "tier": "tier2_rule_inferred",
            "equationLatex": "H+ + OH- -> H2O",
            "phenomenonVi": f"Suy luận luật ion (Tầng 2): Phản ứng trung hòa giữa {has_acid['nameVi']} và {has_base['nameVi']} tỏa nhiệt nhẹ, không sinh khí.",
            "thermalStatus": "exothermic",
            "ghsLevel": _highest_ghs(reactants),
            "safetyAlertVi": has_base["safetyNoteVi"],
            "sgkRef": "KHTN 8 - KNTT, tr. 40",
            "targetVisual": _apply_burner(
                {
                    "liquidLevel": 0.62,
                    "liquidColorHex": "#eaf5ff",
                    "liquidOpacity": 0.24,
                    "bubbleRate": 0,
                    "bubbleColorHex": "#ffffff",
                    "precipitateAmount": 0,
                    "precipitateColorHex": "#ffffff",
                    "smokeLevel": 0.04,
                    "temperatureC": 30.2,
                    "pH": 7.0,
                    "burnerOn": False,
                    "progress": 100,
                },
                burner_on,
            ),
        }

    return None


def evaluate_mixture(chemical_ids: list[str], burner_on: bool = False) -> dict[str, Any]:
    """Deterministic 3-Tier Rule Engine (TUYỆT ĐỐI KHÔNG gọi LLM để sinh phản ứng)."""
    catalog = repo.get_catalog()
    chemicals_by_id = {c["id"]: c for c in catalog["chemicals"]}
    rules = catalog["rules"]

    has_pp = "phenolphthalein_aq" in chemical_ids
    cleaned = sorted({cid for cid in chemical_ids if cid not in PASSIVE_INDICATORS})

    if not cleaned:
        if has_pp and "phenolphthalein_aq" in chemicals_by_id:
            return _evaluate_single(chemicals_by_id["phenolphthalein_aq"], burner_on)
        return {
            "kind": "no_reaction",
            "tier": "tier1_sgk_verified",
            "phenomenonVi": "Cốc thủy tinh đang trống.",
            "thermalStatus": "neutral",
            "ghsLevel": "safe",
            "safetyAlertVi": "Sẵn sàng thí nghiệm trong chế độ Guest Mode.",
            "targetVisual": _apply_burner(
                {
                    "liquidLevel": 0.0,
                    "liquidColorHex": "#d8eefc",
                    "liquidOpacity": 0.2,
                    "bubbleRate": 0,
                    "bubbleColorHex": "#ffffff",
                    "precipitateAmount": 0,
                    "precipitateColorHex": "#ffffff",
                    "smokeLevel": 0,
                    "temperatureC": 25.0,
                    "pH": None,
                    "burnerOn": False,
                    "progress": 0,
                },
                burner_on,
            ),
        }

    reactants = [chemicals_by_id[cid] for cid in cleaned if cid in chemicals_by_id]
    if not reactants:
        return {
            "kind": "out_of_scope",
            "tier": "tier3_unverified",
            "phenomenonVi": "Ngoài phạm vi mô phỏng kiểm chứng.",
            "thermalStatus": "neutral",
            "ghsLevel": "safe",
            "safetyAlertVi": "Ngoài phạm vi mô phỏng kiểm chứng.",
            "targetVisual": _apply_burner(
                {
                    "liquidLevel": 0.0,
                    "liquidColorHex": "#cbd5e1",
                    "liquidOpacity": 0.35,
                    "bubbleRate": 0,
                    "bubbleColorHex": "#ffffff",
                    "precipitateAmount": 0,
                    "precipitateColorHex": "#ffffff",
                    "smokeLevel": 0,
                    "temperatureC": 25.0,
                    "pH": 7.0,
                    "burnerOn": False,
                    "progress": 0,
                },
                burner_on,
            ),
        }

    # Tầng 1: Tra cứu chính xác quy tắc chuẩn SGK (hỗ trợ cả requiresHeat)
    for rule in rules:
        rule_ids = sorted({cid for cid in rule["reactantIds"] if cid not in PASSIVE_INDICATORS})
        if rule_ids == cleaned:
            needs_heat = bool(rule.get("requiresHeat") or rule["result"].get("requiresHeat"))
            if needs_heat and not burner_on:
                return _apply_phenolphthalein(_build_heat_required_hold(reactants, rule), has_pp)
            result = deepcopy(rule["result"])
            result["targetVisual"] = _apply_burner(
                result["targetVisual"], burner_on, already_heated=(needs_heat and burner_on)
            )
            return _apply_phenolphthalein(result, has_pp)

    if len(reactants) == 1:
        return _apply_phenolphthalein(_evaluate_single(reactants[0], burner_on), has_pp)

    # Pha loãng với nước cất
    if len(reactants) == 2 and any(c["id"] == "water_l" for c in reactants):
        solute = next(c for c in reactants if c["id"] != "water_l")
        if solute["state"] in ("aqueous", "liquid"):
            single = _evaluate_single(solute, burner_on)
            single["kind"] = "physical"
            single["phenomenonVi"] = f"Pha loãng {solute['nameVi']} bằng nước cất (H2O)."
            single["targetVisual"]["liquidLevel"] = min(0.75, single["targetVisual"]["liquidLevel"] + 0.2)
            single["targetVisual"]["progress"] = 100
            return _apply_phenolphthalein(single, has_pp)

    # Tầng 2
    tier2 = _infer_tier2(reactants, burner_on)
    if tier2:
        return _apply_phenolphthalein(tier2, has_pp)

    # Tầng 3: Ngoài phạm vi kiểm chứng -> khóa trung tính
    return {
        "kind": "out_of_scope",
        "tier": "tier3_unverified",
        "phenomenonVi": "Ngoài phạm vi mô phỏng kiểm chứng: Hệ thống khóa hiệu ứng 3D ở trạng thái trung tính.",
        "thermalStatus": "neutral",
        "ghsLevel": _highest_ghs(reactants),
        "safetyAlertVi": "Ngoài phạm vi mô phỏng kiểm chứng — không tự suy diễn hiện tượng.",
        "targetVisual": _apply_burner(
            {
                "liquidLevel": 0.5,
                "liquidColorHex": "#cbd5e1",
                "liquidOpacity": 0.35,
                "bubbleRate": 0,
                "bubbleColorHex": "#ffffff",
                "precipitateAmount": 0,
                "precipitateColorHex": "#ffffff",
                "smokeLevel": 0,
                "temperatureC": 25.0,
                "pH": 7.0,
                "burnerOn": False,
                "progress": 0,
            },
            burner_on,
        ),
    }
