import { RoundedBox } from '@react-three/drei';
import { useMemo } from 'react';
import * as THREE from 'three';
import type { GraphicsMode } from '../../types/lab';
import { MAT_POS, WASH_ZONE_POS } from './dragPlane';

interface LabRoom3DProps {
  graphicsMode: GraphicsMode;
  variant: 'chemistry' | 'physics';
}

/* =========================================================================
 * MODULE-CACHED PROCEDURAL CANVAS TEXTURES (0 per-frame allocation, 60 FPS)
 * ========================================================================= */
let cachedWoodTex: THREE.CanvasTexture | null = null;
let cachedFloorTex: THREE.CanvasTexture | null = null;
let cachedWallTex: THREE.CanvasTexture | null = null;
let cachedPeriodicTex: THREE.CanvasTexture | null = null;
let cachedSafetyTex: THREE.CanvasTexture | null = null;
let cachedWindowSkyTex: THREE.CanvasTexture | null = null;

function finalizeTex(
  canvas: HTMLCanvasElement,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function getWoodBenchTexture(): THREE.CanvasTexture {
  if (cachedWoodTex) return cachedWoodTex;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#e5c69f';
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 64; i++) {
      const y = (i / 64) * 512;
      ctx.fillStyle =
        i % 2 === 0 ? 'rgba(176, 128, 78, 0.14)' : 'rgba(255, 248, 238, 0.16)';
      ctx.fillRect(0, y, 512, 4 + (i % 5));
    }
    ctx.strokeStyle = 'rgba(145, 102, 60, 0.18)';
    ctx.lineWidth = 2;
    for (let p = 1; p < 4; p++) {
      ctx.beginPath();
      ctx.moveTo(0, p * 128);
      ctx.lineTo(512, p * 128);
      ctx.stroke();
    }
  }
  cachedWoodTex = finalizeTex(canvas, 3, 1.8);
  return cachedWoodTex;
}

function getFloorTileTexture(): THREE.CanvasTexture {
  if (cachedFloorTex) return cachedFloorTex;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#dce5ef';
    ctx.fillRect(0, 0, 512, 512);
    // Subtle checkerboard sheen variation for realistic bright lab floor tiles
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        ctx.fillStyle = (r + c) % 2 === 0 ? '#e2eaf2' : '#d5e0ec';
        ctx.fillRect(c * 128, r * 128, 128, 128);
      }
    }
    ctx.strokeStyle = '#b4c3d4';
    ctx.lineWidth = 4;
    for (let i = 0; i <= 4; i++) {
      ctx.beginPath();
      ctx.moveTo(0, i * 128);
      ctx.lineTo(512, i * 128);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(i * 128, 0);
      ctx.lineTo(i * 128, 512);
      ctx.stroke();
    }
  }
  cachedFloorTex = finalizeTex(canvas, 5, 5);
  return cachedFloorTex;
}

function getWallTexture(): THREE.CanvasTexture {
  if (cachedWallTex) return cachedWallTex;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Upper daylight cream-ivory lab wall paint
    const grad = ctx.createLinearGradient(0, 0, 0, 290);
    grad.addColorStop(0, '#f8fafc');
    grad.addColorStop(1, '#f3f5f0');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 290);

    // Subtle dado rail trim
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(0, 286, 512, 8);

    // Lower bright lab ceramic tile wainscoting
    ctx.fillStyle = '#edf3f8';
    ctx.fillRect(0, 294, 512, 218);
    ctx.strokeStyle = '#d5e0ec';
    ctx.lineWidth = 2;
    const rh = 36;
    const cw = 64;
    for (let y = 294; y <= 512; y += rh) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(512, y);
      ctx.stroke();
      const rowIdx = Math.round((y - 294) / rh);
      const offset = rowIdx % 2 === 0 ? 0 : cw / 2;
      for (let x = -cw; x <= 512; x += cw) {
        ctx.beginPath();
        ctx.moveTo(x + offset, y);
        ctx.lineTo(x + offset, y + rh);
        ctx.stroke();
      }
    }
  }
  cachedWallTex = finalizeTex(canvas, 3, 1);
  return cachedWallTex;
}

