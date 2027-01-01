import * as THREE from 'three';

// Pre-allocated module-level drag plane (ZERO allocations during drag/useFrame)
const CARRY_PLANE = new THREE.Plane(new THREE.Vector3(0, 1, 0), -1.0);

export const BEAKER_CENTER_X = 0.0;
export const BEAKER_CENTER_Z = 0.05;

export const MAT_POS: [number, number, number] = [0.0, 0.014, 0.05];
export const BURNER_POS: [number, number, number] = [1.82, 0.0, -0.08];
export const TRIPOD_TOP_POS: [number, number, number] = [1.82, 0.915, -0.08];
export const WASH_ZONE_POS: [number, number, number] = [-2.56, 0.02, 0.54];

export function projectRayToCarryPlane(
  ray: THREE.Ray,
  planeY: number,
  out: THREE.Vector3
): boolean {
  CARRY_PLANE.constant = -planeY;
  const hit = ray.intersectPlane(CARRY_PLANE, out);
  if (!hit) return false;
  out.x = THREE.MathUtils.clamp(out.x, -2.75, 2.75);
  out.z = THREE.MathUtils.clamp(out.z, -1.35, 1.75);
  return true;
}

export function distanceXZ(x1: number, z1: number, x2: number, z2: number): number {
  return Math.hypot(x1 - x2, z1 - z2);
}

export function distanceToBeakerXZ(x: number, z: number): number {
  return distanceXZ(x, z, BEAKER_CENTER_X, BEAKER_CENTER_Z);
}
