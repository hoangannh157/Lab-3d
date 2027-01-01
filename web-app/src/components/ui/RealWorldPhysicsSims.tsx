import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Eye,
  Power,
  RotateCcw,
  ShieldAlert,
  Waves,
  Zap,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import type { GuidedStep } from '../../data/realWorldLessons';
import {
  type PhysicsRealWorldScenarioId,
  computeCargoShipDraft,
  computeDimmerCircuit,
  computeHouseholdBreaker,
  computeMagnifyingLens,
  computeMarketScale,
  computePeriscopeRay,
  computeSpearfishingRefraction,
  computeSubmarineBuoyancy,
} from '../../data/realWorldPhysics';

interface SimControlProps {
  guidedStep: GuidedStep;
  onChallengeComplete: () => void;
}

/* =========================================================================
 * 1. [Lớp 6 • Lò xo] CÂN TREO ĐI CHỢ (P = 10m)
 * ========================================================================= */
const MARKET_ITEMS = [
  { id: 'milk', label: 'Hộp sữa (100 g)', massG: 100, color: '#38bdf8' },
  { id: 'oranges', label: 'Túi cam (300 g)', massG: 300, color: '#f97316' },
  { id: 'fish', label: 'Con cá (500 g)', massG: 500, color: '#64748b' },
  { id: 'melon', label: 'Dưa hấu (1.5 kg)', massG: 1500, color: '#16a34a' },
] as const;

function MarketHangingScaleSim({ guidedStep, onChallengeComplete }: SimControlProps) {
  const [bag, setBag] = useState<string[]>(['oranges']);
  const masses = bag.map((id) => MARKET_ITEMS.find((i) => i.id === id)?.massG ?? 0);
  const res = computeMarketScale(masses);

  useEffect(() => {
    if (guidedStep === 1) setBag(['milk', 'oranges']);
    else if (guidedStep === 2) setBag(['oranges', 'fish', 'melon']);
    else if (guidedStep === 3) setBag(['milk']);
  }, [guidedStep]);

  useEffect(() => {
    if (guidedStep === 3 && res.totalMassKg > 1.0 && !res.overLimit) {
      onChallengeComplete();
    }
  }, [guidedStep, res.totalMassKg, res.overLimit, onChallengeComplete]);

  const springStretchPx = Math.min(58, res.deltaLCm * 5.2);
  const needleAngleDeg = Math.min(285, (res.weightN / 25) * 260) - 130;

  return (
    <div className="space-y-3.5">
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-[#F8FAFC] shadow-xs">
        <svg viewBox="0 0 640 285" className="h-[275px] w-full">
          <rect x="-160" y="0" width="960" height="232" fill="#f0f9ff" />
          <rect x="-160" y="232" width="960" height="53" fill="#e2e8f0" />
          {[-120, -40, 40, 120, 200, 280, 360, 440, 520, 600, 680].map((x, idx) => (
            <rect
              key={x}
              x={x}
              y="0"
              width="80"
              height="26"
              fill={idx % 2 === 0 ? '#ea580c' : '#fff7ed'}
              opacity="0.88"
            />
          ))}
          <rect x="260" y="24" width="120" height="8" rx="4" fill="#475569" />

          <circle cx="320" cy="86" r="46" fill="#ffffff" stroke={res.overLimit ? '#dc2626' : '#334155'} strokeWidth="4" />
          <circle cx="320" cy="86" r="37" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1.5" />
          <text x="320" y="116" textAnchor="middle" fill="#475569" fontSize="9.5" fontWeight="700">
            GHĐ 2.5 kg
          </text>
          <g transform={`translate(320, 86) rotate(${needleAngleDeg})`}>
            <line x1="0" y1="6" x2="0" y2="-30" stroke="#dc2626" strokeWidth="2.8" strokeLinecap="round" />
            <circle cx="0" cy="0" r="4.5" fill="#1e293b" />
          </g>

          <path
            d={`M320 132 L310 ${136 + springStretchPx * 0.16} L330 ${140 + springStretchPx * 0.33} L310 ${144 + springStretchPx * 0.5} L330 ${148 + springStretchPx * 0.66} L310 ${152 + springStretchPx * 0.83} L320 ${158 + springStretchPx}`}
            fill="none"
            stroke={res.overLimit ? '#dc2626' : '#475569'}
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d={`M320 ${158 + springStretchPx} C332 ${164 + springStretchPx} 330 ${178 + springStretchPx} 316 ${176 + springStretchPx}`}
            fill="none"
            stroke="#334155"
            strokeWidth="3.2"
            strokeLinecap="round"
          />

          <g transform={`translate(320, ${184 + springStretchPx})`}>
            <path d="M-54 0 L54 0 L42 46 L-42 46 Z" fill="#fef3c7" stroke="#d97706" strokeWidth="2.5" />
            {bag.includes('milk') && (
              <g transform="translate(-32, 6)">
                <rect x="0" y="6" width="18" height="28" rx="2" fill="#38bdf8" stroke="#0284c7" strokeWidth="1.5" />
                <polygon points="0,6 9,0 18,6" fill="#e0f2fe" stroke="#0284c7" strokeWidth="1.2" />
              </g>
            )}
            {bag.includes('oranges') && (
              <g transform="translate(-6, 16)">
                <circle cx="0" cy="8" r="9" fill="#f97316" stroke="#c2410c" strokeWidth="1.2" />
                <circle cx="12" cy="11" r="8.5" fill="#fb923c" stroke="#c2410c" strokeWidth="1.2" />
                <circle cx="6" cy="0" r="8" fill="#f97316" stroke="#c2410c" strokeWidth="1.2" />
              </g>
            )}
            {bag.includes('fish') && (
              <g transform="translate(22, 22)">
                <ellipse cx="0" cy="0" rx="15" ry="7" fill="#94a3b8" stroke="#475569" strokeWidth="1.5" />
                <polygon points="14,0 23,-7 23,7" fill="#64748b" />
                <circle cx="-8" cy="-1.5" r="1.6" fill="#0f172a" />
              </g>
            )}
            {bag.includes('melon') && (
              <g transform="translate(0, -4)">
                <ellipse cx="0" cy="18" rx="24" ry="18" fill="#16a34a" stroke="#14532d" strokeWidth="2" />
                <path d="M-10 2 Q-14 18 -10 34 M0 0 L0 36 M10 2 Q14 18 10 34" stroke="#14532d" strokeWidth="1.8" fill="none" />
              </g>
            )}
          </g>

          <rect x="16" y="42" width="218" height="84" rx="12" fill="#ffffff" stroke="#cbd5e1" />
          <text x="30" y="65" fill="#475569" fontSize="11.5" fontWeight="700">
            SỐ ĐO CÂN LÒ XO
          </text>
          <text x="30" y="92" fill={res.overLimit ? '#dc2626' : '#0f172a'} fontSize="21" fontWeight="800">
            {res.totalMassKg.toFixed(2)} kg ({res.weightN.toFixed(1)} N)
          </text>
          <text x="30" y="114" fill="#2563eb" fontSize="11.5" fontWeight="700">
            Độ giãn lò xo Δl = {res.deltaLCm.toFixed(1)} cm
          </text>
        </svg>
      </div>

      {res.overLimit && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-bold text-rose-900">
          <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600" />
          Quá tải giới hạn đo (2.5 kg / 25 N)! Lò xo bị dãn vượt ngưỡng đàn hồi — hãy tháo bớt hàng.
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {MARKET_ITEMS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setBag((prev) => [...prev, item.id])}
            className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-800 hover:border-blue-400 hover:bg-blue-50 cursor-pointer"
          >
            + {item.label}
          </button>
        ))}
        <button
          type="button"
          onClick={() => setBag([])}
          className="flex items-center gap-1 rounded-xl border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Tháo sạch
        </button>
      </div>
    </div>
  );
}

/* =========================================================================
 * 2. [Lớp 6 • Lò xo] GIẢM XÓC XE MÁY QUA GỜ GIẢM TỐC
 * ========================================================================= */