function getPeriodicTableTexture(): THREE.CanvasTexture {
  if (cachedPeriodicTex) return cachedPeriodicTex;
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 560;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Whiteboard base
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 1024, 560);

    // Header band
    ctx.fillStyle = '#eff6ff';
    ctx.fillRect(20, 18, 984, 58);
    ctx.strokeStyle = '#bfdbfe';
    ctx.lineWidth = 2;
    ctx.strokeRect(20, 18, 984, 58);

    ctx.fillStyle = '#1e3a8a';
    ctx.font = 'bold 28px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('BẢNG TUẦN HOÀN CÁC NGUYÊN TỐ HÓA HỌC (IUPAC — GDPT 2018)', 512, 56);

    // 18-column simplified iconic grid with real elements for KHTN 6–9
    const elements: Array<{ r: number; c: number; sym: string; num: number; bg: string }> = [
      { r: 0, c: 0, sym: 'H', num: 1, bg: '#dbeafe' },
      { r: 0, c: 17, sym: 'He', num: 2, bg: '#ede9fe' },
      { r: 1, c: 0, sym: 'Li', num: 3, bg: '#fee2e2' },
      { r: 1, c: 1, sym: 'Be', num: 4, bg: '#ffedd5' },
      { r: 1, c: 12, sym: 'B', num: 5, bg: '#fef3c7' },
      { r: 1, c: 13, sym: 'C', num: 6, bg: '#dbeafe' },
      { r: 1, c: 14, sym: 'N', num: 7, bg: '#dbeafe' },
      { r: 1, c: 15, sym: 'O', num: 8, bg: '#dbeafe' },
      { r: 1, c: 16, sym: 'F', num: 9, bg: '#dcfce7' },
      { r: 1, c: 17, sym: 'Ne', num: 10, bg: '#ede9fe' },
      { r: 2, c: 0, sym: 'Na', num: 11, bg: '#fee2e2' },
      { r: 2, c: 1, sym: 'Mg', num: 12, bg: '#ffedd5' },
      { r: 2, c: 12, sym: 'Al', num: 13, bg: '#e0f2fe' },
      { r: 2, c: 13, sym: 'Si', num: 14, bg: '#fef3c7' },
      { r: 2, c: 14, sym: 'P', num: 15, bg: '#dbeafe' },
      { r: 2, c: 15, sym: 'S', num: 16, bg: '#dbeafe' },
      { r: 2, c: 16, sym: 'Cl', num: 17, bg: '#dcfce7' },
      { r: 2, c: 17, sym: 'Ar', num: 18, bg: '#ede9fe' },
      { r: 3, c: 0, sym: 'K', num: 19, bg: '#fee2e2' },
      { r: 3, c: 1, sym: 'Ca', num: 20, bg: '#ffedd5' },
      { r: 3, c: 6, sym: 'Mn', num: 25, bg: '#fef9c3' },
      { r: 3, c: 7, sym: 'Fe', num: 26, bg: '#fef9c3' },
      { r: 3, c: 10, sym: 'Cu', num: 29, bg: '#fef9c3' },
      { r: 3, c: 11, sym: 'Zn', num: 30, bg: '#fef9c3' },
      { r: 3, c: 16, sym: 'Br', num: 35, bg: '#dcfce7' },
      { r: 3, c: 17, sym: 'Kr', num: 36, bg: '#ede9fe' },
      { r: 4, c: 10, sym: 'Ag', num: 47, bg: '#fef9c3' },
      { r: 4, c: 16, sym: 'I', num: 53, bg: '#dcfce7' },
      { r: 5, c: 1, sym: 'Ba', num: 56, bg: '#ffedd5' },
      { r: 5, c: 10, sym: 'Au', num: 79, bg: '#fef9c3' },
    ];
    const lookup = new Map(elements.map((e) => [`${e.r}_${e.c}`, e]));

    const startX = 28;
    const startY = 96;
    const cellW = 52;
    const cellH = 58;
    const gap = 2;

    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 18; c++) {
        // Standard periodic table empty gaps
        if (r === 0 && c > 0 && c < 17) continue;
        if ((r === 1 || r === 2) && c > 1 && c < 12) continue;

        const x = startX + c * (cellW + gap);
        const y = startY + r * (cellH + gap);
        const item = lookup.get(`${r}_${c}`);

        let fill = '#f1f5f9';
        if (item) {
          fill = item.bg;
        } else if (c === 0) fill = '#fee2e2';
        else if (c === 1) fill = '#ffedd5';
        else if (c >= 2 && c <= 11) fill = '#fefce8';
        else if (c === 16) fill = '#dcfce7';
        else if (c === 17) fill = '#ede9fe';
        else fill = '#e0f2fe';

        ctx.fillStyle = fill;
        ctx.fillRect(x, y, cellW, cellH);
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(x, y, cellW, cellH);

        if (item) {
          ctx.fillStyle = '#475569';
          ctx.font = 'bold 11px system-ui, sans-serif';
          ctx.textAlign = 'left';
          ctx.fillText(String(item.num), x + 5, y + 15);
          ctx.fillStyle = '#0f172a';
          ctx.font = 'bold 21px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(item.sym, x + cellW / 2, y + 42);
        }
      }
    }

    // Legend bar at bottom
    const legends = [
      { label: 'Kim loại kiềm', color: '#fee2e2' },
      { label: 'Kim loại chuyển tiếp', color: '#fef9c3' },
      { label: 'Phi kim', color: '#dbeafe' },
      { label: 'Halogen', color: '#dcfce7' },
      { label: 'Khí hiếm', color: '#ede9fe' },
    ];
    legends.forEach((lg, idx) => {
      const lx = 44 + idx * 190;
      ctx.fillStyle = lg.color;
      ctx.fillRect(lx, 520, 22, 18);
      ctx.strokeStyle = '#64748b';
      ctx.strokeRect(lx, 520, 22, 18);
      ctx.fillStyle = '#334155';
      ctx.font = 'bold 15px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(lg.label, lx + 30, 535);
    });
  }
  cachedPeriodicTex = finalizeTex(canvas);
  return cachedPeriodicTex;
}

