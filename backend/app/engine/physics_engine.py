from __future__ import annotations

import math
from typing import Any


def _r4(val: float) -> float:
    return round(val, 4)


def solve_spring_dynamometer(
    masses_grams: list[float],
    l0_cm: float = 10.0,
    spring_k: float = 50.0,
    max_limit_n: float = 5.0,
) -> dict[str, Any]:
    total_mass_g = sum(max(0.0, m) for m in masses_grams)
    total_mass_kg = _r4(total_mass_g / 1000.0)
    weight_n = _r4(10.0 * total_mass_kg)
    over_limit = weight_n > max_limit_n
    effective_force = min(weight_n, max_limit_n * 1.18)
    delta_l_cm = _r4((effective_force / spring_k) * 100.0)
    length_cm = _r4(l0_cm + delta_l_cm)
    return {
        "totalMassG": total_mass_g,
        "totalMassKg": total_mass_kg,
        "weightN": weight_n,
        "deltaLCm": delta_l_cm,
        "lengthCm": length_cm,
        "overLimit": over_limit,
    }


def solve_light_reflection(incident_angle_deg: float) -> dict[str, float]:
    i = max(0.0, min(85.0, float(incident_angle_deg)))
    return {
        "incidentAngleDeg": _r4(i),
        "reflectedAngleDeg": _r4(i),
        "angleBetweenRaysDeg": _r4(2.0 * i),
        "grazingAngleDeg": _r4(90.0 - i),
    }


MATERIALS: dict[str, dict[str, float]] = {
    "wood": {"densityKgM3": 600.0, "volumeCm3": 100.0},
    "aluminum": {"densityKgM3": 2700.0, "volumeCm3": 50.0},
    "iron": {"densityKgM3": 7800.0, "volumeCm3": 25.0},
    "copper": {"densityKgM3": 8900.0, "volumeCm3": 20.0},
    "mystery_x": {"densityKgM3": 1900.0, "volumeCm3": 80.0},
}

LIQUIDS: dict[str, float] = {
    "water": 1000.0,
    "salt_water": 1200.0,
}


def solve_density_archimedes(
    material_id: str,
    liquid_id: str,
    base_water_volume_cm3: float = 200.0,
) -> dict[str, Any]:
    mat = MATERIALS[material_id]
    liq_d = LIQUIDS[liquid_id]
    vol_cm3 = mat["volumeCm3"]
    density = mat["densityKgM3"]

    vol_m3 = vol_cm3 * 1e-6
    mass_kg = _r4(density * vol_m3)
    mass_g = _r4(mass_kg * 1000.0)
    weight_n = _r4(10.0 * mass_kg)
    floats = density < liq_d
    submerged_fraction = _r4(min(1.0, density / liq_d))
    submerged_vol_cm3 = _r4(vol_cm3 * submerged_fraction)
    water_level_cm3 = _r4(base_water_volume_cm3 + submerged_vol_cm3)
    buoyant_force_n = _r4((liq_d * 10.0) * (submerged_vol_cm3 * 1e-6))
    spring_reading_n = _r4(max(0.0, weight_n - buoyant_force_n))

    return {
        "massG": mass_g,
        "massKg": mass_kg,
        "volumeCm3": vol_cm3,
        "densityKgM3": density,
        "weightN": weight_n,
        "liquidDensityKgM3": liq_d,
        "floats": floats,
        "submergedFraction": submerged_fraction,
        "submergedVolumeCm3": submerged_vol_cm3,
        "waterLevelCm3": water_level_cm3,
        "buoyantForceN": buoyant_force_n,
        "springScaleReadingN": spring_reading_n,
    }


def solve_ohm_circuit(
    voltage_v: float,
    switch_closed: bool,
    circuit_mode: str,
    r1_ohm: float,
    r2_ohm: float,
    rheostat_ohm: float,
    max_safe_current_a: float = 2.5,
) -> dict[str, Any]:
    u = max(0.0, min(12.0, float(voltage_v)))
    r1 = max(0.5, float(r1_ohm))
    r2 = max(0.5, float(r2_ohm))
    rb = max(0.0, float(rheostat_ohm))

    if circuit_mode == "single":
        r_load = r1
    elif circuit_mode == "series":
        r_load = r1 + r2
    else:
        r_load = (r1 * r2) / (r1 + r2)
    r_total = r_load + rb

    if not switch_closed or u == 0.0:
        return {
            "rLoadOhm": _r4(r_load),
            "rTotalOhm": _r4(r_total),
            "currentA": 0.0,
            "uLoadV": 0.0,
            "u1V": 0.0,
            "u2V": 0.0,
            "i1A": 0.0,
            "i2A": 0.0,
            "powerW": 0.0,
            "bulbBrightness": 0.0,
            "overcurrentWarning": False,
        }

    i_tot = u / r_total
    u_load = i_tot * r_load
    if circuit_mode == "single":
        u1, u2, i1, i2 = u_load, 0.0, i_tot, 0.0
    elif circuit_mode == "series":
        i1, i2, u1, u2 = i_tot, i_tot, i_tot * r1, i_tot * r2
    else:
        u1, u2, i1, i2 = u_load, u_load, u_load / r1, u_load / r2

    power_w = u * i_tot
    return {
        "rLoadOhm": _r4(r_load),
        "rTotalOhm": _r4(r_total),
        "currentA": _r4(i_tot),
        "uLoadV": _r4(u_load),
        "u1V": _r4(u1),
        "u2V": _r4(u2),
        "i1A": _r4(i1),
        "i2A": _r4(i2),
        "powerW": _r4(power_w),
        "bulbBrightness": _r4(min(1.0, power_w / 18.0)),
        "overcurrentWarning": i_tot > max_safe_current_a,
    }


def solve_refraction(incident_angle_deg: float, n1: float, n2: float) -> dict[str, Any]:
    i_deg = max(0.0, min(85.0, float(incident_angle_deg)))
    i_rad = math.radians(i_deg)
    critical = _r4(math.degrees(math.asin(n2 / n1))) if n1 > n2 else None
    sin_r = (n1 / n2) * math.sin(i_rad)
    if sin_r >= 1.0:
        return {
            "incidentAngleDeg": _r4(i_deg),
            "refractedAngleDeg": None,
            "criticalAngleDeg": critical,
            "totalInternalReflection": True,
        }
    return {
        "incidentAngleDeg": _r4(i_deg),
        "refractedAngleDeg": _r4(math.degrees(math.asin(sin_r))),
        "criticalAngleDeg": critical,
        "totalInternalReflection": False,
    }


def solve_converging_lens(
    focal_length_cm: float, object_distance_cm: float, object_height_cm: float = 4.0
) -> dict[str, Any]:
    f = max(1.0, float(focal_length_cm))
    d = max(0.5, float(object_distance_cm))
    h = float(object_height_cm)
    if abs(d - f) < 1e-6:
        return {
            "focalLengthCm": _r4(f),
            "objectDistanceCm": _r4(d),
            "imageDistanceCm": None,
            "magnification": None,
            "imageHeightCm": None,
            "imageType": "at_infinity",
        }
    d_prime = (d * f) / (d - f)
    k = abs(d_prime / d)
    return {
        "focalLengthCm": _r4(f),
        "objectDistanceCm": _r4(d),
        "imageDistanceCm": _r4(d_prime),
        "magnification": _r4(k),
        "imageHeightCm": _r4(h * k),
        "imageType": "real_inverted" if d > f else "virtual_upright",
    }