function MotorbikeShockSim({ guidedStep, onChallengeComplete }: SimControlProps) {
  const [load, setLoad] = useState<'one' | 'two' | 'heavy'>('one');
  const [onBump, setOnBump] = useState(false);

  useEffect(() => {
    if (guidedStep === 1) {
      setLoad('one');
      setOnBump(true);
    } else if (guidedStep === 2) {
      setLoad('two');
      setOnBump(true);
    } else if (guidedStep === 3) {
      setLoad('one');
      setOnBump(false);
    }
  }, [guidedStep]);

  useEffect(() => {
    if (guidedStep === 3 && load === 'heavy' && onBump) {
      onChallengeComplete();
    }
  }, [guidedStep, load, onBump, onChallengeComplete]);

  const loadMassKg = load === 'one' ? 60 : load === 'two' ? 120 : 195;
  const staticCompress = load === 'one' ? 8 : load === 'two' ? 18 : 30;
  const bumpCompress = onBump ? (load === 'heavy' ? 18 : 14) : 0;
  const totalCompress = staticCompress + bumpCompress;
  const wheelY = onBump ? 174 : 192;
  const bodyY = 122 + staticCompress * 0.45 - (onBump ? 10 : 0);

  return (
    <div className="space-y-3.5">
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-[#F0F9FF] shadow-xs">
        <svg viewBox="0 0 640 270" className="h-[260px] w-full">
          <rect x="-160" y="0" width="960" height="205" fill="#e0f2fe" />
          <rect x="-160" y="205" width="960" height="65" fill="#64748b" />
          <line x1="-160" y1="205" x2="800" y2="205" stroke="#94a3b8" strokeWidth="3" />
          <path d="M265 206 Q320 180 375 206 Z" fill="#facc15" stroke="#1e293b" strokeWidth="2.5" />

          <g transform={`translate(320, ${bodyY})`} className="transition-transform duration-300">
            <path d="M-86 -10 Q-18 -26 68 -8 L56 16 L-76 16 Z" fill="#2563eb" stroke="#1d4ed8" strokeWidth="2.5" />
            <rect x="-64" y="-26" width="92" height="16" rx="8" fill="#1e293b" />
            <circle cx="-18" cy="-48" r="13" fill="#fb923c" />
            {load !== 'one' && <circle cx="-46" cy="-46" r="12" fill="#10b981" />}
            {load === 'heavy' && (
              <rect x="-88" y="-56" width="32" height="28" rx="4" fill="#d97706" stroke="#92400e" strokeWidth="2" />
            )}
          </g>

          <g>
            <line x1="305" y1={bodyY + 14} x2="320" y2={wheelY} stroke="#94a3b8" strokeWidth="6" />
            <path
              d={`M305 ${bodyY + 16} L294 ${bodyY + 24} L318 ${bodyY + 32} L296 ${bodyY + 40} L320 ${bodyY + 48} L302 ${bodyY + 56} L320 ${wheelY - 4}`}
              fill="none"
              stroke={load === 'heavy' && onBump ? '#dc2626' : '#ea580c'}
              strokeWidth="4"
              strokeLinecap="round"
            />
          </g>

          <g transform={`translate(320, ${wheelY})`} className="transition-transform duration-300">
            <circle cx="0" cy="0" r="34" fill="#1e293b" />
            <circle cx="0" cy="0" r="20" fill="#cbd5e1" />
            <circle cx="0" cy="0" r="7" fill="#475569" />
          </g>

          <rect x="16" y="16" width="248" height="66" rx="12" fill="#ffffff" stroke="#cbd5e1" />
          <text x="30" y="39" fill="#0f172a" fontSize="13" fontWeight="800">
            Tải trọng: {loadMassKg} kg ({loadMassKg * 10} N)
          </text>
          <text x="30" y="62" fill={load === 'heavy' && onBump ? '#dc2626' : '#ea580c'} fontSize="12" fontWeight="700">
            Độ nén lò xo phuộc: {totalCompress} mm {load === 'heavy' && onBump ? '(Kịch khung!)' : ''}
          </text>
        </svg>
      </div>

      <div className="flex flex-wrap gap-2">
        {(
          [
            { id: 'one', label: '1 người (60 kg)' },
            { id: 'two', label: '2 người (120 kg)' },
            { id: 'heavy', label: 'Chở hàng nặng (195 kg)' },
          ] as const
        ).map((opt) => (
          <button
            key={opt.id}
            type="button"
            onClick={() => setLoad(opt.id)}
            className={`rounded-xl border px-3 py-1.5 text-xs font-bold cursor-pointer ${
              load === opt.id
                ? 'border-blue-600 bg-blue-600 text-white'
                : 'border-slate-200 bg-white text-slate-700'
            }`}
          >
            {opt.label}
          </button>
        ))}
        <button
          type="button"
          onClick={() => setOnBump((b) => !b)}
          className="rounded-xl bg-orange-600 px-4 py-1.5 text-xs font-bold text-white hover:bg-orange-700 cursor-pointer"
        >
          {onBump ? 'Qua khỏi gờ giảm tốc' : 'Chạy qua gờ giảm tốc'}
        </button>
      </div>
    </div>
  );
}

/* =========================================================================
 * 3. [Lớp 7 • Phản xạ] KÍNH TIỀM VỌNG TÀU NGẦM (Periscope)
 * ========================================================================= */
function SubmarinePeriscopeSim({ guidedStep, onChallengeComplete }: SimControlProps) {
  const [mirrorAngle, setMirrorAngle] = useState(45);
  const ray = computePeriscopeRay(mirrorAngle);

  useEffect(() => {
    if (guidedStep === 1) setMirrorAngle(38);
    else if (guidedStep === 2) setMirrorAngle(45);
    else if (guidedStep === 3) setMirrorAngle(39);
  }, [guidedStep]);

  useEffect(() => {
    if (guidedStep === 3 && ray.aligned) {
      onChallengeComplete();
    }
  }, [guidedStep, ray.aligned, onChallengeComplete]);

  const devRad = (ray.exitDeviationDeg * Math.PI) / 180;
  const bottomX = 320 + Math.tan(devRad) * 124;

  return (
    <div className="space-y-3.5">
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-[#F0F9FF] shadow-xs">
        <svg viewBox="0 0 640 280" className="h-[270px] w-full">
          <rect x="-160" y="0" width="960" height="280" fill="#f0f9ff" />
          <rect x="215" y="102" width="52" height="178" fill="#d97706" opacity="0.28" stroke="#b45309" strokeWidth="2" />
          <text x="241" y="196" textAnchor="middle" fill="#92400e" fontSize="11" fontWeight="700" transform="rotate(-90 241 196)">
            TƯỜNG CHẮN / MẶT NƯỚC
          </text>

          <g transform="translate(88, 66)">
            <path d="M-38 10 L38 10 L28 24 L-30 24 Z" fill="#334155" />
            <rect x="-14" y="-6" width="24" height="16" fill="#64748b" />
            <text x="0" y="-14" textAnchor="middle" fill="#0f172a" fontSize="11.5" fontWeight="800">
              Mục tiêu
            </text>
          </g>

          <path
            d="M220 48 L352 48 L352 178 L466 178 L466 232 L288 232 L288 104 L220 104 Z"
            fill="#ffffff"
            stroke="#475569"
            strokeWidth="3.5"
          />

          <g transform={`translate(320, 76) rotate(${mirrorAngle})`}>
            <line x1="-26" y1="0" x2="26" y2="0" stroke="#94a3b8" strokeWidth="7" strokeLinecap="round" />
            <line x1="-26" y1="-2" x2="26" y2="-2" stroke="#38bdf8" strokeWidth="2.2" />
          </g>

          <g transform={`translate(320, 204) rotate(${mirrorAngle})`}>
            <line x1="-26" y1="0" x2="26" y2="0" stroke="#94a3b8" strokeWidth="7" strokeLinecap="round" />
            <line x1="-26" y1="-2" x2="26" y2="-2" stroke="#38bdf8" strokeWidth="2.2" />
          </g>

          <line x1="126" y1="76" x2="320" y2="76" stroke="#dc2626" strokeWidth="3" />
          <polygon points="222,70 234,76 222,82" fill="#dc2626" />
          <line x1="320" y1="76" x2={bottomX} y2="204" stroke="#dc2626" strokeWidth="3" />
          <polygon points="314,136 320,148 326,136" fill="#dc2626" />
          {ray.aligned && (
            <>
              <line x1="320" y1="204" x2="498" y2="204" stroke="#dc2626" strokeWidth="3" />
              <polygon points="416,198 428,204 416,210" fill="#dc2626" />
            </>
          )}

          <g transform="translate(524, 204)">
            <path d="M-24 0 Q0 -18 24 0 Q0 18 -24 0 Z" fill="#ffffff" stroke="#1e293b" strokeWidth="2.5" />
            <circle cx="-4" cy="0" r="8" fill="#2563eb" />
            <circle cx="-4" cy="0" r="3.5" fill="#0f172a" />
            <text x="0" y="34" textAnchor="middle" fill="#0f172a" fontSize="11.5" fontWeight="800">
              Mắt quan sát
            </text>
          </g>

          <rect x="404" y="16" width="222" height="72" rx="12" fill="#ffffff" stroke="#cbd5e1" />
          <text x="418" y="39" fill="#0f172a" fontSize="12.5" fontWeight="800">
            Góc gương: {mirrorAngle}° (i = i&apos; = {ray.incidentDeg}°)
          </text>
          <text x="418" y="61" fill={ray.aligned ? '#15803d' : '#dc2626'} fontSize="11.5" fontWeight="700">
            {ray.aligned ? 'Khớp 45° — Nhìn rõ mục tiêu!' : 'Lệch góc — Tia sáng đập vào vách!'}
          </text>
        </svg>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <label className="flex flex-1 items-center gap-3 text-xs font-semibold text-slate-700">
          <span>Xoay góc 2 gương ({mirrorAngle}°):</span>
          <input
            type="range"
            min={35}
            max={55}
            step={1}
            value={mirrorAngle}
            onChange={(e) => setMirrorAngle(Number(e.target.value))}
            className="flex-1 accent-blue-600 cursor-pointer"
          />
        </label>
        <button
          type="button"
          onClick={() => setMirrorAngle(45)}
          className="rounded-xl bg-blue-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-blue-700 cursor-pointer"
        >
          Đặt chuẩn 45°
        </button>
      </div>
    </div>
  );
}

/* =========================================================================
 * 4. [Lớp 7 • Phản xạ] GƯƠNG CHIẾU HẬU Ô TÔ & ĐIỂM MÙ
 * ========================================================================= */
function CarBlindSpotSim({ guidedStep, onChallengeComplete }: SimControlProps) {
  const [motoOffsetY, setMotoOffsetY] = useState(195);
  const [mirrorTilt, setMirrorTilt] = useState(14);

  useEffect(() => {
    if (guidedStep === 1) {
      setMotoOffsetY(205);
      setMirrorTilt(12);
    } else if (guidedStep === 2) {
      setMotoOffsetY(205);
      setMirrorTilt(28);
    } else if (guidedStep === 3) {
      setMotoOffsetY(205);
      setMirrorTilt(12);
    }
  }, [guidedStep]);

  const idealCenterY = 135 + (mirrorTilt - 10) * 3.8;
  const inMirrorView = Math.abs(motoOffsetY - idealCenterY) <= 32;

  useEffect(() => {
    if (guidedStep === 3 && inMirrorView) {
      onChallengeComplete();
    }
  }, [guidedStep, inMirrorView, onChallengeComplete]);

  return (
    <div className="space-y-3.5">
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-[#F1F5F9] shadow-xs">
        <svg viewBox="0 0 640 270" className="h-[260px] w-full">
          <rect x="-160" y="0" width="960" height="270" fill="#cbd5e1" />
          <rect x="-160" y="0" width="960" height="32" fill="#bbf7d0" />
          <rect x="-160" y="238" width="960" height="32" fill="#bbf7d0" />
          <line x1="-160" y1="135" x2="800" y2="135" stroke="#ffffff" strokeWidth="3" strokeDasharray="18 14" />

          <polygon points={`428,128 80,${idealCenterY - 42} 80,${idealCenterY + 42}`} fill="#22c55e" opacity="0.18" />
          <polygon points="428,128 210,236 390,236" fill="#ef4444" opacity="0.14" />

          <rect x="370" y="54" width="170" height="72" rx="18" fill="#2563eb" stroke="#1d4ed8" strokeWidth="2.5" />
          <rect x="412" y="64" width="76" height="52" rx="10" fill="#bae6fd" />
          <circle cx="445" cy="96" r="5" fill="#0f172a" />
          <g transform={`translate(428, 128) rotate(${-mirrorTilt})`}>
            <line x1="-12" y1="0" x2="12" y2="0" stroke="#0f172a" strokeWidth="4.5" strokeLinecap="round" />
            <line x1="-12" y1="2" x2="12" y2="2" stroke="#38bdf8" strokeWidth="2" />
          </g>

          <g transform={`translate(220, ${motoOffsetY})`}>
            <rect x="-24" y="-8" width="48" height="16" rx="7" fill="#ea580c" stroke="#9a3412" strokeWidth="2" />
            <circle cx="0" cy="0" r="7" fill="#1e293b" />
          </g>

          {inMirrorView && (
            <>
              <line x1="220" y1={motoOffsetY} x2="428" y2="128" stroke="#dc2626" strokeWidth="2.5" />
              <line x1="428" y1="128" x2="445" y2="96" stroke="#dc2626" strokeWidth="2.5" />
            </>
          )}

          <rect x="16" y="42" width="246" height="60" rx="12" fill="#ffffff" stroke="#cbd5e1" />
          <text x="30" y="64" fill={inMirrorView ? '#15803d' : '#dc2626'} fontSize="13" fontWeight="800">
            {inMirrorView ? 'Nhìn thấy xe máy trong gương!' : 'Cảnh báo: Xe nằm trong ĐIỂM MÙ!'}
          </text>
          <text x="30" y="86" fill="#475569" fontSize="11.5">
            Góc gương chiếu hậu: {mirrorTilt}°
          </text>
        </svg>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="space-y-1 text-xs font-semibold text-slate-700">
          <span>Vị trí xe máy làn bên ({motoOffsetY} px)</span>
          <input
            type="range"
            min={120}
            max={222}
            value={motoOffsetY}
            onChange={(e) => setMotoOffsetY(Number(e.target.value))}
            className="w-full accent-orange-600 cursor-pointer"
          />
        </label>
        <label className="space-y-1 text-xs font-semibold text-slate-700">
          <span>Chỉnh góc gương chiếu hậu ({mirrorTilt}°)</span>
          <input
            type="range"
            min={8}
            max={34}
            value={mirrorTilt}
            onChange={(e) => setMirrorTilt(Number(e.target.value))}
            className="w-full accent-blue-600 cursor-pointer"
          />
        </label>
      </div>
    </div>
  );
}

/* =========================================================================
 * 5. [Lớp 8 • Archimedes] TÀU NGẦM BƠM / XẢ KHOANG DẰN (Nâng cấp bọt khí & tỷ lệ lực thật)
 * ========================================================================= */
function SubmarineBallastSim({ guidedStep, onChallengeComplete }: SimControlProps) {
  const [ballastTons, setBallastTons] = useState(18);
  const res = computeSubmarineBuoyancy(ballastTons);

  useEffect(() => {
    if (guidedStep === 1) setBallastTons(34); // Tự động bơm nước lặn sâu
    else if (guidedStep === 2) setBallastTons(2); // Tự động đẩy khí nén nổi lên kèm bọt khí!
    else if (guidedStep === 3) setBallastTons(34); // Đặt ở đáy biển để học sinh tự chỉnh về Lơ lửng (18 tấn)!
  }, [guidedStep]);

  useEffect(() => {
    if (guidedStep === 3 && res.state === 'neutral') {
      onChallengeComplete();
    }
  }, [guidedStep, res.state, onChallengeComplete]);

  const subY = res.state === 'floating' ? 88 : res.state === 'neutral' ? 158 : 226;
  const depthM = res.state === 'floating' ? 0 : res.state === 'neutral' ? 18 : 35;
  const waterFillRatio = ballastTons / 36;

  // Chiều dài mũi tên tỉ lệ thực theo lực (F_A = 1030 kN chuẩn 52px; P từ 850..1210 kN tỷ lệ thực)
  const faArrowLen = 52;
  const pArrowLen = Math.round((res.weightKN / 1030) * 52);
  const blowingAir = ballastTons <= 6;

  return (
    <div className="space-y-3.5">
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-[#E0F2FE] shadow-xs">
        <svg viewBox="0 0 640 300" className="h-[290px] w-full">
          <defs>
            <linearGradient id="oceanDaySub" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#7dd3fc" />
              <stop offset="48%" stopColor="#38bdf8" />
              <stop offset="100%" stopColor="#0284c7" />
            </linearGradient>
          </defs>

          <rect x="-160" y="0" width="960" height="72" fill="#e0f2fe" />
          <rect x="-160" y="72" width="960" height="228" fill="url(#oceanDaySub)" />
          <path d="M-160 72 Q0 64 160 72 T480 72 T800 72" fill="none" stroke="#ffffff" strokeWidth="3" opacity="0.82" />

          {/* Depth Ruler */}
          <g fill="#ffffff" fontSize="11" fontWeight="700" opacity="0.92">
            <text x="586" y="88">0 m</text>
            <text x="582" y="160">18 m</text>
            <text x="582" y="232">35 m</text>
            <line x1="572" y1="78" x2="572" y2="250" stroke="#ffffff" strokeWidth="1.5" strokeDasharray="4 4" />
          </g>

          {/* Yellow Submarine with Cutaway Transparent Ballast Tank + Air Bubbles */}
          <g transform={`translate(320, ${subY})`} className="transition-transform duration-700">
            {/* Rising compressed-air bubbles when blowing ballast to surface */}
            {blowingAir && (
              <g fill="#ffffff" opacity="0.88" className="lab-bubble-rise">
                <circle cx="-38" cy="24" r="5" />
                <circle cx="-18" cy="30" r="4" />
                <circle cx="14" cy="28" r="5.5" />
                <circle cx="38" cy="24" r="4" />
                <circle cx="-26" cy="14" r="3.5" />
                <circle cx="24" cy="16" r="3.5" />
              </g>
            )}

            {/* Conning Tower + Periscope */}
            <path d="M-24 -28 L-14 -52 L18 -52 L24 -28 Z" fill="#eab308" stroke="#854d0e" strokeWidth="2.2" />
            <line x1="4" y1="-52" x2="4" y2="-66" stroke="#475569" strokeWidth="3" />
            {/* Propeller */}
            <rect x="-106" y="-12" width="12" height="24" rx="4" fill="#475569" />
            {/* Main Yellow Hull */}
            <rect x="-94" y="-28" width="188" height="56" rx="28" fill="#facc15" stroke="#854d0e" strokeWidth="2.5" />

            {/* Transparent Cutaway Ballast Tank showing real rising/falling seawater */}
            <rect x="-50" y="-18" width="100" height="36" rx="8" fill="#f0f9ff" stroke="#854d0e" strokeWidth="2.2" />
            {waterFillRatio > 0 && (
              <rect
                x="-48"
                y={16 - waterFillRatio * 32}
                width="96"
                height={waterFillRatio * 32}
                rx="4"
                fill="#0284c7"
                opacity="0.88"
              />
            )}
            <text
              x="0"
              y="4"
              textAnchor="middle"
              fill={waterFillRatio > 0.45 ? '#ffffff' : '#0f172a'}
              fontSize="10.5"
              fontWeight="800"
            >
              Khoang dằn {Math.round(waterFillRatio * 100)}%
            </text>

            {/* Proportional Force Arrow F_A (Up, Blue) with Clean White Pill Label */}
            <line x1="116" y1="14" x2="116" y2={14 - faArrowLen} stroke="#1d4ed8" strokeWidth="4.5" strokeLinecap="round" />
            <polygon points={`109,${18 - faArrowLen} 116,${4 - faArrowLen} 123,${18 - faArrowLen}`} fill="#1d4ed8" />
            <rect x="126" y={-faArrowLen + 4} width="96" height="24" rx="7" fill="#ffffff" fillOpacity="0.94" stroke="#93c5fd" />
            <text x="174" y={-faArrowLen + 20} textAnchor="middle" fill="#1d4ed8" fontSize="11.5" fontWeight="800">
              Fₐ = {res.buoyantKN} kN
            </text>

            {/* Proportional Force Arrow P (Down, Red) with Clean White Pill Label */}
            <line x1="-118" y1="-16" x2="-118" y2={-16 + pArrowLen} stroke="#dc2626" strokeWidth="4.5" strokeLinecap="round" />
            <polygon points={`-125,${-20 + pArrowLen} -118,${-6 + pArrowLen} -111,${-20 + pArrowLen}`} fill="#dc2626" />
            <rect x="-224" y={-24 + pArrowLen * 0.5} width="96" height="24" rx="7" fill="#ffffff" fillOpacity="0.94" stroke="#fca5a5" />
            <text x="-176" y={-8 + pArrowLen * 0.5} textAnchor="middle" fill="#dc2626" fontSize="11.5" fontWeight="800">
              P = {res.weightKN} kN
            </text>
          </g>

          {/* Daylight HUD Card */}
          <rect x="16" y="12" width="286" height="54" rx="12" fill="#ffffff" fillOpacity="0.96" stroke="#cbd5e1" />
          <text x="30" y="34" fill="#0f172a" fontSize="13" fontWeight="800">
            {res.state === 'diving'
              ? 'ĐANG LẶN (P > Fₐ)'
              : res.state === 'floating'
                ? 'ĐANG NỔI (P < Fₐ — Xả khí nén!)'
                : 'CÂN BẰNG LƠ LỬNG (P = Fₐ)'}
          </text>
          <text x="30" y="53" fill="#0369a1" fontSize="11.5" fontWeight="700">
            Độ sâu: {depthM} m • Nước khoang dằn: {ballastTons} tấn
          </text>
        </svg>
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setBallastTons(34)}
          className="flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700 cursor-pointer"
        >
          <ArrowDown className="h-3.5 w-3.5" />
          Bơm nước vào khoang (Lặn)
        </button>
        <button
          type="button"
          onClick={() => setBallastTons(18)}
          className="flex items-center gap-1.5 rounded-xl border border-blue-300 bg-blue-50 px-3.5 py-2 text-xs font-bold text-blue-900 hover:bg-blue-100 cursor-pointer"
        >
          <Waves className="h-3.5 w-3.5" />
          Cân bằng (Lơ lửng)
        </button>
        <button
          type="button"
          onClick={() => setBallastTons(2)}
          className="flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 cursor-pointer"
        >
          <ArrowUp className="h-3.5 w-3.5" />
          Đẩy khí nén xả nước (Nổi)
        </button>
      </div>
    </div>
  );
}

/* =========================================================================
 * 6. [Lớp 8 • Archimedes] TÀU CHỞ HÀNG SÔNG ↔ BIỂN
 * ========================================================================= */
function CargoShipSim({ guidedStep, onChallengeComplete }: SimControlProps) {
  const [containers, setContainers] = useState(4);
  const [waterType, setWaterType] = useState<'fresh' | 'sea'>('sea');
  const res = computeCargoShipDraft(containers, waterType);

  useEffect(() => {
    if (guidedStep === 1) {
      setContainers(5);
      setWaterType('sea');
    } else if (guidedStep === 2) {
      setContainers(6);
      setWaterType('fresh');
    } else if (guidedStep === 3) {
      setContainers(3);
      setWaterType('sea');
    }
  }, [guidedStep]);

  useEffect(() => {
    if (guidedStep === 3 && containers >= 6 && waterType === 'fresh') {
      onChallengeComplete();
    }
  }, [guidedStep, containers, waterType, onChallengeComplete]);

  const shipSinkOffset = res.sinks ? 54 : (res.draftRatio - 0.5) * 44;

  return (
    <div className="space-y-3.5">
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-[#E0F2FE] shadow-xs">
        <svg viewBox="0 0 640 275" className="h-[265px] w-full">
          <rect x="-160" y="0" width="960" height="175" fill="#e0f2fe" />
          <rect
            x="-160"
            y="175"
            width="960"
            height="100"
            fill={waterType === 'sea' ? '#0284c7' : '#38bdf8'}
            opacity="0.82"
          />

          <g transform={`translate(320, ${168 + shipSinkOffset})`} className="transition-transform duration-500">
            <rect x="64" y="-66" width="38" height="44" rx="4" fill="#ffffff" stroke="#475569" strokeWidth="2" />
            <rect x="72" y="-56" width="22" height="12" fill="#38bdf8" />
            {Array.from({ length: containers }).map((_, idx) => {
              const col = idx % 4;
              const row = Math.floor(idx / 4);
              const colors = ['#dc2626', '#2563eb', '#16a34a', '#ea580c'];
              return (
                <rect
                  key={idx}
                  x={-98 + col * 38}
                  y={-42 - row * 22}
                  width="35"
                  height="20"
                  rx="2"
                  fill={colors[idx % colors.length]}
                  stroke="#ffffff"
                  strokeWidth="1.2"
                />
              );
            })}
            <path d="M-126 -22 L116 -22 L98 28 L-108 28 Z" fill="#1e293b" stroke="#0f172a" strokeWidth="2" />
            <path d="M-114 4 L106 4 L98 28 L-108 28 Z" fill="#b91c1c" />
            <line x1="-112" y1="4" x2="104" y2="4" stroke="#ffffff" strokeWidth="2.5" strokeDasharray="6 4" />
          </g>

          <rect
            x="-160"
            y="175"
            width="960"
            height="100"
            fill={waterType === 'sea' ? '#0369a1' : '#0ea5e9'}
            opacity="0.34"
          />

          <rect x="16" y="14" width="286" height="62" rx="12" fill="#ffffff" stroke="#cbd5e1" />
          <text x="30" y="37" fill="#0f172a" fontSize="13" fontWeight="800">
            {waterType === 'sea' ? 'Nước biển mặn (1030 kg/m³)' : 'Nước ngọt sông (1000 kg/m³)'}
          </text>
          <text x="30" y="59" fill={res.sinks ? '#dc2626' : '#0369a1'} fontSize="11.5" fontWeight="700">
            Tải: {res.totalMassTons} tấn • Thể tích chiếm nước: {res.displacedVolumeM3} m³
          </text>
        </svg>
      </div>

      {res.sinks && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-bold text-rose-900">
          <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600" />
          Quá tải vượt vạch mớn nước an toàn ({res.displacedVolumeM3} m³ &gt; 1020 m³) — Tàu bị chìm!
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setContainers((c) => Math.min(9, c + 1))}
          className="rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-blue-700 cursor-pointer"
        >
          + Chất 1 container (+80 tấn)
        </button>
        <button
          type="button"
          onClick={() => setContainers((c) => Math.max(0, c - 1))}
          className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
        >
          − Bốc bớt 1 container
        </button>
        <button
          type="button"
          onClick={() => setWaterType((w) => (w === 'sea' ? 'fresh' : 'sea'))}
          className="rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-700 cursor-pointer"
        >
          Đổi sang: {waterType === 'sea' ? 'Nước ngọt sông (1000)' : 'Nước biển mặn (1030)'}
        </button>
      </div>
    </div>
  );
}

/* =========================================================================
 * 7. [Lớp 9 • Ohm] ĐÈN NGỦ DIMMER & CẦU CHÌ QUÁ TẢI
 * ========================================================================= */
function DimmerFuseSim({ guidedStep, onChallengeComplete }: SimControlProps) {
  const [rheostatOhm, setRheostatOhm] = useState(10);
  const [fuseBlown, setFuseBlown] = useState(false);
  const [hadBlownInChallenge, setHadBlownInChallenge] = useState(false);

  useEffect(() => {
    if (guidedStep === 1) {
      setRheostatOhm(10);
      setFuseBlown(false);
    } else if (guidedStep === 2) {
      setRheostatOhm(0);
      setFuseBlown(true);
    } else if (guidedStep === 3) {
      setRheostatOhm(10);
      setFuseBlown(false);
      setHadBlownInChallenge(false);
    }
  }, [guidedStep]);

  const circuit = computeDimmerCircuit(rheostatOhm, fuseBlown);
  const effectiveBlown = fuseBlown || circuit.shouldBlowFuse;
  const displayI = effectiveBlown ? 0 : circuit.currentA;
  const glowOpacity = effectiveBlown ? 0 : Math.min(1, circuit.bulbBrightness * 1.15);

  return (
    <div className="space-y-3.5">
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-[#FAF6EE] shadow-xs">
        <svg viewBox="0 0 640 270" className="h-[260px] w-full">
          <rect x="-160" y="0" width="960" height="270" fill="#f5ede0" />
          <rect x="96" y="74" width="448" height="148" rx="18" fill="none" stroke="#334155" strokeWidth="4" />
          {!effectiveBlown && (
            <rect
              x="96"
              y="74"
              width="448"
              height="148"
              rx="18"
              fill="none"
              stroke="#fbbf24"
              strokeWidth="2.5"
              strokeDasharray="6 22"
              className="lab-wire-flow"
            />
          )}

          <rect x="52" y="114" width="88" height="68" rx="10" fill="#ffffff" stroke="#2563eb" strokeWidth="2.5" />
          <text x="96" y="144" textAnchor="middle" fill="#1e3a8a" fontSize="14" fontWeight="800">
            12 V DC
          </text>
          <text x="96" y="164" textAnchor="middle" fill="#64748b" fontSize="10.5" fontWeight="600">
            Nguồn điện
          </text>

          <g transform="translate(260, 74)">
            <rect x="-46" y="-14" width="92" height="28" rx="10" fill="#ffffff" stroke={effectiveBlown ? '#dc2626' : '#64748b'} strokeWidth="2.5" />
            <rect x="-46" y="-14" width="16" height="28" rx="4" fill="#94a3b8" />
            <rect x="30" y="-14" width="16" height="28" rx="4" fill="#94a3b8" />
            {effectiveBlown ? (
              <>
                <line x1="-30" y1="0" x2="-8" y2="-6" stroke="#dc2626" strokeWidth="2.5" />
                <line x1="8" y1="6" x2="30" y2="0" stroke="#dc2626" strokeWidth="2.5" />
                <text x="0" y="-22" textAnchor="middle" fill="#dc2626" fontSize="11.5" fontWeight="800">
                  CẦU CHÌ ĐÃ ĐỨT! (I = 0 A)
                </text>
              </>
            ) : (
              <>
                <line x1="-30" y1="0" x2="30" y2="0" stroke={displayI > 1.8 ? '#ea580c' : '#475569'} strokeWidth="2.5" />
                <text x="0" y="-22" textAnchor="middle" fill="#334155" fontSize="11" fontWeight="700">
                  Cầu chì (Imax = 2.2 A)
                </text>
              </>
            )}
          </g>

          <g transform="translate(445, 74)">
            <circle cx="0" cy="0" r="32" fill="#ffffff" stroke="#334155" strokeWidth="2.5" />
            <text x="0" y="-10" textAnchor="middle" fill="#2563eb" fontSize="11" fontWeight="800">
              A
            </text>
            <text x="0" y="14" textAnchor="middle" fill="#0f172a" fontSize="12" fontWeight="800">
              {displayI.toFixed(2)} A
            </text>
          </g>

          <g transform="translate(544, 148)">
            {glowOpacity > 0 && (
              <circle cx="0" cy="0" r={44 + glowOpacity * 24} fill="#fde047" opacity={glowOpacity * 0.55} />
            )}
            <circle cx="0" cy="0" r="30" fill={glowOpacity > 0 ? '#fef08a' : '#e2e8f0'} stroke="#64748b" strokeWidth="2.5" />
            <path d="M-10 10 L-6 -6 L0 4 L6 -6 L10 10" fill="none" stroke={glowOpacity > 0 ? '#ea580c' : '#64748b'} strokeWidth="2.5" />
            <text x="0" y="48" textAnchor="middle" fill="#0f172a" fontSize="11" fontWeight="700">
              Đèn (4 Ω)
            </text>
          </g>

          <g transform="translate(320, 222)">
            <rect x="-74" y="-18" width="148" height="36" rx="10" fill="#ffffff" stroke="#ea580c" strokeWidth="2.5" />
            <text x="0" y="4" textAnchor="middle" fill="#9a3412" fontSize="12" fontWeight="800">
              Dimmer Rb = {rheostatOhm} Ω
            </text>
          </g>
        </svg>
      </div>

      {effectiveBlown && (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-bold text-rose-900">
          <span className="flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 shrink-0 text-rose-600" />
            Quá dòng (&gt; 2.2 A)! Dây cầu chì đã nóng chảy đứt ngắt mạch bảo vệ bóng đèn.
          </span>
          <button
            type="button"
            onClick={() => {
              setRheostatOhm(8);
              setFuseBlown(false);
              if (guidedStep === 3 && hadBlownInChallenge) {
                onChallengeComplete();
              }
            }}
            className="shrink-0 rounded-lg bg-rose-600 px-3 py-1 text-xs font-bold text-white hover:bg-rose-700 cursor-pointer"
          >
            Thay cầu chì mới
          </button>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <label className="flex flex-1 items-center gap-3 text-xs font-semibold text-slate-700">
          <span>Vặn núm Dimmer (Rb = {rheostatOhm} Ω):</span>
          <input
            type="range"
            min={0}
            max={20}
            step={1}
            value={rheostatOhm}
            onChange={(e) => {
              const v = Number(e.target.value);
              setRheostatOhm(v);
              if (computeDimmerCircuit(v, false).shouldBlowFuse) {
                setFuseBlown(true);
                if (guidedStep === 3) setHadBlownInChallenge(true);
              }
            }}
            className="flex-1 accent-orange-600 cursor-pointer"
          />
        </label>
        <button
          type="button"
          onClick={() => {
            setRheostatOhm(10);
            setFuseBlown(false);
            if (guidedStep === 3 && hadBlownInChallenge) {
              onChallengeComplete();
            }
          }}
          className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 cursor-pointer"
        >
          Thay cầu chì / Reset
        </button>
      </div>
    </div>
  );
}

/* =========================================================================
 * 8. [Lớp 9 • Ohm] MẠNG ĐIỆN GIA ĐÌNH (Đồ họa Đèn sáng / Quạt quay / Ấm sôi / Cần gạt CB)
 *    + HẾT HOÀN TOÀN MÂU THUẪN TRẠNG THÁI BẬT/TẮT KHI CB NGẮT!
 * ========================================================================= */
function HomeParallelBreakerSim({ guidedStep, onChallengeComplete }: SimControlProps) {
  const [wiring, setWiring] = useState<'parallel' | 'series'>('parallel');
  const [switches, setSwitches] = useState({ led: true, fan: true, kettle: false });
  const [cbTripped, setCbTripped] = useState(false);
  const [resetHint, setResetHint] = useState<string | null>(null);

  // Tự động chạy hoạt cảnh Bước 1 -> Bước 2 -> Bước 3
  useEffect(() => {
    if (guidedStep === 1) {
      setWiring('parallel');
      setSwitches({ led: true, fan: true, kettle: false });
      setCbTripped(false);
      setResetHint(null);
    } else if (guidedStep === 2) {
      setWiring('parallel');
      setSwitches({ led: true, fan: true, kettle: true });
      setCbTripped(true);
      setResetHint(null);
    } else if (guidedStep === 3) {
      setWiring('parallel');
      setSwitches({ led: true, fan: true, kettle: true });
      setCbTripped(true);
      setResetHint(null);
    }
  }, [guidedStep]);

  const rawCalc = computeHouseholdBreaker(switches, wiring, 8.5);
  const isTrippedNow = wiring === 'parallel' && (cbTripped || rawCalc.tripped);
  const powerLive = !isTrippedNow && !rawCalc.allOffDueToSeries;
  const displayedCurrentA = isTrippedNow ? 0 : rawCalc.totalCurrentA;
  const displayedPowerW = isTrippedNow ? 0 : rawCalc.totalPowerW;

  const ledRunning = switches.led && powerLive;
  const fanRunning = switches.fan && powerLive;
  const kettleRunning = switches.kettle && powerLive;

  const toggleSwitch = (key: 'led' | 'fan' | 'kettle') => {
    setResetHint(null);
    setSwitches((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      if (wiring === 'parallel') {
        const calc = computeHouseholdBreaker(next, 'parallel', 8.5);
        if (calc.tripped) setCbTripped(true);
      }
      return next;
    });
  };

  const handleResetBreaker = () => {
    const calc = computeHouseholdBreaker(switches, wiring, 8.5);
    if (calc.tripped) {
      setCbTripped(true);
      setResetHint(
        `Không thể gạt lên vì tổng dòng vẫn quá tải (${calc.totalCurrentA.toFixed(2)} A > 8.5 A). Hãy tắt bớt Ấm siêu tốc (1800W) trước rồi bấm Gạt lại Aptomat!`
      );
      return;
    }
    setCbTripped(false);
    setResetHint(null);
    if (guidedStep === 3 && calc.totalPowerW > 0 && calc.totalCurrentA < 8.5) {
      onChallengeComplete();
    }
  };

  return (
    <div className="space-y-3.5">
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => {
            setWiring('parallel');
            setResetHint(null);
          }}
          className={`rounded-lg border px-3 py-1.5 text-xs font-bold cursor-pointer ${
            wiring === 'parallel'
              ? 'border-blue-600 bg-blue-600 text-white'
              : 'border-slate-200 bg-white text-slate-700'
          }`}
        >
          Mắc Song song (Thực tế trong nhà)
        </button>
        <button
          type="button"
          onClick={() => {
            setWiring('series');
            setCbTripped(false);
            setResetHint(null);
          }}
          className={`rounded-lg border px-3 py-1.5 text-xs font-bold cursor-pointer ${
            wiring === 'series'
              ? 'border-orange-600 bg-orange-600 text-white'
              : 'border-slate-200 bg-white text-slate-700'
          }`}
        >
          Mắc Nối tiếp (Thử nghiệm sai)
        </button>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-[#F8FAFC] shadow-xs">
        <svg viewBox="0 0 640 295" className="h-[285px] w-full">
          {/* Bright Sunlit Living Room Background (full-bleed) */}
          <rect x="-160" y="0" width="960" height="236" fill="#f8fafc" />
          <rect x="-160" y="236" width="960" height="59" fill="#e2e8f0" />
          <line x1="-160" y1="236" x2="800" y2="236" stroke="#cbd5e1" strokeWidth="2" />

          {/* Main Live (Red) & Neutral (Blue) Wires */}
          <line x1="128" y1="68" x2="560" y2="68" stroke={powerLive ? '#dc2626' : '#94a3b8'} strokeWidth="4" />
          <line x1="128" y1="226" x2="560" y2="226" stroke={powerLive ? '#2563eb' : '#94a3b8'} strokeWidth="4" />

          {/* Animated Electron Flow Dots on Live Wires */}
          {powerLive && displayedCurrentA > 0 && (
            <>
              <line x1="128" y1="68" x2="560" y2="68" stroke="#fef08a" strokeWidth="2.5" strokeDasharray="5 23" className="lab-wire-flow" />
              <line x1="560" y1="226" x2="128" y2="226" stroke="#bae6fd" strokeWidth="2.5" strokeDasharray="5 23" className="lab-wire-flow" />
            </>
          )}

          {/* ====== WALL APTOMAT (CB) BREAKER BOX WITH MECHANICAL LEVER + SPARK ====== */}
          <g transform="translate(18, 86)">
            <rect x="0" y="0" width="112" height="122" rx="14" fill="#ffffff" stroke={isTrippedNow ? '#dc2626' : '#334155'} strokeWidth="2.8" />
            <text x="56" y="22" textAnchor="middle" fill="#0f172a" fontSize="11.5" fontWeight="800">
              APTOMAT (CB)
            </text>
            <text x="56" y="37" textAnchor="middle" fill="#64748b" fontSize="10" fontWeight="600">
              220 V • Max 8.5 A
            </text>
            {/* Breaker Track & Red/Green Lever */}
            <rect x="34" y="46" width="44" height="44" rx="8" fill="#f1f5f9" stroke="#cbd5e1" strokeWidth="1.5" />
            <rect
              x="40"
              y={isTrippedNow ? '72' : '50'}
              width="32"
              height="14"
              rx="4"
              fill={isTrippedNow ? '#dc2626' : '#16a34a'}
            />
            <text x="56" y="109" textAnchor="middle" fill={isTrippedNow ? '#dc2626' : '#15803d'} fontSize="10.5" fontWeight="800">
              {isTrippedNow ? 'ĐÃ SẬP NGẮT!' : 'ĐANG BẬT (ON)'}
            </text>
            {/* Overload Lightning Bolt Spark */}
            {isTrippedNow && (
              <polygon
                points="102,4 90,26 100,26 94,46 116,20 104,20"
                fill="#facc15"
                stroke="#ea580c"
                strokeWidth="1.5"
              />
            )}
          </g>

          {/* ====== 1. REAL ILLUSTRATED ROUND LED LIGHT BULB ====== */}
          <g transform="translate(222, 148)">
            <line x1="0" y1="-80" x2="0" y2="-48" stroke={ledRunning ? '#dc2626' : '#94a3b8'} strokeWidth="2.5" />
            <line x1="0" y1="44" x2="0" y2="78" stroke={ledRunning ? '#2563eb' : '#94a3b8'} strokeWidth="2.5" />
            {/* Warm Golden Glow Rays when ON */}
            {ledRunning && (
              <g>
                <circle cx="0" cy="-6" r="46" fill="#fef08a" opacity="0.58" />
                <g stroke="#f59e0b" strokeWidth="2.5" strokeLinecap="round">
                  <line x1="-42" y1="-6" x2="-52" y2="-6" />
                  <line x1="42" y1="-6" x2="52" y2="-6" />
                  <line x1="-30" y1="-34" x2="-38" y2="-42" />
                  <line x1="30" y1="-34" x2="38" y2="-42" />
                  <line x1="-30" y1="22" x2="-38" y2="30" />
                  <line x1="30" y1="22" x2="38" y2="30" />
                </g>
              </g>
            )}
            {/* Screw Base */}
            <rect x="-13" y="-48" width="26" height="14" rx="3" fill="#94a3b8" stroke="#475569" strokeWidth="1.5" />
            {/* Glass Bulb Globe */}
            <circle cx="0" cy="-6" r="28" fill={ledRunning ? '#fef08a' : '#ffffff'} stroke={ledRunning ? '#eab308' : '#94a3b8'} strokeWidth="2.5" />
            {/* Filament */}
            <path d="M-9 -18 L-5 -2 L0 -12 L5 -2 L9 -18" fill="none" stroke={ledRunning ? '#ea580c' : '#94a3b8'} strokeWidth="2.2" />
            <text x="0" y="38" textAnchor="middle" fill="#0f172a" fontSize="12" fontWeight="800">
              Đèn LED (15 W)
            </text>
            <text x="0" y="54" textAnchor="middle" fill={ledRunning ? '#15803d' : '#64748b'} fontSize="10.5" fontWeight="700">
              {ledRunning ? 'Đang sáng' : isTrippedNow ? 'Mất điện' : 'Đang tắt'}
            </text>
          </g>

          {/* ====== 2. REAL ILLUSTRATED DESK ELECTRIC FAN WITH SPINNING BLADES ====== */}
          <g transform="translate(376, 148)">
            <line x1="0" y1="-80" x2="0" y2="-54" stroke={fanRunning ? '#dc2626' : '#94a3b8'} strokeWidth="2.5" />
            <line x1="0" y1="46" x2="0" y2="78" stroke={fanRunning ? '#2563eb' : '#94a3b8'} strokeWidth="2.5" />
            {/* Fan Pedestal Stand */}
            <rect x="-6" y="18" width="12" height="22" fill="#64748b" />
            <ellipse cx="0" cy="40" rx="26" ry="6" fill="#334155" />
            {/* Protective Circular Cage */}
            <circle cx="0" cy="-14" r="34" fill="#ffffff" stroke="#64748b" strokeWidth="2.5" />
            <circle cx="0" cy="-14" r="24" fill="none" stroke="#cbd5e1" strokeWidth="1.2" />
            {/* 3 Rotating Fan Blades */}
            <g transform="translate(0, -14)">
              <g className={fanRunning ? 'lab-fan-spin' : ''}>
                <ellipse cx="0" cy="-15" rx="7" ry="14" fill={fanRunning ? '#0284c7' : '#94a3b8'} />
                <ellipse cx="13" cy="8" rx="7" ry="14" fill={fanRunning ? '#0284c7' : '#94a3b8'} transform="rotate(120 13 8)" />
                <ellipse cx="-13" cy="8" rx="7" ry="14" fill={fanRunning ? '#0284c7' : '#94a3b8'} transform="rotate(240 -13 8)" />
                <circle cx="0" cy="0" r="6" fill="#1e293b" />
              </g>
            </g>
            <text x="0" y="58" textAnchor="middle" fill="#0f172a" fontSize="12" fontWeight="800">
              Quạt điện (60 W)
            </text>
            <text x="0" y="72" textAnchor="middle" fill={fanRunning ? '#15803d' : '#64748b'} fontSize="10.5" fontWeight="700">
              {fanRunning ? 'Đang quay' : isTrippedNow ? 'Mất điện' : 'Đang tắt'}
            </text>
          </g>

          {/* ====== 3. REAL ILLUSTRATED ELECTRIC KETTLE WITH RISING STEAM ====== */}
          <g transform="translate(534, 148)">
            <line x1="0" y1="-80" x2="0" y2="-48" stroke={kettleRunning ? '#dc2626' : '#94a3b8'} strokeWidth="2.5" />
            <line x1="0" y1="42" x2="0" y2="78" stroke={kettleRunning ? '#2563eb' : '#94a3b8'} strokeWidth="2.5" />
            {/* Animated Steam Wisps when Heating */}
            {kettleRunning && (
              <g stroke="#94a3b8" strokeWidth="2.4" fill="none" strokeLinecap="round" className="lab-steam-rise">
                <path d="M-12 -46 Q-18 -58 -10 -68" />
                <path d="M2 -48 Q-4 -60 4 -72" />
                <path d="M16 -45 Q10 -56 18 -66" />
              </g>
            )}
            {/* Handle */}
            <path d="M26 -24 Q46 -22 44 6 Q42 22 28 24" fill="none" stroke="#1e293b" strokeWidth="7" strokeLinecap="round" />
            {/* Spout */}
            <polygon points="-24,-28 -38,-32 -28,-10" fill="#cbd5e1" stroke="#475569" strokeWidth="1.5" />
            {/* Stainless Steel Kettle Body */}
            <path d="M-24 -36 L24 -36 L30 30 L-30 30 Z" fill="#e2e8f0" stroke="#475569" strokeWidth="2.2" />
            {/* Water Level Window */}
            <rect x="-12" y="-22" width="24" height="42" rx="4" fill="#ffffff" stroke="#94a3b8" strokeWidth="1.2" />
            <rect x="-10" y="-4" width="20" height="22" rx="2" fill={kettleRunning ? '#fb923c' : '#7dd3fc'} />
            {/* Power Base */}
            <rect x="-32" y="30" width="64" height="8" rx="3" fill="#334155" />
            <text x="0" y="54" textAnchor="middle" fill="#0f172a" fontSize="12" fontWeight="800">
              Ấm siêu tốc (1800 W)
            </text>
            <text x="0" y="69" textAnchor="middle" fill={kettleRunning ? '#ea580c' : '#64748b'} fontSize="10.5" fontWeight="700">
              {kettleRunning ? 'Đang đun sôi' : isTrippedNow ? 'Mất điện' : 'Đang tắt'}
            </text>
          </g>

          {/* Clean Top Meter Pill */}
          <rect x="148" y="10" width="440" height="40" rx="10" fill="#ffffff" stroke={isTrippedNow ? (rawCalc.tripped ? '#fecaca' : '#bbf7d0') : '#cbd5e1'} />
          <text x="368" y="35" textAnchor="middle" fill={isTrippedNow ? (rawCalc.tripped ? '#dc2626' : '#15803d') : '#0f172a'} fontSize="12.5" fontWeight="800">
            {isTrippedNow
              ? rawCalc.tripped
                ? `CB ĐÃ NGẮT ĐIỆN! (Dòng tải yêu cầu ${rawCalc.totalCurrentA.toFixed(2)} A > 8.5 A)`
                : `Dòng tải đã an toàn (${rawCalc.totalCurrentA.toFixed(2)} A < 8.5 A) — Bấm Gạt lại CB!`
              : `Đang cấp điện: ${displayedPowerW} W  •  Tổng dòng I = ${displayedCurrentA.toFixed(2)} A / 8.5 A`}
          </text>
        </svg>
      </div>

      {/* Clear CB Tripped Alert + Explicit Reset CB Action */}
      {isTrippedNow && (
        <div
          className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-semibold ${
            rawCalc.tripped
              ? 'border-rose-200 bg-rose-50 text-rose-900'
              : 'border-emerald-200 bg-emerald-50 text-emerald-900'
          }`}
        >
          <div className="flex items-start gap-2">
            <Zap className={`mt-0.5 h-4 w-4 shrink-0 ${rawCalc.tripped ? 'text-rose-600' : 'text-emerald-600'}`} />
            <span>
              {resetHint ??
                (rawCalc.tripped
                  ? `Quá tải (${rawCalc.totalCurrentA.toFixed(2)} A > 8.5 A)! Aptomat đã sập ngắt toàn phòng. Hãy tắt bớt Ấm siêu tốc rồi bấm "Gạt lại Aptomat (Reset CB)".`
                  : `Đã giảm tải an toàn (${rawCalc.totalCurrentA.toFixed(2)} A < 8.5 A)! Hãy bấm "Gạt lại Aptomat (Reset CB)" để cấp điện trở lại cho cả phòng.`)}
            </span>
          </div>
          <button
            type="button"
            onClick={handleResetBreaker}
            className="shrink-0 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-bold text-white shadow-xs hover:bg-emerald-700 cursor-pointer"
          >
            Gạt lại Aptomat (Reset CB)
          </button>
        </div>
      )}

      {rawCalc.allOffDueToSeries && (
        <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs font-bold text-amber-900">
          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
          Vì đang mắc NỐI TIẾP nên chỉ cần tắt 1 công tắc là hở mạch — TẤT CẢ thiết bị đều tắt sạch!
        </div>
      )}

      {/* Unambiguous Switch Controls (never falsely show green "BẬT" when room has no power!) */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            { key: 'led', label: 'Công tắc Đèn LED (15W)' },
            { key: 'fan', label: 'Công tắc Quạt (60W)' },
            { key: 'kettle', label: 'Công tắc Ấm siêu tốc (1800W)' },
          ] as const
        ).map((item) => {
          const closed = switches[item.key];
          const running = closed && powerLive;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => toggleSwitch(item.key)}
              className={`flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold cursor-pointer ${
                running
                  ? 'border-emerald-600 bg-emerald-600 text-white'
                  : closed && isTrippedNow
                    ? 'border-amber-300 bg-amber-50 text-amber-900'
                    : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Power className="h-3.5 w-3.5" />
              {item.label}:{' '}
              {running ? 'ĐANG CHẠY' : closed && isTrippedNow ? 'Đang đóng (mất điện)' : 'ĐÃ TẮT'}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* =========================================================================
 * 9. [Lớp 9 • Khúc xạ] ĐÂM CÁ DƯỚI HỒ (Rõ mũi tên chiều truyền ánh sáng Cá -> Mắt + Mũi lao phóng thật)
 * ========================================================================= */
function SpearfishingRefractionSim({ guidedStep, onChallengeComplete }: SimControlProps) {
  const [aimMode, setAimMode] = useState<'virtual' | 'real'>('virtual');
  const [thrown, setThrown] = useState(false);

  useEffect(() => {
    if (guidedStep === 1) {
      setAimMode('virtual');
      setThrown(false);
    } else if (guidedStep === 2) {
      // Minh họa tự động: ngắm vào ảnh ảo và phóng lao bị trượt lên trên!
      setAimMode('virtual');
      setThrown(true);
    } else if (guidedStep === 3) {
      setAimMode('virtual');
      setThrown(false);
    }
  }, [guidedStep]);

  const refr = computeSpearfishingRefraction(34);
  const hitRealFish = thrown && aimMode === 'real';

  useEffect(() => {
    if (guidedStep === 3 && hitRealFish) {
      onChallengeComplete();
    }
  }, [guidedStep, hitRealFish, onChallengeComplete]);

  return (
    <div className="space-y-3.5">
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-[#E0F2FE] shadow-xs">
        <svg viewBox="0 0 640 290" className="h-[280px] w-full">
          <defs>
            {/* Arrowhead marker pointing along line direction (FROM FISH -> SURFACE -> EYE) */}
            <marker
              id="lightRayArrow"
              markerWidth="9"
              markerHeight="9"
              refX="6"
              refY="4.5"
              orient="auto"
            >
              <polygon points="0,1 8,4.5 0,8" fill="#dc2626" />
            </marker>
          </defs>

          <rect x="-160" y="0" width="960" height="122" fill="#e0f2fe" />
          <rect x="-160" y="122" width="960" height="168" fill="#7dd3fc" opacity="0.65" />
          <line x1="-160" y1="122" x2="800" y2="122" stroke="#0284c7" strokeWidth="2.5" />

          {/* Dashed Normal Line at Entry Point */}
          <line x1="310" y1="46" x2="310" y2="256" stroke="#475569" strokeWidth="1.5" strokeDasharray="5 5" />
          <text x="316" y="60" fill="#475569" fontSize="10.5" fontWeight="700">
            Pháp tuyến N
          </text>

          {/* Observer Eye on Upper Left */}
          <g transform="translate(135, 58)">
            <path d="M-22 0 Q0 -15 22 0 Q0 15 -22 0 Z" fill="#ffffff" stroke="#0f172a" strokeWidth="2.2" />
            <circle cx="5" cy="0" r="6.5" fill="#2563eb" />
            <circle cx="5" cy="0" r="2.8" fill="#0f172a" />
            <text x="0" y="-21" textAnchor="middle" fill="#0f172a" fontSize="11.5" fontWeight="800">
              Mắt người ngắm
            </text>
          </g>

          {/* Refracted Light Ray WITH EXPLICIT DIRECTION ARROWS: CON CÁ THẬT -> MẶT NƯỚC -> MẮT NGƯỜI */}
          <line
            x1="430"
            y1="234"
            x2="368"
            y2="176"
            stroke="#dc2626"
            strokeWidth="2.8"
            markerEnd="url(#lightRayArrow)"
          />
          <line x1="368" y1="176" x2="310" y2="122" stroke="#dc2626" strokeWidth="2.8" />
          <line
            x1="310"
            y1="122"
            x2="232"
            y2="92"
            stroke="#dc2626"
            strokeWidth="2.8"
            markerEnd="url(#lightRayArrow)"
          />
          <line x1="232" y1="92" x2="158" y2="64" stroke="#dc2626" strokeWidth="2.8" />

          {/* Label explaining light direction clearly (clear of spear line) */}
          <rect x="64" y="140" width="144" height="22" rx="6" fill="#ffffff" fillOpacity="0.94" stroke="#fecaca" />
          <text x="136" y="155" textAnchor="middle" fill="#b91c1c" fontSize="10.5" fontWeight="800">
            Chiều ánh sáng: Cá → Mắt
          </text>

          {/* Dashed Straight Extension from Eye -> SHALLOW VIRTUAL IMAGE */}
          <line x1="310" y1="122" x2="430" y2="168" stroke="#dc2626" strokeWidth="2" strokeDasharray="6 5" opacity="0.72" />

          {/* VIRTUAL (APPARENT) SHALLOW FISH */}
          <g transform="translate(430, 168)" opacity="0.58">
            <ellipse cx="0" cy="0" rx="28" ry="13" fill="#fb923c" stroke="#ea580c" strokeWidth="2" strokeDasharray="4 3" />
            <polygon points="26,0 40,-10 40,10" fill="#fb923c" />
            <text x="52" y="-6" fill="#9a3412" fontSize="11.5" fontWeight="800">
              Ảnh ảo (trông nông hơn)
            </text>
          </g>

          {/* REAL FISH DEEPER IN WATER */}
          <g transform="translate(430, 234)">
            <ellipse cx="0" cy="0" rx="30" ry="14" fill="#ea580c" stroke="#9a3412" strokeWidth="2.2" />
            <polygon points="28,0 44,-11 44,11" fill="#ea580c" stroke="#9a3412" strokeWidth="1.8" />
            <circle cx="-14" cy="-3" r="3" fill="#ffffff" />
            <circle cx="-15" cy="-3" r="1.5" fill="#0f172a" />
            <text x="52" y="4" fill="#0f172a" fontSize="12" fontWeight="800">
              Con cá THẬT (sâu hơn)
            </text>
          </g>

          {/* Spear Ready vs Launched Trajectory with Metal Tip */}
          {thrown ? (
            <g>
              <line
                x1="152"
                y1="74"
                x2={aimMode === 'virtual' ? '456' : '426'}
                y2={aimMode === 'virtual' ? '178' : '232'}
                stroke={hitRealFish ? '#15803d' : '#78350f'}
                strokeWidth="5"
                strokeLinecap="round"
              />
              {/* Steel Spearhead */}
              <circle
                cx={aimMode === 'virtual' ? 456 : 426}
                cy={aimMode === 'virtual' ? 178 : 232}
                r={hitRealFish ? 14 : 9}
                fill="none"
                stroke={hitRealFish ? '#16a34a' : '#dc2626'}
                strokeWidth="3"
              />
              <circle
                cx={aimMode === 'virtual' ? 456 : 426}
                cy={aimMode === 'virtual' ? 178 : 232}
                r="5.5"
                fill={hitRealFish ? '#16a34a' : '#dc2626'}
              />
            </g>
          ) : (
            /* Aim Preview Dashed Guide */
            <line
              x1="152"
              y1="74"
              x2={aimMode === 'virtual' ? '430' : '430'}
              y2={aimMode === 'virtual' ? '168' : '234'}
              stroke={aimMode === 'virtual' ? '#ea580c' : '#16a34a'}
              strokeWidth="2.4"
              strokeDasharray="8 6"
              opacity="0.75"
            />
          )}

          <rect x="385" y="14" width="238" height="58" rx="12" fill="#ffffff" stroke="#cbd5e1" />
          <text x="399" y="37" fill="#0f172a" fontSize="12.5" fontWeight="800">
            Khúc xạ Nước (1.33) → KK (1.0)
          </text>
          <text x="399" y="57" fill="#2563eb" fontSize="11.5" fontWeight="700">
            i = {refr.incidentAngleDeg}° → r = {refr.refractedAngleDeg?.toFixed(1)}° (r &gt; i)
          </text>
        </svg>
      </div>

      {thrown && (
        <div
          className={`flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-bold ${
            hitRealFish
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border-rose-200 bg-rose-50 text-rose-900'
          }`}
        >
          {hitRealFish ? (
            <>
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
              TRÚNG ĐÍCH! Ngắm sâu hơn ảnh ảo bù đúng góc khúc xạ ánh sáng nên mũi lao đâm trúng con cá thật.
            </>
          ) : (
            <>
              <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600" />
              LAO BAY HỤT LÊN TRÊN! Ảnh nhìn thấy chỉ là ảnh ảo nằm nông hơn — hãy chọn "2. Ngắm sâu hơn vị trí nhìn thấy" rồi thả lao lại.
            </>
          )}
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => {
            setAimMode('virtual');
            setThrown(false);
          }}
          className={`rounded-xl border px-3 py-2 text-xs font-bold cursor-pointer ${
            aimMode === 'virtual'
              ? 'border-orange-600 bg-orange-600 text-white'
              : 'border-slate-200 bg-white text-slate-700'
          }`}
        >
          1. Ngắm thẳng vào ảnh ảo nhìn thấy
        </button>
        <button
          type="button"
          onClick={() => {
            setAimMode('real');
            setThrown(false);
          }}
          className={`rounded-xl border px-3 py-2 text-xs font-bold cursor-pointer ${
            aimMode === 'real'
              ? 'border-blue-600 bg-blue-600 text-white'
              : 'border-slate-200 bg-white text-slate-700'
          }`}
        >
          2. Ngắm sâu hơn vị trí nhìn thấy
        </button>
        <button
          type="button"
          onClick={() => setThrown(true)}
          className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 cursor-pointer"
        >
          Thả lao kiểm chứng
        </button>
      </div>
    </div>
  );
}

/* =========================================================================
 * 10. [Lớp 9 • Thấu kính] KÍNH LÚP SOI LÁ & MẮT CẬN THỊ ĐEO KÍNH
 * ========================================================================= */
function MagnifyingMyopiaSim({ guidedStep, onChallengeComplete }: SimControlProps) {
  const [subTab, setSubTab] = useState<'magnifier' | 'myopia'>('magnifier');
  const [distanceCm, setDistanceCm] = useState(6);
  const [wearingGlasses, setWearingGlasses] = useState(false);

  useEffect(() => {
    if (guidedStep === 1) {
      setSubTab('magnifier');
      setDistanceCm(5);
    } else if (guidedStep === 2) {
      setSubTab('myopia');
      setWearingGlasses(false);
    } else if (guidedStep === 3) {
      setSubTab('myopia');
      setWearingGlasses(false);
    }
  }, [guidedStep]);

  useEffect(() => {
    if (guidedStep === 3 && subTab === 'myopia' && wearingGlasses) {
      onChallengeComplete();
    }
  }, [guidedStep, subTab, wearingGlasses, onChallengeComplete]);

  const lens = computeMagnifyingLens(distanceCm, 10);
  const scaleFactor =
    distanceCm < 10 ? Math.min(2.6, Math.abs(lens.magnification ?? 1.8)) : 1;
  const isFocalSunBurn = distanceCm === 10;

  return (
    <div className="space-y-3.5">
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setSubTab('magnifier')}
          className={`rounded-lg border px-3 py-1.5 text-xs font-bold cursor-pointer ${
            subTab === 'magnifier'
              ? 'border-emerald-600 bg-emerald-600 text-white'
              : 'border-slate-200 bg-white text-slate-700'
          }`}
        >
          1. Kính lúp soi lá cây (f = 10 cm)
        </button>
        <button
          type="button"
          onClick={() => setSubTab('myopia')}
          className={`rounded-lg border px-3 py-1.5 text-xs font-bold cursor-pointer ${
            subTab === 'myopia'
              ? 'border-blue-600 bg-blue-600 text-white'
              : 'border-slate-200 bg-white text-slate-700'
          }`}
        >
          2. Mắt cận thị &amp; Kính phân kì
        </button>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-[#F8FAFC] shadow-xs">
        {subTab === 'magnifier' ? (
          <svg viewBox="0 0 640 265" className="h-[255px] w-full">
            <rect x="-160" y="0" width="960" height="265" fill="#f0fdf4" />
            <g transform={`translate(320, 140) scale(${scaleFactor})`} className="transition-transform duration-300">
              <path d="M-38 10 Q-6 -28 38 -6 Q8 28 -38 10 Z" fill="#16a34a" stroke="#15803d" strokeWidth="1.8" />
              <path d="M-38 10 Q0 0 38 -6" stroke="#bbf7d0" strokeWidth="1.6" fill="none" />
            </g>
            <circle cx="320" cy="136" r="78" fill="#e0f2fe" fillOpacity="0.24" stroke="#334155" strokeWidth="7" />
            <line x1="376" y1="192" x2="432" y2="246" stroke="#475569" strokeWidth="14" strokeLinecap="round" />
            {isFocalSunBurn && (
              <g>
                <circle cx="320" cy="136" r="18" fill="#f97316" opacity="0.55" />
                <circle cx="320" cy="136" r="7" fill="#fef08a" />
              </g>
            )}
            <rect x="16" y="14" width="275" height="60" rx="12" fill="#ffffff" stroke="#cbd5e1" />
            <text x="30" y="37" fill="#0f172a" fontSize="13" fontWeight="800">
              Khoảng cách d = {distanceCm} cm (Tiêu cự f = 10 cm)
            </text>
            <text x="30" y="58" fill={isFocalSunBurn ? '#dc2626' : '#15803d'} fontSize="11.5" fontWeight="700">
              {distanceCm < 10
                ? `d < f: Ảnh ảo phóng đại ×${scaleFactor.toFixed(1)} rõ gân lá!`
                : isFocalSunBurn
                  ? 'd = f: Chùm sáng hội tụ tại tiêu điểm rất nóng!'
                  : 'd > f: Không còn ảnh ảo phóng đại cùng chiều.'}
            </text>
          </svg>
        ) : (
          <svg viewBox="0 0 640 265" className="h-[255px] w-full">
            <rect x="-160" y="0" width="960" height="265" fill="#f8fafc" />
            <circle cx="435" cy="140" r="88" fill="#ffffff" stroke="#475569" strokeWidth="3.5" />
            <path d="M510 88 A84 84 0 0 1 510 192" fill="none" stroke="#ea580c" strokeWidth="5" />
            <text x="536" y="144" fill="#c2410c" fontSize="11.5" fontWeight="800">
              Võng mạc
            </text>
            <ellipse cx="364" cy="140" rx="13" ry="38" fill="#bae6fd" stroke="#0284c7" strokeWidth="2" />

            {wearingGlasses && (
              <path
                d="M274 96 Q290 140 274 184 L298 184 Q282 140 298 96 Z"
                fill="#c7d2fe"
                stroke="#4f46e5"
                strokeWidth="2.2"
              />
            )}

            <line x1="70" y1="112" x2={wearingGlasses ? 286 : 364} y2="112" stroke="#dc2626" strokeWidth="2.5" />
            <line x1="70" y1="168" x2={wearingGlasses ? 286 : 364} y2="168" stroke="#dc2626" strokeWidth="2.5" />

            {wearingGlasses ? (
              <>
                <line x1="286" y1="112" x2="364" y2="104" stroke="#dc2626" strokeWidth="2.5" />
                <line x1="286" y1="168" x2="364" y2="176" stroke="#dc2626" strokeWidth="2.5" />
                <line x1="364" y1="104" x2="518" y2="140" stroke="#dc2626" strokeWidth="2.5" />
                <line x1="364" y1="176" x2="518" y2="140" stroke="#dc2626" strokeWidth="2.5" />
                <circle cx="518" cy="140" r="6" fill="#16a34a" />
              </>
            ) : (
              <>
                <line x1="364" y1="112" x2="468" y2="140" stroke="#dc2626" strokeWidth="2.5" />
                <line x1="364" y1="168" x2="468" y2="140" stroke="#dc2626" strokeWidth="2.5" />
                <circle cx="468" cy="140" r="6" fill="#dc2626" />
              </>
            )}

            <rect x="16" y="14" width="305" height="58" rx="12" fill="#ffffff" stroke="#cbd5e1" />
            <text x="30" y="37" fill={wearingGlasses ? '#15803d' : '#dc2626'} fontSize="13" fontWeight="800">
              {wearingGlasses
                ? 'Đã đeo kính phân kì — Ảnh nét trên võng mạc!'
                : 'Mắt cận thị — Hội tụ TRƯỚC võng mạc (nhìn mờ)'}
            </text>
            <text x="30" y="56" fill="#475569" fontSize="11.5">
              Kính phân kì giúp kéo điểm hội tụ lùi đúng về võng mạc.
            </text>
          </svg>
        )}
      </div>

      {subTab === 'magnifier' ? (
        <label className="flex items-center gap-3 text-xs font-semibold text-slate-700">
          <span>Kéo kính lúp (d = {distanceCm} cm):</span>
          <input
            type="range"
            min={4}
            max={14}
            step={1}
            value={distanceCm}
            onChange={(e) => setDistanceCm(Number(e.target.value))}
            className="flex-1 accent-emerald-600 cursor-pointer"
          />
        </label>
      ) : (
        <button
          type="button"
          onClick={() => setWearingGlasses((w) => !w)}
          className={`flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-white cursor-pointer ${
            wearingGlasses ? 'bg-slate-700 hover:bg-slate-800' : 'bg-blue-600 hover:bg-blue-700'
          }`}
        >
          <Eye className="h-3.5 w-3.5" />
          {wearingGlasses ? 'Tháo kính phân kì (Xem mắt cận)' : 'Đeo kính phân kì chữa cận thị'}
        </button>
      )}
    </div>
  );
}

export function renderPhysicsRealWorldSim(
  id: PhysicsRealWorldScenarioId,
  guidedStep: GuidedStep,
  onChallengeComplete: () => void
) {
  const props: SimControlProps = { guidedStep, onChallengeComplete };
  switch (id) {
    case 'market_hanging_scale':
      return <MarketHangingScaleSim {...props} />;
    case 'motorbike_shock_absorber':
      return <MotorbikeShockSim {...props} />;
    case 'submarine_periscope':
      return <SubmarinePeriscopeSim {...props} />;
    case 'car_blind_spot_mirror':
      return <CarBlindSpotSim {...props} />;
    case 'submarine_ballast':
      return <SubmarineBallastSim {...props} />;
    case 'cargo_ship_river_sea':
      return <CargoShipSim {...props} />;
    case 'dimmer_fuse_overload':
      return <DimmerFuseSim {...props} />;
    case 'home_parallel_breaker':
      return <HomeParallelBreakerSim {...props} />;
    case 'spearfishing_refraction':
      return <SpearfishingRefractionSim {...props} />;
    case 'magnifying_glass_myopia':
      return <MagnifyingMyopiaSim {...props} />;
  }
}