function getSafetyPosterTexture(): THREE.CanvasTexture {
  if (cachedSafetyTex) return cachedSafetyTex;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 640;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 512, 640);

    // Header
    ctx.fillStyle = '#0f766e';
    ctx.fillRect(0, 0, 512, 108);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.font = 'bold 28px system-ui, sans-serif';
    ctx.fillText('NỘI QUY AN TOÀN', 256, 48);
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillStyle = '#ccfbf1';
    ctx.fillText('PHÒNG THÍ NGHIỆM KHTN 6–9', 256, 84);

    const rules = [
      { badge: '1', color: '#2563eb', title: 'Đeo kính & áo bảo hộ', desc: 'Luôn bảo vệ mắt khi pha acid/base.' },
      { badge: '2', color: '#dc2626', title: 'Tắt đèn cồn bằng nắp đậy', desc: 'Tuyệt đối không dùng miệng thổi lửa.' },
      { badge: '3', color: '#d97706', title: 'Không nếm, ngửi trực tiếp', desc: 'Đọc kỹ nhãn hóa chất trước khi rót.' },
      { badge: '4', color: '#7c3aed', title: 'Không đo quá GHĐ dụng cụ', desc: 'Tránh quá tải lực kế & quá dòng mạch.' },
      { badge: '5', color: '#16a34a', title: 'Giữ bàn thí nghiệm gọn sạch', desc: 'Rửa sạch cốc và ngắt nguồn sau khi làm.' },
    ];

    rules.forEach((r, idx) => {
      const y = 136 + idx * 96;
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(26, y, 460, 80);
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 2;
      ctx.strokeRect(26, y, 460, 80);

      ctx.fillStyle = r.color;
      ctx.beginPath();
      ctx.arc(64, y + 40, 22, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 22px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(r.badge, 64, y + 48);

      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 20px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(r.title, 102, y + 34);

      ctx.fillStyle = '#475569';
      ctx.font = '16px system-ui, sans-serif';
      ctx.fillText(r.desc, 102, y + 60);
    });
  }
  cachedSafetyTex = finalizeTex(canvas);
  return cachedSafetyTex;
}

function getWindowSkyTexture(): THREE.CanvasTexture {
  if (cachedWindowSkyTex) return cachedWindowSkyTex;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const sky = ctx.createLinearGradient(0, 0, 0, 512);
    sky.addColorStop(0, '#7dd3fc');
    sky.addColorStop(0.58, '#dbeafe');
    sky.addColorStop(0.76, '#f0f9ff');
    sky.addColorStop(0.77, '#bbf7d0');
    sky.addColorStop(1, '#86efac');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 512, 512);

    // Soft daylight clouds
    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    ctx.beginPath();
    ctx.ellipse(140, 120, 74, 24, 0, 0, Math.PI * 2);
    ctx.ellipse(185, 112, 46, 22, 0, 0, Math.PI * 2);
    ctx.ellipse(380, 165, 68, 20, 0, 0, Math.PI * 2);
    ctx.fill();

    // Soft green treetops along horizon
    ctx.fillStyle = '#4ade80';
    for (let x = 20; x <= 500; x += 62) {
      ctx.beginPath();
      ctx.arc(x, 402 + (x % 3) * 6, 42, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  cachedWindowSkyTex = finalizeTex(canvas);
  return cachedWindowSkyTex;
}

export function LabRoom3D({ graphicsMode, variant }: LabRoom3DProps) {
  const woodTex = useMemo(() => getWoodBenchTexture(), []);
  const floorTex = useMemo(() => getFloorTileTexture(), []);
  const wallTex = useMemo(() => getWallTexture(), []);
  const periodicTex = useMemo(() => getPeriodicTableTexture(), []);
  const safetyTex = useMemo(() => getSafetyPosterTexture(), []);
  const windowSkyTex = useMemo(() => getWindowSkyTexture(), []);

  const benchWidth = variant === 'physics' ? 8.8 : 8.2;
  const benchDepth = variant === 'physics' ? 3.8 : 3.6;
  const legOffsetX = benchWidth / 2 - 0.34;
  const legFrontZ = 0.15 + benchDepth / 2 - 0.28;
  const legBackZ = 0.15 - benchDepth / 2 + 0.28;

  const isHigh = graphicsMode === 'high';

  return (
    <group>
      {/* =================================================================
          1. STURDY LAB BENCH (Top at EXACT y = 0.0, 4 legs touching floor)
          ================================================================= */}
      <group>
        {/* Tabletop slab */}
        <mesh position={[0, -0.09, 0.15]} receiveShadow={isHigh} castShadow={false}>
          <boxGeometry args={[benchWidth, 0.18, benchDepth]} />
          {isHigh ? (
            <meshStandardMaterial map={woodTex} roughness={0.54} metalness={0.04} />
          ) : (
            <meshLambertMaterial map={woodTex} />
          )}
        </mesh>
        {/* Subtle dark edge trim under tabletop */}
        <mesh position={[0, -0.22, 0.15]} castShadow={false}>
          <boxGeometry args={[benchWidth - 0.18, 0.1, benchDepth - 0.18]} />
          <meshStandardMaterial color="#475569" roughness={0.62} metalness={0.25} />
        </mesh>

        {/* 4 Sturdy Steel Legs reaching floor at y = -2.25 */}
        {(
          [
            [-legOffsetX, legFrontZ],
            [legOffsetX, legFrontZ],
            [-legOffsetX, legBackZ],
            [legOffsetX, legBackZ],
          ] as [number, number][]
        ).map(([lx, lz], idx) => (
          <group key={idx} position={[lx, 0, lz]}>
            <mesh position={[0, -1.24, 0]} castShadow={false}>
              <boxGeometry args={[0.15, 2.02, 0.15]} />
              <meshStandardMaterial color="#64748b" roughness={0.45} metalness={0.55} />
            </mesh>
            {/* Rubber foot pad seated cleanly on floor */}
            <mesh position={[0, -2.22, 0]} castShadow={false}>
              <boxGeometry args={[0.2, 0.06, 0.2]} />
              <meshStandardMaterial color="#1e293b" roughness={0.85} />
            </mesh>
          </group>
        ))}

        {/* Horizontal Lower Steel Crossbars between Left & Right Leg Pairs */}
        <mesh position={[-legOffsetX, -1.85, 0.15]} castShadow={false}>
          <boxGeometry args={[0.08, 0.08, benchDepth - 0.6]} />
          <meshStandardMaterial color="#64748b" roughness={0.48} metalness={0.5} />
        </mesh>
        <mesh position={[legOffsetX, -1.85, 0.15]} castShadow={false}>
          <boxGeometry args={[0.08, 0.08, benchDepth - 0.6]} />
          <meshStandardMaterial color="#64748b" roughness={0.48} metalness={0.5} />
        </mesh>
        {/* Back Longitudinal Tie-Bar */}
        <mesh position={[0, -1.85, legBackZ]} castShadow={false}>
          <boxGeometry args={[benchWidth - 0.72, 0.08, 0.08]} />
          <meshStandardMaterial color="#64748b" roughness={0.48} metalness={0.5} />
        </mesh>

        {/* Compact Suspended Under-Bench Storage Drawers (left & right, clear leg space) */}
        {[-legOffsetX + 0.88, legOffsetX - 0.88].map((dx, idx) => (
          <group key={idx} position={[dx, -0.68, 0.2]}>
            <mesh castShadow={false}>
              <boxGeometry args={[1.38, 0.84, benchDepth - 0.7]} />
              <meshStandardMaterial color="#e2e8f0" roughness={0.62} />
            </mesh>
            {/* Front drawer faces & silver handles */}
            {[0.2, -0.2].map((dy, di) => (
              <group key={di} position={[0, dy, (benchDepth - 0.7) / 2 + 0.015]}>
                <mesh castShadow={false}>
                  <boxGeometry args={[1.24, 0.34, 0.025]} />
                  <meshStandardMaterial color="#f8fafc" roughness={0.52} />
                </mesh>
                <mesh position={[0, 0.02, 0.03]} castShadow={false}>
                  <boxGeometry args={[0.32, 0.035, 0.035]} />
                  <meshStandardMaterial color="#94a3b8" metalness={0.75} roughness={0.28} />
                </mesh>
              </group>
            ))}
          </group>
        ))}

        {/* Chemistry-only Mixing Mat & Rinse Pad */}
        {variant === 'chemistry' && (
          <>
            <group position={[MAT_POS[0], 0.012, MAT_POS[2]]}>
              <RoundedBox args={[1.95, 0.024, 1.75]} radius={0.06} smoothness={3} receiveShadow={isHigh} castShadow={false}>
                <meshStandardMaterial color="#334155" roughness={0.82} metalness={0.06} />
              </RoundedBox>
              <mesh position={[0, 0.013, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                <ringGeometry args={[0.72, 0.75, 48]} />
                <meshBasicMaterial color="#64748b" transparent opacity={0.55} />
              </mesh>
            </group>

            <group position={[WASH_ZONE_POS[0], 0.01, WASH_ZONE_POS[2]]}>
              <RoundedBox args={[0.64, 0.02, 0.56]} radius={0.04} smoothness={2} receiveShadow={isHigh} castShadow={false}>
                <meshStandardMaterial color="#dbeafe" roughness={0.6} />
              </RoundedBox>
            </group>
          </>
        )}
      </group>

      {/* =================================================================
          2. ENCLOSED 360° LAB ROOM SHELL (No void anywhere!)
          Room Interior: X in [-7.6, +7.6], Z in [-7.2, +7.6], Y in [-2.25, +7.6]
          ================================================================= */}
      <group>
        {/* Bright Ceramic Tiled Floor */}
        <mesh position={[0, -2.25, 0.2]} rotation={[-Math.PI / 2, 0, 0]} castShadow={false}>
          <planeGeometry args={[15.2, 14.8]} />
          {isHigh ? (
            <meshStandardMaterial map={floorTex} roughness={0.72} />
          ) : (
            <meshLambertMaterial map={floorTex} />
          )}
        </mesh>

        {/* Clean Acoustic Lab Ceiling */}
        <mesh position={[0, 7.6, 0.2]} rotation={[Math.PI / 2, 0, 0]} castShadow={false}>
          <planeGeometry args={[15.2, 14.8]} />
          <meshLambertMaterial color="#f1f5f9" />
        </mesh>

        {/* 3 Modern Linear LED Ceiling Light Strips (Emissive only, 0 extra lights -> 60 FPS) */}
        {[-3.2, 0.2, 3.6].map((lz) => (
          <group key={lz} position={[0, 7.46, lz]}>
            <mesh castShadow={false}>
              <boxGeometry args={[8.4, 0.08, 0.42]} />
              <meshStandardMaterial color="#cbd5e1" roughness={0.45} metalness={0.3} />
            </mesh>
            <mesh position={[0, -0.045, 0]} castShadow={false}>
              <boxGeometry args={[8.1, 0.02, 0.3]} />
              <meshStandardMaterial
                color="#ffffff"
                emissive="#ffffff"
                emissiveIntensity={0.85}
                roughness={0.2}
              />
            </mesh>
          </group>
        ))}

        {/* BACK WALL (z = -7.2) */}
        <mesh position={[0, 2.675, -7.2]} castShadow={false}>
          <planeGeometry args={[15.2, 9.85]} />
          {isHigh ? (
            <meshStandardMaterial map={wallTex} roughness={0.84} />
          ) : (
            <meshLambertMaterial map={wallTex} />
          )}
        </mesh>

        {/* FRONT WALL behind camera (z = +7.6) */}
        <mesh position={[0, 2.675, 7.6]} rotation={[0, Math.PI, 0]} castShadow={false}>
          <planeGeometry args={[15.2, 9.85]} />
          {isHigh ? (
            <meshStandardMaterial map={wallTex} roughness={0.84} />
          ) : (
            <meshLambertMaterial map={wallTex} />
          )}
        </mesh>

        {/* LEFT WALL (x = -7.6) */}
        <mesh position={[-7.6, 2.675, 0.2]} rotation={[0, Math.PI / 2, 0]} castShadow={false}>
          <planeGeometry args={[14.8, 9.85]} />
          {isHigh ? (
            <meshStandardMaterial map={wallTex} roughness={0.84} />
          ) : (
            <meshLambertMaterial map={wallTex} />
          )}
        </mesh>

        {/* RIGHT WALL (x = +7.6) */}
        <mesh position={[7.6, 2.675, 0.2]} rotation={[0, -Math.PI / 2, 0]} castShadow={false}>
          <planeGeometry args={[14.8, 9.85]} />
          {isHigh ? (
            <meshStandardMaterial map={wallTex} roughness={0.84} />
          ) : (
            <meshLambertMaterial map={wallTex} />
          )}
        </mesh>

        {/* Clean Baseboards around all 4 walls */}
        <mesh position={[0, -2.14, -7.14]} castShadow={false}>
          <boxGeometry args={[15.2, 0.22, 0.1]} />
          <meshStandardMaterial color="#cbd5e1" roughness={0.75} />
        </mesh>
        <mesh position={[0, -2.14, 7.54]} castShadow={false}>
          <boxGeometry args={[15.2, 0.22, 0.1]} />
          <meshStandardMaterial color="#cbd5e1" roughness={0.75} />
        </mesh>
        <mesh position={[-7.54, -2.14, 0.2]} castShadow={false}>
          <boxGeometry args={[0.1, 0.22, 14.8]} />
          <meshStandardMaterial color="#cbd5e1" roughness={0.75} />
        </mesh>
        <mesh position={[7.54, -2.14, 0.2]} castShadow={false}>
          <boxGeometry args={[0.1, 0.22, 14.8]} />
          <meshStandardMaterial color="#cbd5e1" roughness={0.75} />
        </mesh>
      </group>

      {/* =================================================================
          3. BACK WALL DETAILS: Credenza, Glass Cabinet, Periodic Table & Safety Board
          ================================================================= */}
      <group>
        {/* Back Lab Counter Credenza */}
        <mesh position={[0.4, -1.16, -6.68]} castShadow={false}>
          <boxGeometry args={[12.8, 2.18, 0.96]} />
          <meshStandardMaterial color="#e2e8f0" roughness={0.72} />
        </mesh>
        <mesh position={[0.4, -0.02, -6.64]} castShadow={false}>
          <boxGeometry args={[13.0, 0.12, 1.06]} />
          <meshStandardMaterial map={woodTex} roughness={0.56} />
        </mesh>
        {/* Decorative glassware silhouettes along back counter */}
        {[-2.3, -1.75, 1.85, 2.45, 3.05].map((x, idx) => (
          <mesh key={x} position={[x, 0.28 + (idx % 2) * 0.06, -6.58]} castShadow={false}>
            <cylinderGeometry args={[0.11, 0.14, 0.48 + (idx % 2) * 0.12, 14]} />
            <meshStandardMaterial
              color={idx === 2 ? '#fef08a' : idx === 0 ? '#93c5fd' : '#e0f2fe'}
              transparent
              opacity={0.55}
              roughness={0.2}
            />
          </mesh>
        ))}

        {/* Framed Periodic Table Whiteboard (Center-Left Back Wall) */}
        <group position={[-0.7, 2.85, -7.12]}>
          <mesh castShadow={false}>
            <boxGeometry args={[5.45, 3.08, 0.08]} />
            <meshStandardMaterial color="#94a3b8" metalness={0.4} roughness={0.45} />
          </mesh>
          <mesh position={[0, 0, 0.045]} castShadow={false}>
            <planeGeometry args={[5.25, 2.88]} />
            <meshStandardMaterial map={periodicTex} roughness={0.45} />
          </mesh>
          {/* Whiteboard Marker Tray */}
          <mesh position={[0, -1.56, 0.12]} castShadow={false}>
            <boxGeometry args={[2.6, 0.06, 0.16]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.35} roughness={0.4} />
          </mesh>
        </group>

        {/* Framed Lab Safety Rules Poster (Center-Right Back Wall) */}
        <group position={[3.45, 2.85, -7.12]}>
          <mesh castShadow={false}>
            <boxGeometry args={[2.22, 2.78, 0.07]} />
            <meshStandardMaterial color="#0f766e" roughness={0.5} />
          </mesh>
          <mesh position={[0, 0, 0.04]} castShadow={false}>
            <planeGeometry args={[2.08, 2.62]} />
            <meshStandardMaterial map={safetyTex} roughness={0.55} />
          </mesh>
        </group>

        {/* Tall Glass-Door Laboratory Reagent Cabinet (Back-Left) */}
        <group position={[-5.35, 1.4, -6.68]}>
          {/* Cabinet Outer Box */}
          <mesh castShadow={false}>
            <boxGeometry args={[2.45, 4.4, 0.84]} />
            <meshStandardMaterial color="#f1f5f9" roughness={0.62} />
          </mesh>
          {/* Recessed Dark-Slate Interior Backing */}
          <mesh position={[0, 0.1, 0.36]} castShadow={false}>
            <boxGeometry args={[2.18, 3.85, 0.06]} />
            <meshStandardMaterial color="#dbe4ee" roughness={0.8} />
          </mesh>
          {/* 3 Interior Shelves + Colorful Reagent Bottles */}
          {[-0.95, 0.15, 1.25].map((sy, si) => (
            <group key={si} position={[0, sy, 0.2]}>
              <mesh castShadow={false}>
                <boxGeometry args={[2.18, 0.07, 0.62]} />
                <meshStandardMaterial color="#cbd5e1" roughness={0.6} />
              </mesh>
              {[-0.78, -0.38, 0.02, 0.42, 0.78].map((bx, bi) => {
                const colors = ['#b45309', '#2563eb', '#e2e8f0', '#16a34a', '#d97706'];
                return (
                  <mesh key={bi} position={[bx, 0.24, 0.06]} castShadow={false}>
                    <cylinderGeometry args={[0.1, 0.11, 0.4, 12]} />
                    <meshStandardMaterial
                      color={colors[(si + bi) % colors.length]}
                      roughness={0.3}
                      transparent={colors[(si + bi) % colors.length] === '#e2e8f0'}
                      opacity={colors[(si + bi) % colors.length] === '#e2e8f0' ? 0.65 : 0.92}
                    />
                  </mesh>
                );
              })}
            </group>
          ))}
          {/* Clean Glossy Glass Cabinet Doors (Low alpha, no transmission) */}
          <mesh position={[-0.55, 0.1, 0.43]} castShadow={false}>
            <boxGeometry args={[1.06, 3.85, 0.025]} />
            <meshStandardMaterial color="#e0f2fe" transparent opacity={0.18} roughness={0.08} />
          </mesh>
          <mesh position={[0.55, 0.1, 0.43]} castShadow={false}>
            <boxGeometry args={[1.06, 3.85, 0.025]} />
            <meshStandardMaterial color="#e0f2fe" transparent opacity={0.18} roughness={0.08} />
          </mesh>
          {/* Center Door Mullion & Silver Handles */}
          <mesh position={[0, 0.1, 0.44]} castShadow={false}>
            <boxGeometry args={[0.07, 3.9, 0.04]} />
            <meshStandardMaterial color="#cbd5e1" roughness={0.45} />
          </mesh>
          {[-0.12, 0.12].map((hx) => (
            <mesh key={hx} position={[hx, -0.1, 0.48]} castShadow={false}>
              <boxGeometry args={[0.035, 0.46, 0.04]} />
              <meshStandardMaterial color="#64748b" metalness={0.75} roughness={0.25} />
            </mesh>
          ))}
        </group>

        {/* Right Back Equipment Display Shelf */}
        <group position={[5.95, 1.95, -6.82]}>
          {[-0.6, 0.45, 1.5].map((sy, idx) => (
            <group key={idx} position={[0, sy, 0]}>
              <mesh castShadow={false}>
                <boxGeometry args={[2.1, 0.08, 0.62]} />
                <meshStandardMaterial map={woodTex} roughness={0.55} />
              </mesh>
              <mesh position={[-0.55, 0.24, 0]} castShadow={false}>
                <boxGeometry args={[0.56, 0.4, 0.42]} />
                <meshStandardMaterial color={idx === 1 ? '#bfdbfe' : '#e2e8f0'} roughness={0.6} />
              </mesh>
              <mesh position={[0.45, 0.26, 0]} castShadow={false}>
                <cylinderGeometry args={[0.14, 0.16, 0.44, 14]} />
                <meshStandardMaterial color={idx === 0 ? '#bae6fd' : '#fde68a'} transparent opacity={0.62} roughness={0.25} />
              </mesh>
            </group>
          ))}
        </group>
      </group>

      {/* =================================================================
          4. LEFT WALL: LARGE SUNLIT DAYLIGHT WINDOW
          ================================================================= */}
      <group position={[-7.52, 2.75, -0.4]} rotation={[0, Math.PI / 2, 0]}>
        {/* Bright Sky Backdrop */}
        <mesh position={[0, 0, -0.02]} castShadow={false}>
          <planeGeometry args={[6.4, 3.85]} />
          <meshBasicMaterial map={windowSkyTex} />
        </mesh>
        {/* Subtle Glass Sheen */}
        <mesh position={[0, 0, 0.03]} castShadow={false}>
          <planeGeometry args={[6.4, 3.85]} />
          <meshStandardMaterial color="#ffffff" transparent opacity={0.14} roughness={0.08} />
        </mesh>
        {/* White Aluminum Window Frame & Mullions */}
        <mesh position={[0, 1.96, 0.06]} castShadow={false}>
          <boxGeometry args={[6.68, 0.16, 0.16]} />
          <meshStandardMaterial color="#ffffff" roughness={0.4} />
        </mesh>
        <mesh position={[0, -1.96, 0.08]} castShadow={false}>
          <boxGeometry args={[6.82, 0.18, 0.26]} />
          <meshStandardMaterial color="#f8fafc" roughness={0.45} />
        </mesh>
        {[-3.26, -1.08, 1.08, 3.26].map((wx) => (
          <mesh key={wx} position={[wx, 0, 0.06]} castShadow={false}>
            <boxGeometry args={[0.14, 3.92, 0.14]} />
            <meshStandardMaterial color="#ffffff" roughness={0.4} />
          </mesh>
        ))}
        <mesh position={[0, 0.35, 0.06]} castShadow={false}>
          <boxGeometry args={[6.5, 0.1, 0.12]} />
          <meshStandardMaterial color="#ffffff" roughness={0.4} />
        </mesh>
      </group>

      {/* =================================================================
          5. RIGHT WALL: GLASSWARE CABINET + FIRE EXTINGUISHER
          ================================================================= */}
      <group position={[7.15, 0, -0.2]} rotation={[0, -Math.PI / 2, 0]}>
        {/* Low Storage Sideboard */}
        <mesh position={[0, -1.16, 0]} castShadow={false}>
          <boxGeometry args={[5.4, 2.18, 0.85]} />
          <meshStandardMaterial color="#e2e8f0" roughness={0.72} />
        </mesh>
        <mesh position={[0, -0.02, 0.04]} castShadow={false}>
          <boxGeometry args={[5.55, 0.12, 0.94]} />
          <meshStandardMaterial map={woodTex} roughness={0.55} />
        </mesh>
        {/* Upper Wall Shelves */}
        {[1.45, 2.65].map((sy) => (
          <mesh key={sy} position={[0, sy, -0.14]} castShadow={false}>
            <boxGeometry args={[4.8, 0.09, 0.48]} />
            <meshStandardMaterial map={woodTex} roughness={0.55} />
          </mesh>
        ))}
        {/* Decorative Lab Bottles on Upper Shelf */}
        {[-1.6, -0.9, 0.8, 1.5].map((bx, i) => (
          <mesh key={bx} position={[bx, 1.72, -0.12]} castShadow={false}>
            <cylinderGeometry args={[0.1, 0.12, 0.44, 12]} />
            <meshStandardMaterial color={i % 2 === 0 ? '#93c5fd' : '#fca5a5'} transparent opacity={0.68} roughness={0.25} />
          </mesh>
        ))}
        {/* Red Safety Fire Extinguisher in Corner */}
        <group position={[3.6, -1.55, -0.05]}>
          <mesh castShadow={false}>
            <cylinderGeometry args={[0.18, 0.18, 1.28, 16]} />
            <meshStandardMaterial color="#dc2626" roughness={0.35} metalness={0.2} />
          </mesh>
          <mesh position={[0, 0.72, 0]} castShadow={false}>
            <cylinderGeometry args={[0.06, 0.12, 0.22, 12]} />
            <meshStandardMaterial color="#334155" roughness={0.45} metalness={0.6} />
          </mesh>
        </group>
      </group>

      {/* =================================================================
          6. FRONT WALL (Behind Camera): Lab Door & Clock (for full 360° view)
          ================================================================= */}
      <group position={[0, 0, 7.52]} rotation={[0, Math.PI, 0]}>
        {/* Classroom Lab Entrance Door */}
        <group position={[-3.4, 0.2, 0]}>
          <mesh castShadow={false}>
            <boxGeometry args={[2.3, 4.9, 0.12]} />
            <meshStandardMaterial color="#cbd5e1" roughness={0.55} />
          </mesh>
          <mesh position={[0, -0.05, 0.04]} castShadow={false}>
            <boxGeometry args={[2.06, 4.72, 0.08]} />
            <meshStandardMaterial color="#f8fafc" roughness={0.5} />
          </mesh>
          {/* Door Glass Vision Panel */}
          <mesh position={[0, 0.85, 0.09]} castShadow={false}>
            <boxGeometry args={[0.92, 1.65, 0.02]} />
            <meshStandardMaterial color="#dbeafe" transparent opacity={0.55} roughness={0.12} />
          </mesh>
          {/* Door Handle */}
          <mesh position={[0.76, -0.25, 0.14]} castShadow={false}>
            <boxGeometry args={[0.26, 0.06, 0.1]} />
            <meshStandardMaterial color="#64748b" metalness={0.75} roughness={0.25} />
          </mesh>
        </group>

        {/* Minimalist Modern Classroom Wall Clock */}
        <group position={[2.2, 3.65, 0.04]}>
          <mesh rotation={[Math.PI / 2, 0, 0]} castShadow={false}>
            <cylinderGeometry args={[0.52, 0.52, 0.08, 28]} />
            <meshStandardMaterial color="#334155" roughness={0.4} />
          </mesh>
          <mesh position={[0, 0, 0.045]} castShadow={false}>
            <circleGeometry args={[0.46, 28]} />
            <meshBasicMaterial color="#ffffff" />
          </mesh>
          <mesh position={[0, 0.14, 0.055]} castShadow={false}>
            <boxGeometry args={[0.03, 0.28, 0.01]} />
            <meshBasicMaterial color="#0f172a" />
          </mesh>
          <mesh position={[0.12, 0, 0.055]} castShadow={false}>
            <boxGeometry args={[0.24, 0.03, 0.01]} />
            <meshBasicMaterial color="#2563eb" />
          </mesh>
        </group>
      </group>
    </group>
  );
}
