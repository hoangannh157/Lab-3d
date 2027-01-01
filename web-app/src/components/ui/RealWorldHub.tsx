import {
  AlertTriangle,
  ArrowLeft,
  Atom,
  BookOpen,
  CheckCircle2,
  Compass,
  Droplets,
  Flame,
  FlaskConical,
  Link2,
  Menu,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  REAL_WORLD_SCENARIOS,
  REAL_WORLD_SCENARIO_LIST,
  type RealWorldMatch,
  type RealWorldScenarioId,
} from '../../data/realWorldChemistry';
import type { GuidedStep } from '../../data/realWorldLessons';
import {
  PHYSICS_REAL_WORLD_LIST,
  PHYSICS_REAL_WORLD_SCENARIOS,
  type PhysicsRealWorldScenarioId,
  resolvePhysicsRealWorldMatch,
} from '../../data/realWorldPhysics';
import { type SgkFigureEntry, findSgkFigureForKey } from '../../data/sgkFigures';
import type { PhysicsLabId } from '../../engine/physicsEngine';
import type { DynamicRealWorldLesson } from '../../services/api';
import { GuidedLessonPlayer } from './GuidedLessonPlayer';
import { renderPhysicsRealWorldSim } from './RealWorldPhysicsSims';
import { SgkReferenceModal } from './SgkReferenceModal';

interface ChemSimProps {
  guidedStep: GuidedStep;
  onChallengeComplete: () => void;
}

interface RealWorldHubProps {
  sourceSubject: 'chemistry' | 'physics';
  match: RealWorldMatch;
  hasActiveLabMixture: boolean;
  activePhysicsLabId: PhysicsLabId;
  dynamicLessons?: DynamicRealWorldLesson[];
  onTrySuggestedPair: (chemicalIds: string[]) => void;
  onBackToLab: () => void;
}

/* =========================================================================
 * 1. BÓN VÔI KHỬ CHUA ĐẤT NÔNG NGHIỆP — Daylight Illustrated SVG (16:9)
 * ========================================================================= */
function SoilLimingSim({ guidedStep, onChallengeComplete }: ChemSimProps) {
  const [doses, setDoses] = useState(0);
  const pH = Math.min(10.6, Number((4.0 + doses * 0.7).toFixed(1)));
  const isAcidic = pH < 6.0;
  const isOptimal = pH >= 6.0 && pH <= 7.8;
  const isAlkaline = pH > 7.8;

  useEffect(() => {
    if (guidedStep === 1) setDoses(0);
    else if (guidedStep === 2) setDoses(4);
    else if (guidedStep === 3) setDoses(0);
  }, [guidedStep]);

  useEffect(() => {
    if (guidedStep === 3 && isOptimal) {
      onChallengeComplete();
    }
  }, [guidedStep, isOptimal, onChallengeComplete]);

  const topSoilColor = isAcidic ? '#8c5a2b' : isOptimal ? '#6b4423' : '#9c8f7e';
  const subSoilColor = isAcidic ? '#724621' : isOptimal ? '#523319' : '#807466';
  const stemColor = isAcidic ? '#a19d35' : isOptimal ? '#16a34a' : '#ca8a04';
  const leafLightColor = isAcidic ? '#b5b248' : isOptimal ? '#22c55e' : '#eab308';
  const droop = isAcidic ? 24 : isOptimal ? 0 : 16;

  return (
    <div className="space-y-3.5">
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-sky-50 shadow-xs">
        <svg viewBox="0 0 640 310" className="aspect-[640/310] w-full max-h-[290px]">
          <defs>
            <linearGradient id="daySky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#7dd3fc" />
              <stop offset="55%" stopColor="#e0f2fe" />
              <stop offset="100%" stopColor="#f8fafc" />
            </linearGradient>
            <radialGradient id="warmSun" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#fef08a" />
              <stop offset="65%" stopColor="#fde047" />
              <stop offset="100%" stopColor="#facc15" stopOpacity="0" />
            </radialGradient>
            <linearGradient id="farHill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#bbf7d0" />
              <stop offset="100%" stopColor="#86efac" />
            </linearGradient>
          </defs>

          {/* Daylight Sky (full-bleed) */}
          <rect x="-160" y="0" width="960" height="205" fill="url(#daySky)" />

          {/* Warm Sun & Glow */}
          <circle cx="565" cy="54" r="46" fill="url(#warmSun)" opacity="0.65" />
          <circle cx="565" cy="54" r="24" fill="#fde047" />

          {/* Soft Fluffy Clouds */}
          <g fill="#ffffff" opacity="0.92">
            <ellipse cx="320" cy="48" rx="44" ry="16" />
            <ellipse cx="348" cy="42" rx="28" ry="15" />
            <ellipse cx="294" cy="45" rx="26" ry="13" />
            <ellipse cx="465" cy="78" rx="34" ry="12" />
            <ellipse cx="486" cy="74" rx="22" ry="11" />
          </g>

          {/* Gentle Distant Green Rice Field Horizon */}
          <path d="M-160 198 Q180 176 360 190 T800 184 L800 210 L-160 210 Z" fill="url(#farHill)" opacity="0.7" />

          {/* 2-Layer Soil Cross-Section with Texture Pebbles (full-bleed) */}
          <rect x="-160" y="202" width="960" height="46" fill={topSoilColor} className="transition-colors duration-500" />
          <rect x="-160" y="248" width="960" height="62" fill={subSoilColor} className="transition-colors duration-500" />
          <path d="M-160 202 Q160 196 320 203 T800 200 L800 210 L-160 210 Z" fill="#451a03" opacity="0.16" />
          {/* Soil pebbles & sand texture */}
          <g fill="#fef3c7" opacity="0.28">
            {[45, 118, 210, 295, 375, 455, 535, 602, 85, 250, 415, 570].map((cx, i) => (
              <ellipse key={i} cx={cx} cy={222 + (i % 4) * 20} rx={4 + (i % 3)} ry={2.5 + (i % 2)} />
            ))}
          </g>

          {/* Falling White Lime Powder Ca(OH)2 Grains when doses > 0 */}
          {doses > 0 && (
            <g>
              {[135, 178, 225, 278, 322, 368, 418, 468, 505].map((cx, i) => (
                <g key={cx}>
                  <circle
                    cx={cx}
                    cy={199 + (i % 2) * 4}
                    r={Math.min(5.5, 2.2 + doses * 0.4)}
                    fill="#ffffff"
                    opacity="0.92"
                  />
                  <circle
                    cx={cx + 8}
                    cy={168 + (i % 3) * 10}
                    r={2.2}
                    fill="#ffffff"
                    opacity="0.7"
                  />
                </g>
              ))}
            </g>
          )}

          {/* 3 Realistic Multi-Blade Rice Clumps */}
          {[175, 320, 465].map((x) => (
            <g key={x} transform={`translate(${x}, 205)`}>
              {/* Fibrous Roots in Topsoil */}
              <g stroke="#e7e5e4" strokeWidth="1.8" opacity="0.62" fill="none">
                <path d="M0 0 Q-14 18 -24 36" />
                <path d="M0 0 Q-5 24 -8 44" />
                <path d="M0 0 Q6 22 10 42" />
                <path d="M0 0 Q18 16 26 34" />
              </g>

              {/* Soft Ground Shadow */}
              <ellipse cx="0" cy="2" rx="28" ry="5" fill="#1c1917" opacity="0.22" />

              {/* Curved Multi-Blade Leaves */}
              <path
                d={`M-4 0 Q-28 ${-42 + droop * 0.5} -56 ${-62 + droop}`}
                stroke={stemColor}
                strokeWidth="4.5"
                fill="none"
                strokeLinecap="round"
              />
              <path
                d={`M-2 0 Q-16 ${-58 + droop * 0.4} -32 ${-98 + droop}`}
                stroke={leafLightColor}
                strokeWidth="4.2"
                fill="none"
                strokeLinecap="round"
              />
              <path
                d={`M0 0 Q${droop * 0.35} ${-64 + droop * 0.35} ${droop * 0.7} ${-118 + droop}`}
                stroke={stemColor}
                strokeWidth="4.8"
                fill="none"
                strokeLinecap="round"
              />
              <path
                d={`M2 0 Q20 ${-58 + droop * 0.4} 38 ${-96 + droop}`}
                stroke={leafLightColor}
                strokeWidth="4.2"
                fill="none"
                strokeLinecap="round"
              />
              <path
                d={`M5 0 Q30 ${-40 + droop * 0.5} 58 ${-58 + droop}`}
                stroke={stemColor}
                strokeWidth="4.2"
                fill="none"
                strokeLinecap="round"
              />

              {/* Golden Drooping Rice Panicles when Soil pH is Optimal */}
              {isOptimal && (
                <g>
                  <path d="M0 -116 Q16 -134 32 -118" stroke="#eab308" strokeWidth="3.2" fill="none" strokeLinecap="round" />
                  {[12, 20, 27, 32].map((gx, gi) => (
                    <ellipse
                      key={gi}
                      cx={gx}
                      cy={-125 + gi * 3}
                      rx="4.2"
                      ry="7"
                      fill="#facc15"
                      stroke="#ca8a04"
                      strokeWidth="0.8"
                      transform={`rotate(${25 + gi * 12} ${gx} ${-125 + gi * 3})`}
                    />
                  ))}
                  <path d="M-24 -94 Q-38 -110 -50 -94" stroke="#eab308" strokeWidth="2.8" fill="none" strokeLinecap="round" />
                  {[-34, -42, -48].map((gx, gi) => (
                    <ellipse
                      key={gi}
                      cx={gx}
                      cy={-102 + gi * 3}
                      rx="3.8"
                      ry="6.2"
                      fill="#facc15"
                      stroke="#ca8a04"
                      strokeWidth="0.8"
                      transform={`rotate(${-25 - gi * 12} ${gx} ${-102 + gi * 3})`}
                    />
                  ))}
                </g>
              )}
            </g>
          ))}

          {/* Clean Daylight Frosted pH Gauge Card */}
          <rect x="18" y="16" width="218" height="72" rx="14" fill="#ffffff" fillOpacity="0.93" stroke="#cbd5e1" strokeWidth="1.5" />
          <text x="34" y="39" fill="#475569" fontSize="11.5" fontWeight="700">
            ĐỘ pH ĐẤT NÔNG NGHIỆP
          </text>
          <text
            x="34"
            y="71"
            fill={isAcidic ? '#dc2626' : isOptimal ? '#16a34a' : '#d97706'}
            fontSize="26"
            fontWeight="800"
          >
            pH = {pH.toFixed(1)}
          </text>
          <rect x="152" y="49" width="70" height="24" rx="8" fill="#f1f5f9" />
          <text x="187" y="65" textAnchor="middle" fill="#334155" fontSize="11.5" fontWeight="700">
            {doses} liều vôi
          </text>
        </svg>

        {/* Clean Daylight pH Scale Bar */}
        <div className="border-t border-slate-200 bg-white px-4 py-3">
          <div className="relative h-3 w-full rounded-full bg-gradient-to-r from-red-500 via-emerald-500 to-indigo-500">
            <div
              className="absolute top-1/2 h-4.5 w-4.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-slate-900 bg-white shadow transition-all duration-300"
              style={{ left: `${Math.min(97, Math.max(3, ((pH - 3) / 8) * 100))}%` }}
            />
          </div>
          <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px] font-semibold">
            <span className="text-rose-700">pH 4.0 (Chua)</span>
            <span className="text-center text-emerald-700">6.5–7.5 (Tốt)</span>
            <span className="text-right text-amber-700">&gt; 9 (Kiềm)</span>
          </div>
        </div>
      </div>

      {/* Daylight Pastel Feedback Box */}
      <div
        className={`rounded-xl border px-3.5 py-2.5 text-xs font-medium leading-relaxed ${
          isOptimal
            ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
            : isAlkaline
              ? 'border-amber-200 bg-amber-50 text-amber-900'
              : 'border-rose-200 bg-rose-50 text-rose-900'
        }`}
      >
        {isAcidic &&
          'Đất đang chua (dư ion H⁺) khiến cây lúa còi cọc, vàng lá rũ xuống. Bấm "+ Rắc 1 liều vôi Ca(OH)₂" để trung hòa acid trong đất.'}
        {isOptimal &&
          'Đạt pH trung tính lý tưởng (6.0–7.8): rễ lúa hấp thu dinh dưỡng tốt, cây vươn xanh mướt và trổ bông vàng chắc hạt.'}
        {isAlkaline &&
          'Cảnh báo bón quá tay (pH > 8–9): đất bị kiềm hóa, kết tủa vi lượng làm rễ cây khó hút khoáng. Hãy bấm Đặt lại để cân liều chuẩn.'}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setDoses((d) => Math.min(9, d + 1))}
          className="flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-emerald-700 cursor-pointer"
        >
          <Droplets className="h-3.5 w-3.5" />
          + Rắc 1 liều vôi Ca(OH)₂
        </button>
        <button
          type="button"
          onClick={() => setDoses(0)}
          className="flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Đặt lại đất chua
        </button>
      </div>
    </div>
  );
}

/* =========================================================================
 * 2. TẨY CẶN ẤM ĐUN SIÊU TỐC & MƯA ACID ĂN MÒN ĐÁ VÔI — Daylight SVG
 * ========================================================================= */
function KettleAcidRainSim() {
  const [subTab, setSubTab] = useState<'kettle' | 'rain'>('kettle');
  const [vinegarSteps, setVinegarSteps] = useState(0);
  const [rainSteps, setRainSteps] = useState(0);

  const scaleRemaining = Math.max(0, 100 - vinegarSteps * 25);
  const erosionPct = Math.min(100, rainSteps * 25);

  return (
    <div className="space-y-3.5">
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setSubTab('kettle')}
          className={`rounded-lg border px-3 py-1.5 text-xs font-bold cursor-pointer ${
            subTab === 'kettle'
              ? 'border-blue-600 bg-blue-600 text-white'
              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
          }`}
        >
          1. Tẩy cặn ấm đun bằng giấm ăn
        </button>
        <button
          type="button"
          onClick={() => setSubTab('rain')}
          className={`rounded-lg border px-3 py-1.5 text-xs font-bold cursor-pointer ${
            subTab === 'rain'
              ? 'border-orange-600 bg-orange-600 text-white'
              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
          }`}
        >
          2. Mưa acid ăn mòn đá vôi
        </button>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-[#F8FAFC] shadow-xs">
        {subTab === 'kettle' ? (
          <svg viewBox="0 0 640 280" className="h-[270px] w-full">
            <defs>
              <linearGradient id="steelBody" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#cbd5e1" />
                <stop offset="35%" stopColor="#f8fafc" />
                <stop offset="70%" stopColor="#e2e8f0" />
                <stop offset="100%" stopColor="#94a3b8" />
              </linearGradient>
            </defs>
            {/* Bright Kitchen Wall & Countertop */}
            <rect x="0" y="0" width="640" height="225" fill="#f1f5f9" />
            <rect x="0" y="225" width="640" height="55" fill="#e2e8f0" />
            <line x1="0" y1="225" x2="640" y2="225" stroke="#cbd5e1" strokeWidth="2" />

            {/* Kettle Power Base */}
            <rect x="200" y="212" width="240" height="16" rx="6" fill="#334155" />
            {/* Kettle Handle */}
            <path d="M430 92 Q486 96 480 158 Q476 190 442 194" fill="none" stroke="#334155" strokeWidth="14" strokeLinecap="round" />
            {/* Kettle Spout */}
            <path d="M214 82 L176 72 L198 114 Z" fill="url(#steelBody)" stroke="#64748b" strokeWidth="2" />
            {/* Kettle Body Cutaway */}
            <path d="M208 66 L432 66 L448 212 L192 212 Z" fill="url(#steelBody)" stroke="#64748b" strokeWidth="3" />
            {/* Cutaway Interior Window */}
            <path d="M224 88 L416 88 L428 202 L212 202 Z" fill="#ffffff" stroke="#94a3b8" strokeWidth="2" />
            {/* Vinegar Solution */}
            {vinegarSteps > 0 && (
              <path
                d={`M${218 + (4 - vinegarSteps) * 2} ${168 - vinegarSteps * 15} L${422 - (4 - vinegarSteps) * 2} ${168 - vinegarSteps * 15} L426 200 L214 200 Z`}
                fill="#fde047"
                opacity="0.45"
              />
            )}
            {/* Gleaming Stainless Heating Plate */}
            <rect x="216" y="191" width="208" height="9" rx="3" fill="#cbd5e1" />
            {/* Chalky White CaCO3 Limescale Crust */}
            {scaleRemaining > 0 && (
              <path
                d={`M220 191 Q270 ${191 - (scaleRemaining / 100) * 22} 320 ${191 - (scaleRemaining / 100) * 18} T420 191 Z`}
                fill="#f5f5f4"
                stroke="#d6d3d1"
                strokeWidth="2"
              />
            )}
            {/* CO2 Effervescent Bubbles */}
            {vinegarSteps > 0 && scaleRemaining > 0 && (
              <g fill="#ffffff" stroke="#0284c7" strokeWidth="1.2">
                {[246, 278, 310, 342, 374, 294, 358].map((cx, i) => (
                  <circle key={cx} cx={cx} cy={166 - (i % 4) * 14} r={3.5 + (i % 2) * 1.5} />
                ))}
              </g>
            )}
            {/* Status Card */}
            <rect x="18" y="16" width="235" height="58" rx="12" fill="#ffffff" stroke="#cbd5e1" />
            <text x="32" y="39" fill="#0f172a" fontSize="13" fontWeight="800">
              Cặn vôi CaCO₃ còn lại: {scaleRemaining}%
            </text>
            <text x="32" y="59" fill="#2563eb" fontSize="11.5" fontWeight="600">
              {scaleRemaining === 0
                ? 'Đáy ấm inox sáng bóng sạch cặn!'
                : vinegarSteps > 0
                  ? 'Giấm ăn hòa tan CaCO₃, sủi bọt khí CO₂'
                  : 'Đáy ấm bám dày cặn vôi trắng'}
            </text>
          </svg>
        ) : (
          <svg viewBox="0 0 640 280" className="h-[270px] w-full">
            <rect x="0" y="0" width="640" height="225" fill="#e2e8f0" />
            <rect x="0" y="225" width="640" height="55" fill="#bbf7d0" />
            {/* Overcast Industrial Cloud */}
            <g fill="#64748b">
              <ellipse cx="320" cy="46" rx="125" ry="26" />
              <ellipse cx="245" cy="52" rx="68" ry="20" />
              <ellipse cx="395" cy="52" rx="66" ry="20" />
            </g>
            {/* Acid Rain Streaks */}
            {rainSteps > 0 && (
              <g stroke="#d97706" strokeWidth="2.5" strokeLinecap="round" opacity="0.8">
                {[210, 248, 286, 324, 362, 400, 434].map((x, i) => (
                  <line key={x} x1={x} y1={74 + (i % 2) * 14} x2={x - 10} y2={106 + (i % 2) * 14} />
                ))}
              </g>
            )}
            {/* Classical Limestone Column & Pedestal */}
            <rect x="242" y="212" width="156" height="20" rx="4" fill="#cbd5e1" stroke="#94a3b8" strokeWidth="1.5" />
            <rect x="258" y="196" width="124" height="16" rx="3" fill="#e2e8f0" stroke="#94a3b8" strokeWidth="1.5" />
            <rect
              x={276 + erosionPct * 0.14}
              y={104 + erosionPct * 0.16}
              width={88 - erosionPct * 0.28}
              height={92 - erosionPct * 0.16}
              rx={5 + erosionPct * 0.12}
              fill="#f8fafc"
              stroke="#94a3b8"
              strokeWidth="2"
            />
            {/* Erosion Pits */}
            {rainSteps >= 1 && (
              <g fill="#94a3b8" opacity="0.7">
                {Array.from({ length: rainSteps * 5 }).map((_, i) => (
                  <circle
                    key={i}
                    cx={290 + ((i * 19) % 58)}
                    cy={120 + ((i * 15) % 62)}
                    r={2.4 + (i % 2)}
                  />
                ))}
              </g>
            )}
            <rect x="18" y="16" width="248" height="58" rx="12" fill="#ffffff" stroke="#cbd5e1" />
            <text x="32" y="39" fill="#b45309" fontSize="13" fontWeight="800">
              Mức độ ăn mòn đá vôi: {erosionPct}%
            </text>
            <text x="32" y="59" fill="#475569" fontSize="11.5" fontWeight="600">
              {rainSteps === 0
                ? 'Cột đá vôi (CaCO₃) ban đầu nguyên vẹn'
                : 'Mưa acid hòa tan CaCO₃ làm bề mặt bị rỗ dần'}
            </text>
          </svg>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {subTab === 'kettle' ? (
          <>
            <button
              type="button"
              onClick={() => setVinegarSteps((s) => Math.min(4, s + 1))}
              className="flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700 cursor-pointer"
            >
              <Droplets className="h-3.5 w-3.5" />
              Rót giấm ăn (CH₃COOH)
            </button>
            <button
              type="button"
              onClick={() => setVinegarSteps(0)}
              className="flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Đặt lại
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={() => setRainSteps((s) => Math.min(4, s + 1))}
              className="flex items-center gap-1.5 rounded-xl bg-orange-600 px-4 py-2 text-xs font-bold text-white hover:bg-orange-700 cursor-pointer"
            >
              <Droplets className="h-3.5 w-3.5" />
              Bật mưa acid (+1 đợt)
            </button>
            <button
              type="button"
              onClick={() => setRainSteps(0)}
              className="flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Đặt lại
            </button>
          </>
        )}
      </div>
    </div>
  );
}

/* =========================================================================
 * 3. NƯỚNG BÁNH BÔNG LAN NỞ & BÌNH CHỮA CHÁY CO2 — Daylight SVG
 * ========================================================================= */
function BakingAndFireSim() {
  const [subTab, setSubTab] = useState<'cake' | 'fire'>('cake');
  const [bakeStage, setBakeStage] = useState(0);
  const [fireLevel, setFireLevel] = useState(100);
  const cakeHeight = 52 + bakeStage * 24;

  return (
    <div className="space-y-3.5">
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setSubTab('cake')}
          className={`rounded-lg border px-3 py-1.5 text-xs font-bold cursor-pointer ${
            subTab === 'cake'
              ? 'border-orange-600 bg-orange-600 text-white'
              : 'border-slate-200 bg-white text-slate-700'
          }`}
        >
          1. Nướng bánh bông lan (CO₂)
        </button>
        <button
          type="button"
          onClick={() => setSubTab('fire')}
          className={`rounded-lg border px-3 py-1.5 text-xs font-bold cursor-pointer ${
            subTab === 'fire'
              ? 'border-rose-600 bg-rose-600 text-white'
              : 'border-slate-200 bg-white text-slate-700'
          }`}
        >
          2. Bình chữa cháy CO₂
        </button>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-[#FFFBEB] shadow-xs">
        {subTab === 'cake' ? (
          <svg viewBox="0 0 640 275" className="h-[265px] w-full">
            <rect x="0" y="0" width="640" height="275" fill="#fefce8" />
            {/* Warm Bakery Oven Frame */}
            <rect x="135" y="28" width="370" height="218" rx="18" fill="#e2e8f0" stroke="#94a3b8" strokeWidth="3" />
            <rect x="155" y="48" width="330" height="178" rx="10" fill="#fff7ed" stroke="#cbd5e1" strokeWidth="2" />
            {/* Top Heating Element */}
            <rect x="180" y="58" width="280" height="9" rx="4.5" fill={bakeStage > 0 ? '#ea580c' : '#94a3b8'} />
            {/* Rising Sponge Cake Dome */}
            <path
              d={`M222 204 L222 ${204 - cakeHeight * 0.65} Q320 ${204 - cakeHeight * 1.25} 418 ${204 - cakeHeight * 0.65} L418 204 Z`}
              fill={bakeStage === 0 ? '#fef3c7' : bakeStage < 3 ? '#fde68a' : '#f59e0b'}
              stroke="#d97706"
              strokeWidth="2"
            />
            {/* Delicate CO2 Air Pockets */}
            {bakeStage > 0 && (
              <g fill="#ffffff" opacity="0.8">
                {Array.from({ length: bakeStage * 6 }).map((_, i) => (
                  <circle
                    key={i}
                    cx={246 + ((i * 29) % 148)}
                    cy={188 - ((i * 17) % Math.max(24, cakeHeight - 24))}
                    r={3 + (i % 3)}
                  />
                ))}
              </g>
            )}
            {/* Metal Baking Pan */}
            <rect x="208" y="196" width="224" height="20" rx="4" fill="#64748b" />
            <rect x="18" y="16" width="242" height="44" rx="10" fill="#ffffff" stroke="#fde68a" />
            <text x="32" y="43" fill="#b45309" fontSize="13" fontWeight="800">
              Độ nở bánh: +{bakeStage * 35}% ({bakeStage * 6} túi CO₂)
            </text>
          </svg>
        ) : (
          <svg viewBox="0 0 640 275" className="h-[265px] w-full">
            <rect x="0" y="0" width="640" height="220" fill="#f8fafc" />
            <rect x="0" y="220" width="640" height="55" fill="#e2e8f0" />
            {/* Red CO2 Fire Extinguisher */}
            <rect x="88" y="96" width="54" height="128" rx="12" fill="#dc2626" stroke="#991b1b" strokeWidth="2" />
            <rect x="104" y="72" width="22" height="26" fill="#475569" />
            <path d="M126 84 L204 114 L236 102 L236 138 L204 126 Z" fill="#1e293b" />
            {/* White Cold CO2 Gas Blanket */}
            {fireLevel < 100 && (
              <ellipse cx="355" cy="170" rx="135" ry="48" fill="#bae6fd" opacity="0.55" />
            )}
            {/* Fire */}
            {fireLevel > 0 ? (
              <g transform={`translate(440, 222) scale(${fireLevel / 100})`}>
                <path d="M0 0 C-44 -30 -38 -96 0 -132 C38 -96 44 -30 0 0 Z" fill="#ea580c" />
                <path d="M0 -10 C-22 -28 -18 -70 0 -92 C18 -70 22 -28 0 -10 Z" fill="#fde047" />
              </g>
            ) : (
              <text x="348" y="168" fill="#15803d" fontSize="17" fontWeight="800">
                ĐÁM CHÁY ĐÃ TẮT HOÀN TOÀN!
              </text>
            )}
            <rect x="372" y="216" width="136" height="12" rx="4" fill="#78350f" />
            <rect x="18" y="16" width="275" height="44" rx="10" fill="#ffffff" stroke="#cbd5e1" />
            <text x="32" y="43" fill="#0f172a" fontSize="13" fontWeight="800">
              Cường độ lửa: {fireLevel}% (CO₂ ngăn O₂)
            </text>
          </svg>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {subTab === 'cake' ? (
          <>
            <button
              type="button"
              onClick={() => setBakeStage((b) => Math.min(3, b + 1))}
              className="flex items-center gap-1.5 rounded-xl bg-orange-600 px-4 py-2 text-xs font-bold text-white hover:bg-orange-700 cursor-pointer"
            >
              <Flame className="h-3.5 w-3.5" />
              Cho vào lò / Tăng nhiệt (Nở bánh)
            </button>
            <button
              type="button"
              onClick={() => setBakeStage(0)}
              className="flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Đặt lại
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={() => setFireLevel((f) => Math.max(0, f - 35))}
              className="flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700 cursor-pointer"
            >
              Bóp cò bình CO₂
            </button>
            <button
              type="button"
              onClick={() => setFireLevel(100)}
              className="flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Cháy lại
            </button>
          </>
        )}
      </div>
    </div>
  );
}

/* =========================================================================
 * 4. TẨY GỈ SÉT CỜ-LÊ CŨ — Daylight Workshop SVG
 * ========================================================================= */
function RustRemovalSim() {
  const [phase, setPhase] = useState<'rusty' | 'soaking' | 'clean'>('rusty');
  const liquidColor = phase === 'rusty' ? '#bae6fd' : phase === 'soaking' ? '#f59e0b' : '#d97706';
  const wrenchY = phase === 'soaking' ? 172 : 76;
  const rustOpacity = phase === 'rusty' ? 0.92 : phase === 'soaking' ? 0.35 : 0;

  return (
    <div className="space-y-3.5">
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-[#F8FAFC] shadow-xs">
        <svg viewBox="0 0 640 270" className="h-[260px] w-full">
          <defs>
            <linearGradient id="chromeSteel" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#f8fafc" />
              <stop offset="50%" stopColor="#cbd5e1" />
              <stop offset="100%" stopColor="#64748b" />
            </linearGradient>
          </defs>
          <rect x="0" y="0" width="640" height="220" fill="#f1f5f9" />
          <rect x="0" y="220" width="640" height="50" fill="#e2e8f0" />

          {/* Clear Glass Acid Bath Tank */}
          <rect x="155" y="120" width="330" height="110" rx="12" fill="#ffffff" stroke="#94a3b8" strokeWidth="3" />
          <rect x="160" y="142" width="320" height="84" rx="8" fill={liquidColor} opacity="0.52" />

          {/* Detailed Steel Wrench */}
          <g transform={`translate(320, ${wrenchY})`} className="transition-transform duration-500">
            <rect x="-102" y="-13" width="204" height="26" rx="9" fill="url(#chromeSteel)" stroke="#475569" strokeWidth="2" />
            <circle cx="-110" cy="0" r="26" fill="url(#chromeSteel)" stroke="#475569" strokeWidth="2" />
            <rect x="-138" y="-10" width="26" height="20" fill={phase === 'soaking' ? '#fde68a' : '#f1f5f9'} />
            <circle cx="110" cy="0" r="26" fill="url(#chromeSteel)" stroke="#475569" strokeWidth="2" />
            <rect x="112" y="-10" width="26" height="20" fill={phase === 'soaking' ? '#fde68a' : '#f1f5f9'} />
            {rustOpacity > 0 && (
              <g fill="#9a3412" opacity={rustOpacity}>
                <rect x="-92" y="-11" width="184" height="22" rx="7" />
                <circle cx="-102" cy="-6" r="10" />
                <circle cx="104" cy="5" r="9" />
              </g>
            )}
          </g>

          <rect x="18" y="14" width="365" height="40" rx="10" fill="#ffffff" stroke="#cbd5e1" />
          <text x="32" y="39" fill="#0f172a" fontSize="13" fontWeight="700">
            {phase === 'rusty'
              ? 'Cờ-lê bám lớp gỉ nâu đỏ Fe₂O₃'
              : phase === 'soaking'
                ? 'Fe₂O₃ tan trong acid → dung dịch FeCl₃ vàng nâu'
                : 'Nhấc lên: Cờ-lê thép sáng bóng hoàn toàn!'}
          </text>
        </svg>
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setPhase('soaking')}
          className="rounded-xl bg-orange-600 px-4 py-2 text-xs font-bold text-white hover:bg-orange-700 cursor-pointer"
        >
          1. Nhúng cờ-lê gỉ vào bể tẩy
        </button>
        <button
          type="button"
          disabled={phase === 'rusty'}
          onClick={() => setPhase('clean')}
          className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-45 cursor-pointer"
        >
          2. Nhấc cờ-lê lên &amp; rửa sạch
        </button>
        <button
          type="button"
          onClick={() => setPhase('rusty')}
          className="flex items-center gap-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 cursor-pointer"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Đặt lại
        </button>
      </div>
    </div>
  );
}

/* =========================================================================
 * 5. PHA DUNG DỊCH BOÓC-ĐÔ BẢO VỆ LÁ CÂY — Daylight Botanical SVG
 * ========================================================================= */
function BordeauxSim() {
  const [stage, setStage] = useState<'separate' | 'mixed' | 'sprayed'>('separate');

  return (
    <div className="space-y-3.5">
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-[#F0FDF4] shadow-xs">
        <svg viewBox="0 0 640 270" className="h-[260px] w-full">
          <rect x="0" y="0" width="640" height="270" fill="#ecfdf5" />
          {/* Mixing Vat on Left */}
          <rect x="52" y="96" width="150" height="130" rx="12" fill="#ffffff" stroke="#64748b" strokeWidth="3" />
          <rect
            x="57"
            y="132"
            width="140"
            height="89"
            rx="8"
            fill={stage === 'separate' ? '#38bdf8' : '#2563eb'}
            opacity={stage === 'separate' ? 0.55 : 0.82}
          />
          <text x="127" y="84" textAnchor="middle" fill="#1e293b" fontSize="12" fontWeight="700">
            {stage === 'separate' ? 'CuSO₄ + Ca(OH)₂' : 'Huyền phù Cu(OH)₂'}
          </text>

          {/* Protective Spray Mist */}
          {stage === 'sprayed' && (
            <g fill="#2563eb" opacity="0.6">
              {[245, 272, 298, 326, 260, 286, 314].map((x, i) => (
                <circle key={i} cx={x} cy={136 + (i % 3) * 18} r="4.5" />
              ))}
            </g>
          )}

          {/* Detailed Botanical Leaf on Right */}
          <g transform="translate(460, 152)">
            <path d="M-105 26 Q-18 -82 105 -20 Q24 82 -105 26 Z" fill="#16a34a" stroke="#15803d" strokeWidth="3" />
            <path d="M-105 26 Q0 0 105 -20" stroke="#bbf7d0" strokeWidth="3" fill="none" />
            <path d="M-40 8 L-15 -26 M0 -2 L28 -32 M35 -10 L62 -28 M-20 4 L5 36 M22 -4 L48 22" stroke="#bbf7d0" strokeWidth="1.8" opacity="0.7" />
            {stage !== 'sprayed' && (
              <g fill="#92400e" opacity="0.85">
                <circle cx="-30" cy="4" r="8" />
                <circle cx="18" cy="-14" r="9" />
                <circle cx="44" cy="4" r="7" />
              </g>
            )}
            {stage === 'sprayed' && (
              <path d="M-100 24 Q-16 -76 98 -18 Q22 76 -100 24 Z" fill="#38bdf8" opacity="0.34" />
            )}
          </g>

          <rect x="18" y="14" width="380" height="40" rx="10" fill="#ffffff" stroke="#bbf7d0" />
          <text x="32" y="39" fill="#0f172a" fontSize="13" fontWeight="700">
            {stage === 'separate'
              ? 'Bước 1: Pha CuSO₄ với nước vôi tôi Ca(OH)₂'
              : stage === 'mixed'
                ? 'Tạo huyền phù xanh lam Cu(OH)₂ (Dung dịch Boóc-đô)'
                : 'Lá cây được phủ lớp Boóc-đô ngăn nấm mốc bảo vệ cây!'}
          </text>
        </svg>
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setStage('mixed')}
          className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700 cursor-pointer"
        >
          1. Pha hỗn hợp CuSO₄ + Ca(OH)₂
        </button>
        <button
          type="button"
          disabled={stage === 'separate'}
          onClick={() => setStage('sprayed')}
          className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-45 cursor-pointer"
        >
          2. Phun lên lá bảo vệ cây
        </button>
        <button
          type="button"
          onClick={() => setStage('separate')}
          className="flex items-center gap-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 cursor-pointer"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Đặt lại
        </button>
      </div>
    </div>
  );
}

/* =========================================================================
 * 6. TRÁNG RUỘT PHÍCH GIỮ NHIỆT — 2-Wall Vacuum Flask Cutaway in Water Bath
 * ========================================================================= */
function SilverMirrorSim({ guidedStep, onChallengeComplete }: ChemSimProps) {
  const [silverPct, setSilverPct] = useState(0);

  useEffect(() => {
    if (guidedStep === 1) setSilverPct(0);
    else if (guidedStep === 2) setSilverPct(100);
    else if (guidedStep === 3) setSilverPct(0);
  }, [guidedStep]);

  useEffect(() => {
    if (guidedStep === 3 && silverPct >= 100) {
      onChallengeComplete();
    }
  }, [guidedStep, silverPct, onChallengeComplete]);

  const silverFillH = (silverPct / 100) * 144;
  const silverTopY = 212 - silverFillH;

  return (
    <div className="space-y-3.5">
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-[#F8FAFC] shadow-xs">
        <svg viewBox="0 0 640 285" className="aspect-[640/285] w-full max-h-[285px]">
          <defs>
            <marker id="heatReflectArrow" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5.5" markerHeight="5.5" orient="auto-start-reverse">
              <path d="M1 1.5 L8.5 5 L1 8.5 Z" fill="#ea580c" />
            </marker>
            <linearGradient id="silverMirrorRich" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#64748b" />
              <stop offset="22%" stopColor="#e2e8f0" />
              <stop offset="42%" stopColor="#ffffff" />
              <stop offset="68%" stopColor="#cbd5e1" />
              <stop offset="88%" stopColor="#f8fafc" />
              <stop offset="100%" stopColor="#475569" />
            </linearGradient>
            <linearGradient id="warmBathWater" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#7dd3fc" stopOpacity="0.65" />
              <stop offset="100%" stopColor="#0ea5e9" stopOpacity="0.52" />
            </linearGradient>
            <linearGradient id="labCounterSilver" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#e2e8f0" />
              <stop offset="100%" stopColor="#cbd5e1" />
            </linearGradient>
            <clipPath id="thermosInnerClip">
              <path d="M294 64 L346 64 L346 86 L370 106 L370 212 L270 212 L270 106 L294 86 Z" />
            </clipPath>
          </defs>

          {/* Bright Daylight Lab Backdrop & Counter */}
          <rect x="-120" y="0" width="880" height="232" fill="#f8fafc" />
          <rect x="-120" y="232" width="880" height="53" fill="url(#labCounterSilver)" />
          <line x1="-120" y1="232" x2="760" y2="232" stroke="#94a3b8" strokeWidth="2" />

          {/* Warm Water Bath Tray + Heat Plate */}
          <rect x="190" y="226" width="260" height="12" rx="4" fill="#334155" />
          <rect x="208" y="222" width="224" height="6" rx="3" fill={silverPct > 0 ? '#ea580c' : '#64748b'} />
          {/* Transparent Glass Water Bath Basin */}
          <path
            d="M196 154 L444 154 L438 224 Q436 228 430 228 L210 228 Q204 228 202 224 Z"
            fill="#e0f2fe"
            fillOpacity="0.45"
            stroke="#38bdf8"
            strokeWidth="2.5"
          />
          {/* Warm Water Fill */}
          <path
            d="M201 168 Q260 162 320 168 T439 168 L435 224 L205 224 Z"
            fill="url(#warmBathWater)"
          />
          {/* Gentle Rising Warm Steam Wisps */}
          <g stroke="#94a3b8" strokeWidth="2" fill="none" strokeLinecap="round" opacity={silverPct > 0 ? 0.65 : 0.35}>
            <path className="lab-steam-rise" d="M224 150 Q218 134 226 120" />
            <path className="lab-steam-rise" d="M242 152 Q248 136 240 122" style={{ animationDelay: '0.5s' }} />
            <path className="lab-steam-rise" d="M412 150 Q418 134 410 120" style={{ animationDelay: '0.3s' }} />
            <path className="lab-steam-rise" d="M428 152 Q422 138 430 124" style={{ animationDelay: '0.8s' }} />
          </g>

          {/* Mini Bath Thermometer (68 °C) */}
          <g transform="translate(420, 96)">
            <rect x="-5" y="0" width="10" height="106" rx="5" fill="#ffffff" stroke="#64748b" strokeWidth="1.5" />
            <rect x="-2" y={silverPct > 0 ? 28 : 58} width="4" height={silverPct > 0 ? 74 : 44} fill="#dc2626" />
            <circle cx="0" cy="102" r="7" fill="#dc2626" />
            <rect x="12" y="-4" width="54" height="22" rx="6" fill="#fff7ed" stroke="#fdba74" />
            <text x="39" y="11" textAnchor="middle" fill="#c2410c" fontSize="11" fontWeight="800">
              {silverPct > 0 ? '68 °C' : '30 °C'}
            </text>
          </g>

          {/* ====== 2-WALLED VACUUM THERMOS GLASS LINER CUTAWAY ====== */}
          {/* Outer Glass Wall */}
          <path
            d="M284 42 L356 42 L356 80 L386 102 L386 220 Q386 226 378 226 L262 226 Q254 226 254 220 L254 102 L284 80 Z"
            fill="#f0f9ff"
            fillOpacity="0.6"
            stroke="#0284c7"
            strokeWidth="2.8"
          />
          {/* Inner Glass Wall (with Vacuum Gap between outer and inner) */}
          <path
            d="M294 56 L346 56 L346 86 L370 106 L370 212 L270 212 L270 106 L294 86 Z"
            fill="#ffffff"
            stroke="#64748b"
            strokeWidth="2.2"
          />

          {/* Clear Glucose + Tollens Solution & Progressive Silver Mirror */}
          <g clipPath="url(#thermosInnerClip)">
            <rect x="266" y="114" width="108" height="102" fill="#e0f2fe" opacity="0.55" />

            {silverPct > 0 && (
              <g>
                <rect
                  x="266"
                  y={silverTopY}
                  width="108"
                  height={silverFillH + 4}
                  fill="url(#silverMirrorRich)"
                  opacity={Math.min(1, 0.35 + (silverPct / 100) * 0.65)}
                />
                {/* Crisp Diagonal Specular Mirror Reflection Streaks */}
                <polygon
                  points={`278,${silverTopY + 14} 296,${silverTopY + 14} 280,214 268,214`}
                  fill="#ffffff"
                  opacity={0.75 * (silverPct / 100)}
                />
                <polygon
                  points={`332,${silverTopY + 10} 344,${silverTopY + 10} 326,214 316,214`}
                  fill="#ffffff"
                  opacity={0.55 * (silverPct / 100)}
                />
              </g>
            )}
          </g>

          {/* Mouth Rim */}
          <rect x="280" y="34" width="80" height="11" rx="4" fill="#cbd5e1" stroke="#64748b" strokeWidth="1.8" />

          {/* Heat Radiation Bounce Arrows (real reflection vectors, not <> brackets) */}
          {silverPct >= 75 && (
            <g>
              <path
                d="M312 134 L278 150 L310 165"
                stroke="#ea580c"
                strokeWidth="2.2"
                fill="none"
                strokeLinecap="round"
                strokeLinejoin="round"
                markerEnd="url(#heatReflectArrow)"
              />
              <circle cx="278" cy="150" r="2.8" fill="#f97316" />
              <path
                d="M328 134 L362 150 L330 165"
                stroke="#ea580c"
                strokeWidth="2.2"
                fill="none"
                strokeLinecap="round"
                strokeLinejoin="round"
                markerEnd="url(#heatReflectArrow)"
              />
              <circle cx="362" cy="150" r="2.8" fill="#f97316" />
              <rect x="278" y="176" width="84" height="19" rx="6" fill="#fff7ed" fillOpacity="0.92" stroke="#fdba74" strokeWidth="1" />
              <text x="320" y="189" textAnchor="middle" fill="#9a3412" fontSize="9.5" fontWeight="800">
                Phản xạ tia nhiệt
              </text>
            </g>
          )}

          {/* Clean Callout Annotations */}
          <g fontSize="10.5" fontWeight="700" fill="#334155">
            <line x1="386" y1="126" x2="454" y2="126" stroke="#64748b" strokeWidth="1.2" strokeDasharray="3 2" />
            <text x="458" y="130">2 lớp thủy tinh (chân không)</text>
            <line x1="366" y1="194" x2="454" y2="194" stroke="#0284c7" strokeWidth="1.2" strokeDasharray="3 2" />
            <text x="458" y="198" fill="#0369a1">Khay nước nóng cách thủy</text>
          </g>

          {/* Status Card */}
          <rect x="14" y="14" width="232" height="62" rx="12" fill="#ffffff" stroke="#cbd5e1" />
          <text x="28" y="38" fill="#0f172a" fontSize="13.5" fontWeight="800">
            Độ phủ gương bạc (Ag): {silverPct}%
          </text>
          <text x="28" y="59" fill={silverPct === 100 ? '#15803d' : '#475569'} fontSize="11.2" fontWeight="600">
            {silverPct === 100
              ? 'Lớp bạc sáng gương phản xạ nhiệt!'
              : 'Đun cách thủy Glucose + Tollens'}
          </text>
        </svg>
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setSilverPct((p) => Math.min(100, p + 25))}
          className="flex items-center gap-1.5 rounded-xl bg-orange-600 px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-orange-700 cursor-pointer"
        >
          <Flame className="h-3.5 w-3.5" />
          Đun cách thủy (+25% lớp bạc)
        </button>
        <button
          type="button"
          onClick={() => setSilverPct(0)}
          className="flex items-center gap-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Đặt lại
        </button>
      </div>
    </div>
  );
}

/* =========================================================================
 * 7. THỬ TINH BỘT TRONG THỰC PHẨM (I2) — Daylight Wood Tabletop + 4 Real Foods
 * ========================================================================= */
const FOOD_SAMPLES = [
  { id: 'potato', name: 'Lát khoai tây', hasStarch: true, note: 'Giàu tinh bột → Hóa xanh tím đậm đặc trưng!' },
  { id: 'rice', name: 'Chén cơm trắng', hasStarch: true, note: 'Giàu tinh bột → Hóa xanh tím đậm đặc trưng!' },
  { id: 'cucumber', name: 'Lát dưa leo', hasStarch: false, note: 'Chủ yếu nước & chất xơ → Giữ màu nâu vàng của I₂.' },
  { id: 'meat', name: 'Miếng thịt nạc', hasStarch: false, note: 'Giàu protein, không có tinh bột → Không đổi xanh tím.' },
] as const;

function StarchFoodSim() {
  const [selectedFoodId, setSelectedFoodId] = useState<(typeof FOOD_SAMPLES)[number]['id']>('potato');
  const [testedIds, setTestedIds] = useState<string[]>([]);

  const selected = FOOD_SAMPLES.find((f) => f.id === selectedFoodId) ?? FOOD_SAMPLES[0];
  const isTested = testedIds.includes(selected.id);

  return (
    <div className="space-y-3.5">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {FOOD_SAMPLES.map((f) => {
          const active = selectedFoodId === f.id;
          return (
            <button
              key={f.id}
              type="button"
              onClick={() => setSelectedFoodId(f.id)}
              className={`rounded-xl border px-3 py-2 text-xs font-bold transition-all cursor-pointer ${
                active
                  ? 'border-blue-600 bg-blue-600 text-white shadow-xs'
                  : 'border-slate-200 bg-white text-slate-700 hover:border-blue-300 hover:bg-blue-50/40'
              }`}
            >
              {f.name}
            </button>
          );
        })}
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-[#F8F3EA] shadow-xs">
        <svg viewBox="0 0 640 285" className="h-[275px] w-full">
          <defs>
            <linearGradient id="woodTableDay" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#f5e6d3" />
              <stop offset="100%" stopColor="#e6cca9" />
            </linearGradient>
            <radialGradient id="porcelainPlate" cx="45%" cy="38%" r="60%">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="78%" stopColor="#f1f5f9" />
              <stop offset="100%" stopColor="#cbd5e1" />
            </radialGradient>
            <radialGradient id="iodineStainPurple" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#1e1b4b" stopOpacity="0.96" />
              <stop offset="68%" stopColor="#312e81" stopOpacity="0.88" />
              <stop offset="100%" stopColor="#4338ca" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="iodineStainAmber" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#b45309" stopOpacity="0.72" />
              <stop offset="75%" stopColor="#d97706" stopOpacity="0.48" />
              <stop offset="100%" stopColor="#f59e0b" stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* Bright Kitchen Wall & Warm Light Wood Tabletop (full-bleed) */}
          <rect x="-160" y="0" width="960" height="115" fill="#f8fafc" />
          <rect x="-160" y="115" width="960" height="170" fill="url(#woodTableDay)" />
          <line x1="-160" y1="115" x2="800" y2="115" stroke="#d4b48c" strokeWidth="2" />
          {/* Subtle Wood Grain Lines */}
          <g stroke="#c8a276" strokeWidth="1" opacity="0.35">
            <line x1="-160" y1="145" x2="800" y2="145" />
            <line x1="-160" y1="195" x2="800" y2="195" />
            <line x1="-160" y1="245" x2="800" y2="245" />
          </g>

          {/* Glossy White Porcelain Dish with Soft Shadow */}
          <ellipse cx="326" cy="216" rx="146" ry="52" fill="#78350f" opacity="0.16" />
          <ellipse cx="320" cy="204" rx="144" ry="50" fill="url(#porcelainPlate)" stroke="#cbd5e1" strokeWidth="2.5" />
          <ellipse cx="320" cy="202" rx="106" ry="34" fill="#ffffff" stroke="#e2e8f0" strokeWidth="1.5" />

          {/* 4 Distinct Recognizable Food Illustrations */}
          {selected.id === 'potato' && (
            <g transform="translate(320, 200)">
              {/* Textured Brown Potato Skin Rim */}
              <path
                d="M-82 -4 C-80 -32 -36 -38 14 -34 C64 -30 88 -12 84 10 C80 30 34 38 -18 34 C-66 30 -84 18 -82 -4 Z"
                fill="#a16207"
                stroke="#713f12"
                strokeWidth="2.5"
              />
              {/* Creamy Yellow Potato Flesh */}
              <path
                d="M-74 -3 C-72 -26 -32 -31 12 -28 C56 -24 78 -10 74 8 C70 24 30 31 -16 28 C-58 24 -76 14 -74 -3 Z"
                fill="#fef08a"
              />
              {/* Potato Eyes & Subtle Texture */}
              <ellipse cx="-48" cy="-12" rx="4.5" ry="2.5" fill="#ca8a04" opacity="0.65" />
              <ellipse cx="48" cy="10" rx="5" ry="2.5" fill="#ca8a04" opacity="0.65" />
              <ellipse cx="-32" cy="14" rx="3.5" ry="2" fill="#ca8a04" opacity="0.55" />
            </g>
          )}

          {selected.id === 'rice' && (
            <g transform="translate(320, 198)">
              {/* Ceramic Rice Bowl Rim */}
              <path d="M-72 6 Q0 42 72 6 L64 -8 L-64 -8 Z" fill="#e0f2fe" stroke="#38bdf8" strokeWidth="2" />
              {/* Mound of Individual White Rice Grains */}
              <ellipse cx="0" cy="-6" rx="64" ry="24" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1.5" />
              {[
                [-42, -6], [-28, -14], [-14, -4], [0, -16], [16, -8], [32, -14], [44, -4],
                [-34, 4], [-18, 6], [-2, 0], [12, 6], [28, 2], [-10, -12], [22, -14], [4, -6],
              ].map(([rx, ry], idx) => (
                <ellipse
                  key={idx}
                  cx={rx}
                  cy={ry}
                  rx="8.5"
                  ry="4"
                  fill="#ffffff"
                  stroke="#cbd5e1"
                  strokeWidth="1"
                  transform={`rotate(${(idx % 5) * 28 - 40} ${rx} ${ry})`}
                />
              ))}
            </g>
          )}

          {selected.id === 'cucumber' && (
            <g transform="translate(320, 200)">
              {/* Dark Green Cucumber Peel */}
              <ellipse cx="0" cy="0" rx="76" ry="34" fill="#15803d" stroke="#14532d" strokeWidth="2.5" />
              {/* Crisp Pale Green Flesh */}
              <ellipse cx="0" cy="0" rx="67" ry="28" fill="#dcfce7" />
              {/* Translucent Seed Core */}
              <ellipse cx="0" cy="0" rx="44" ry="18" fill="#bbf7d0" />
              {/* Arranged White Cucumber Seeds */}
              {[
                [-26, -4], [-14, -10], [0, -11], [16, -9], [28, -3],
                [-24, 6], [-10, 10], [6, 11], [20, 7],
              ].map(([sx, sy], i) => (
                <ellipse key={i} cx={sx} cy={sy} rx="5.5" ry="2.6" fill="#fefce8" stroke="#86efac" strokeWidth="0.8" />
              ))}
            </g>
          )}

          {selected.id === 'meat' && (
            <g transform="translate(320, 200)">
              {/* Organic Rosy-Red Lean Meat Slice */}
              <path
                d="M-78 4 C-80 -22 -42 -34 10 -30 C56 -26 84 -10 80 12 C76 30 30 36 -22 30 C-66 26 -76 20 -78 4 Z"
                fill="#e11d48"
                stroke="#9f1239"
                strokeWidth="2.5"
              />
              <path
                d="M-68 2 C-68 -16 -36 -26 8 -23 C48 -20 70 -8 68 9 C64 22 24 27 -18 22 C-56 18 -68 14 -68 2 Z"
                fill="#f43f5e"
                opacity="0.82"
              />
              {/* Delicate White Marbling Streaks */}
              <path d="M-46 -8 Q-12 -14 22 -4 M-32 10 Q4 2 44 12 M-50 8 Q-28 2 -14 14" stroke="#ffe4e6" strokeWidth="2.4" fill="none" strokeLinecap="round" opacity="0.85" />
            </g>
          )}

          {/* Iodine Reaction Stain Spread */}
          {isTested && (
            <ellipse
              cx="320"
              cy="198"
              rx="48"
              ry="22"
              fill={selected.hasStarch ? 'url(#iodineStainPurple)' : 'url(#iodineStainAmber)'}
            />
          )}

          {/* Transparent Glass Iodine Dropper Pipette */}
          <g transform="translate(320, 24)">
            {/* Rubber Bulb */}
            <rect x="-11" y="0" width="22" height="36" rx="11" fill="#334155" />
            {/* Glass Barrel */}
            <path d="M-9 34 L9 34 L6 86 L2 106 L-2 106 L-6 86 Z" fill="#ffffff" fillOpacity="0.72" stroke="#64748b" strokeWidth="1.8" />
            {/* Amber Iodine Inside Pipette */}
            <path d="M-6 58 L6 58 L4 86 L1.5 102 L-1.5 102 L-4 86 Z" fill="#b45309" opacity="0.85" />
            {/* Falling Amber Droplet */}
            <path
              d={isTested ? 'M0 128 C-5 138 5 138 0 128 Z' : 'M0 109 C-4 118 4 118 0 109 Z'}
              fill="#b45309"
            />
          </g>

          {/* Clean Daylight Status Card */}
          <rect x="14" y="16" width="286" height="62" rx="12" fill="#ffffff" fillOpacity="0.95" stroke="#cbd5e1" />
          <text x="28" y="39" fill="#0f172a" fontSize="13.5" fontWeight="800">
            Mẫu thực phẩm: {selected.name}
          </text>
          <text
            x="28"
            y="60"
            fill={isTested ? (selected.hasStarch ? '#3730a3' : '#b45309') : '#475569'}
            fontSize="11.2"
            fontWeight="700"
          >
            {isTested ? selected.note : 'Bấm "Nhỏ giọt Iodine (I₂)" để kiểm tra'}
          </text>
        </svg>
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() =>
            setTestedIds((prev) => (prev.includes(selected.id) ? prev : [...prev, selected.id]))
          }
          className="flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-indigo-700 cursor-pointer"
        >
          <Droplets className="h-3.5 w-3.5" />
          Nhỏ giọt Iodine (I₂)
        </button>
        <button
          type="button"
          onClick={() => setTestedIds([])}
          className="flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Thử lại tất cả
        </button>
      </div>
    </div>
  );
}

/* =========================================================================
 * 8. RỬA VẾT THƯƠNG BẰNG OXY GIÀ (H2O2) — Daylight Illustrated Forearm vs Ceramic Tile
 * ========================================================================= */
function WoundH2O2Sim({ guidedStep, onChallengeComplete }: ChemSimProps) {
  const [applied, setApplied] = useState(false);

  useEffect(() => {
    if (guidedStep === 1) setApplied(false);
    else if (guidedStep === 2) setApplied(true);
    else if (guidedStep === 3) setApplied(false);
  }, [guidedStep]);

  useEffect(() => {
    if (guidedStep === 3 && applied) {
      onChallengeComplete();
    }
  }, [guidedStep, applied, onChallengeComplete]);

  return (
    <div className="space-y-3.5">
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-[#F8FAFC] shadow-xs">
        <svg viewBox="0 0 640 290" className="aspect-[640/290] w-full max-h-[285px]">
          <defs>
            <linearGradient id="skinForearm" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#fde6ce" />
              <stop offset="52%" stopColor="#f8cda6" />
              <stop offset="100%" stopColor="#e5aa7a" />
            </linearGradient>
            <linearGradient id="medicalBottle" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#eff6ff" />
              <stop offset="45%" stopColor="#ffffff" />
              <stop offset="100%" stopColor="#dbeafe" />
            </linearGradient>
            <linearGradient id="ceramicSurface" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="55%" stopColor="#f1f5f9" />
              <stop offset="100%" stopColor="#e2e8f0" />
            </linearGradient>
            <radialGradient id="clearPuddle" cx="45%" cy="42%" r="55%">
              <stop offset="0%" stopColor="#e0f2fe" stopOpacity="0.9" />
              <stop offset="65%" stopColor="#7dd3fc" stopOpacity="0.58" />
              <stop offset="100%" stopColor="#38bdf8" stopOpacity="0.28" />
            </radialGradient>
          </defs>

          {/* Split Bright Clinical Background */}
          <rect x="0" y="0" width="320" height="290" fill="#f0f9ff" />
          <rect x="320" y="0" width="320" height="290" fill="#f8fafc" />
          <line x1="320" y1="12" x2="320" y2="278" stroke="#cbd5e1" strokeWidth="2" strokeDasharray="5 5" />

          {/* LEFT SIDE: REALISTIC FOREARM + RED SCRATCH + COTTON SWAB + H2O2 BOTTLE */}
          <rect x="0" y="222" width="320" height="68" fill="#e0f2fe" opacity="0.65" />

          {/* Top Header Pill Left */}
          <rect x="14" y="12" width="292" height="44" rx="11" fill="#ffffff" stroke="#fecdd3" strokeWidth="1.5" />
          <text x="26" y="31" fill="#be123c" fontSize="12.5" fontWeight="800">
            1. Vết trầy trên da tay (có Enzyme Catalase)
          </text>
          <text x="26" y="47" fill="#475569" fontSize="10.8" fontWeight="600">
            {applied ? 'Enzyme phân hủy nhanh H₂O₂ → Sủi bọt O₂ trắng!' : 'Chưa nhỏ dung dịch oxy già H₂O₂ 3%'}
          </text>

          {/* Medical Cotton Swab / Gauze Pad beside forearm */}
          <g transform="translate(262, 232)">
            <ellipse cx="2" cy="8" rx="28" ry="12" fill="#94a3b8" opacity="0.2" />
            <path d="M-24 2 Q-18 -14 0 -12 Q18 -14 24 0 Q20 12 0 12 Q-20 12 -24 2 Z" fill="#ffffff" stroke="#cbd5e1" strokeWidth="1.5" />
            <path d="M-12 -2 Q0 -8 12 -2" stroke="#e2e8f0" strokeWidth="1.6" fill="none" />
          </g>

          {/* Anatomically Curved Forearm & Back of Hand */}
          <g>
            <path d="M12 224 Q120 218 228 224 Q248 225 256 218 Q250 236 220 238 L12 238 Z" fill="#94a3b8" opacity="0.26" />
            <path
              d="M8 158 C56 156 116 156 176 164 C202 167 222 164 246 170 C266 175 282 183 280 192 C278 198 264 198 250 196 C266 202 274 209 268 215 C262 220 246 216 232 214 C210 216 184 222 142 223 L8 224 Z"
              fill="url(#skinForearm)"
              stroke="#d99a6c"
              strokeWidth="2"
            />
            <path d="M24 170 Q112 166 188 175" stroke="#fff7ed" strokeWidth="3" opacity="0.5" fill="none" strokeLinecap="round" />

            {/* Natural Small Red Abrasion / Scrape */}
            <ellipse cx="144" cy="189" rx="34" ry="12" fill="#fca5a5" opacity="0.55" />
            <path d="M118 189 Q142 183 170 191" stroke="#dc2626" strokeWidth="5.5" strokeLinecap="round" fill="none" />
            <path d="M126 194 Q146 191 162 195" stroke="#b91c1c" strokeWidth="2.5" strokeLinecap="round" fill="none" opacity="0.8" />
          </g>

          {/* Tilted Medical H2O2 3% Bottle Dripping onto Scratch */}
          <g transform="translate(88, 92) rotate(36)">
            <rect x="-20" y="-22" width="40" height="58" rx="8" fill="url(#medicalBottle)" stroke="#3b82f6" strokeWidth="2" />
            <rect x="-17" y="-8" width="34" height="32" rx="4" fill="#2563eb" />
            <text x="0" y="6" textAnchor="middle" fill="#ffffff" fontSize="9.5" fontWeight="800">
              H₂O₂
            </text>
            <text x="0" y="18" textAnchor="middle" fill="#bfdbfe" fontSize="8" fontWeight="700">
              3% Y TẾ
            </text>
            <path d="M-8 36 L8 36 L5 48 L-5 48 Z" fill="#cbd5e1" stroke="#64748b" strokeWidth="1.4" />
            <path d="M-3 48 L3 48 L1.5 57 L-1.5 57 Z" fill="#f8fafc" stroke="#64748b" strokeWidth="1.2" />
          </g>

          {/* Falling H2O2 Droplet & Dense White O2 Foam Bubbles when Applied */}
          {applied && (
            <g>
              <path d="M124 146 C119 156 129 156 124 146 Z" fill="#38bdf8" />
              <g fill="#ffffff" stroke="#7dd3fc" strokeWidth="1.3">
                {[
                  [116, 188, 7], [128, 184, 9], [142, 182, 10], [156, 185, 9], [168, 189, 7.5],
                  [122, 178, 6.5], [135, 174, 8], [149, 174, 8.5], [162, 179, 6.5],
                  [130, 192, 6], [144, 193, 7], [158, 192, 6],
                  [139, 166, 6], [152, 167, 5.5], [127, 169, 4.8],
                ].map(([cx, cy, r], i) => (
                  <circle key={i} cx={cx} cy={cy} r={r} />
                ))}
              </g>
              <g fill="#ffffff" stroke="#0284c7" strokeWidth="1">
                {[
                  [132, 156, 3.2], [145, 150, 3.8], [157, 158, 3], [141, 140, 2.8], [151, 144, 2.6],
                ].map(([cx, cy, r], i) => (
                  <circle
                    key={i}
                    className="lab-bubble-rise"
                    cx={cx}
                    cy={cy}
                    r={r}
                    style={{ animationDelay: `${i * 0.22}s` }}
                  />
                ))}
              </g>
              <rect x="150" y="96" width="154" height="44" rx="10" fill="#ffffff" stroke="#38bdf8" strokeWidth="1.5" />
              <text x="227" y="114" textAnchor="middle" fill="#0369a1" fontSize="10.8" fontWeight="800">
                Enzyme Catalase trong máu
              </text>
              <text x="227" y="130" textAnchor="middle" fill="#0f172a" fontSize="10.2" fontWeight="700">
                2H₂O₂ → 2H₂O + O₂↑ (bọt trắng)
              </text>
            </g>
          )}

          {/* RIGHT SIDE: BRIGHT CERAMIC TILE BENCH + CALM H2O2 PUDDLE */}
          <rect x="334" y="12" width="292" height="44" rx="11" fill="#ffffff" stroke="#cbd5e1" strokeWidth="1.5" />
          <text x="346" y="31" fill="#0369a1" fontSize="12.5" fontWeight="800">
            2. Mặt bàn gạch men sạch (Không xúc tác)
          </text>
          <text x="346" y="47" fill="#475569" fontSize="10.8" fontWeight="600">
            {applied ? 'Phân hủy rất chậm → Vũng nước trong, không bọt' : 'Chưa nhỏ dung dịch oxy già H₂O₂ 3%'}
          </text>

          {/* Perspective Glossy Ceramic Tile Countertop */}
          <g>
            <polygon points="338,162 622,162 632,248 328,248" fill="url(#ceramicSurface)" stroke="#94a3b8" strokeWidth="2" />
            <rect x="328" y="248" width="304" height="14" rx="3" fill="#cbd5e1" stroke="#94a3b8" strokeWidth="1.5" />
            <g stroke="#cbd5e1" strokeWidth="1.5">
              <line x1="333" y1="204" x2="627" y2="204" />
              <line x1="408" y1="162" x2="402" y2="248" />
              <line x1="480" y1="162" x2="480" y2="248" />
              <line x1="552" y1="162" x2="558" y2="248" />
            </g>
            <polygon points="354,166 404,166 382,244 342,244" fill="#ffffff" opacity="0.48" />
          </g>

          {/* Dropper Tip above Ceramic Tile */}
          <g transform="translate(480, 76)">
            <rect x="-8" y="0" width="16" height="22" rx="8" fill="#475569" />
            <path d="M-6 21 L6 21 L3 54 L-3 54 Z" fill="#ffffff" stroke="#64748b" strokeWidth="1.5" />
            <path d="M-4 34 L4 34 L2.2 52 L-2.2 52 Z" fill="#7dd3fc" opacity="0.7" />
          </g>

          {/* Calm Translucent Puddle (Zero Bubbles) */}
          {applied && (
            <g>
              <path d="M480 142 C475 152 485 152 480 142 Z" fill="#38bdf8" />
              <ellipse cx="480" cy="204" rx="64" ry="20" fill="url(#clearPuddle)" stroke="#38bdf8" strokeWidth="1.6" />
              <ellipse cx="464" cy="198" rx="18" ry="5" fill="#ffffff" opacity="0.72" />
              <rect x="382" y="218" width="196" height="24" rx="7" fill="#ffffff" fillOpacity="0.92" stroke="#cbd5e1" />
              <text x="480" y="234" textAnchor="middle" fill="#475569" fontSize="10.5" fontWeight="700">
                Nằm yên, không sủi bọt khí O₂
              </text>
            </g>
          )}
        </svg>
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setApplied(true)}
          className="flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-blue-700 cursor-pointer"
        >
          <Droplets className="h-3.5 w-3.5" />
          Nhỏ oxy già H₂O₂ (3%) lên cả 2 bên
        </button>
        <button
          type="button"
          onClick={() => setApplied(false)}
          className="flex items-center gap-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Đặt lại
        </button>
      </div>
    </div>
  );
}

/* =========================================================================
 * 9. CHỌN NỒI NẤU CANH CHUA — Daylight Stone Kitchen Counter + 3 DISTINCT COOKWARE
 * ========================================================================= */
function SourSoupCookwareSim() {
  const [poured, setPoured] = useState(false);

  return (
    <div className="space-y-3.5">
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-[#F8FAFC] shadow-xs">
        <svg viewBox="0 0 640 290" className="h-[280px] w-full">
          <defs>
            <linearGradient id="aluMetal" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#cbd5e1" />
              <stop offset="30%" stopColor="#f8fafc" />
              <stop offset="65%" stopColor="#e2e8f0" />
              <stop offset="100%" stopColor="#94a3b8" />
            </linearGradient>
            <linearGradient id="ironSkillet" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#334155" />
              <stop offset="45%" stopColor="#475569" />
              <stop offset="100%" stopColor="#1e293b" />
            </linearGradient>
            <linearGradient id="stoneBench" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#e2e8f0" />
              <stop offset="100%" stopColor="#cbd5e1" />
            </linearGradient>
          </defs>

          {/* Bright Subway-Tiled Kitchen Backsplash (full-bleed) */}
          <rect x="-160" y="0" width="960" height="202" fill="#f8fafc" />
          <g stroke="#e2e8f0" strokeWidth="1.2">
            <line x1="-160" y1="50" x2="800" y2="50" />
            <line x1="-160" y1="100" x2="800" y2="100" />
            <line x1="-160" y1="150" x2="800" y2="150" />
            {[-80, 0, 80, 160, 240, 320, 400, 480, 560, 640, 720].map((x) => (
              <line key={x} x1={x} y1="0" x2={x} y2="202" />
            ))}
          </g>

          {/* Light Stone Kitchen Countertop (full-bleed) */}
          <rect x="-160" y="202" width="960" height="88" fill="url(#stoneBench)" />
          <line x1="-160" y1="202" x2="800" y2="202" stroke="#94a3b8" strokeWidth="2" />

          {/* ====== 1. NỒI NHÔM (Al) — Tall Metallic Pot with 2 Loop Ear Handles ====== */}
          <g transform="translate(115, 198)">
            <ellipse cx="0" cy="14" rx="64" ry="11" fill="#64748b" opacity="0.28" />
            {/* 2 Curved Ear Loop Handles */}
            <path d="M-56 -56 C-78 -56 -78 -30 -56 -30" fill="none" stroke="#64748b" strokeWidth="6" strokeLinecap="round" />
            <path d="M56 -56 C78 -56 78 -30 56 -30" fill="none" stroke="#64748b" strokeWidth="6" strokeLinecap="round" />
            {/* Metallic Pot Body */}
            <path d="M-56 -76 L56 -76 L50 8 Q0 16 -50 8 Z" fill="url(#aluMetal)" stroke="#64748b" strokeWidth="2.2" />
            {/* Rolled Rim */}
            <ellipse cx="0" cy="-76" rx="58" ry="13" fill="#e2e8f0" stroke="#64748b" strokeWidth="2" />
            {/* Sour Soup + Corrosion Sheen + H2 Bubbles */}
            {poured ? (
              <>
                <ellipse cx="0" cy="-73" rx="52" ry="10" fill="#fb923c" />
                {/* Tarnish/corrosion patches on metal */}
                <path d="M-46 -40 Q0 -26 44 -42 L42 -12 Q0 -4 -42 -12 Z" fill="#64748b" opacity="0.28" />
                <g fill="#ffffff" stroke="#0284c7" strokeWidth="1.2">
                  {[-28, -10, 8, 26, -18, 16].map((bx, i) => (
                    <circle key={i} cx={bx} cy={-86 - (i % 3) * 14} r={3.5 + (i % 2) * 1.5} />
                  ))}
                </g>
              </>
            ) : (
              <ellipse cx="0" cy="-75" rx="52" ry="9" fill="#cbd5e1" />
            )}
            <text x="0" y="-128" textAnchor="middle" fill="#0f172a" fontSize="13" fontWeight="800">
              1. Nồi Nhôm (Al)
            </text>
            <rect x="-74" y="34" width="148" height="26" rx="8" fill={poured ? '#fef2f2' : '#ffffff'} stroke={poured ? '#fecaca' : '#cbd5e1'} />
            <text x="0" y="51" textAnchor="middle" fill={poured ? '#b91c1c' : '#64748b'} fontSize="11" fontWeight="700">
              {poured ? 'Bị ăn mòn + sủi bọt H₂!' : 'Kim loại đứng trước H'}
            </text>
          </g>

          {/* ====== 2. CHẢO SẮT / GANG (Fe) — Wide Shallow Dark Skillet with Long Handle ====== */}
          <g transform="translate(320, 202)">
            <ellipse cx="-10" cy="10" rx="68" ry="10" fill="#475569" opacity="0.3" />
            {/* Long Angled Iron Skillet Handle */}
            <path d="M46 -30 L108 -54 L112 -44 L50 -20 Z" fill="#1e293b" stroke="#0f172a" strokeWidth="1.5" />
            <circle cx="102" cy="-47" r="3" fill="#f8fafc" />
            {/* Wide Shallow Skillet Body */}
            <path d="M-68 -36 L52 -36 L40 4 Q-8 12 -56 4 Z" fill="url(#ironSkillet)" stroke="#0f172a" strokeWidth="2.2" />
            <ellipse cx="-8" cy="-36" rx="60" ry="13" fill="#334155" stroke="#0f172a" strokeWidth="2" />
            {poured ? (
              <>
                <ellipse cx="-8" cy="-34" rx="54" ry="10" fill="#ea580c" opacity="0.88" />
                {/* Rust/iron corrosion haze */}
                <ellipse cx="-8" cy="-34" rx="48" ry="8" fill="#9a3412" opacity="0.35" />
                <g fill="#ffffff" stroke="#ea580c" strokeWidth="1.2">
                  {[-34, -18, -2, 14, -24, 6].map((bx, i) => (
                    <circle key={i} cx={bx} cy={-48 - (i % 3) * 14} r={3.5 + (i % 2) * 1.5} />
                  ))}
                </g>
              </>
            ) : (
              <ellipse cx="-8" cy="-35" rx="54" ry="9" fill="#1e293b" />
            )}
            <text x="0" y="-132" textAnchor="middle" fill="#0f172a" fontSize="13" fontWeight="800">
              2. Chảo Sắt / Gang (Fe)
            </text>
            <rect x="-74" y="30" width="148" height="26" rx="8" fill={poured ? '#fef2f2' : '#ffffff'} stroke={poured ? '#fecaca' : '#cbd5e1'} />
            <text x="0" y="47" textAnchor="middle" fill={poured ? '#b91c1c' : '#64748b'} fontSize="11" fontWeight="700">
              {poured ? 'Bị ăn mòn + sủi bọt H₂!' : 'Kim loại đứng trước H'}
            </text>
          </g>

          {/* ====== 3. NỒI THỦY TINH CHỊU NHIỆT (Trần trong suốt rõ cà chua/dứa) ====== */}
          <g transform="translate(528, 198)">
            <ellipse cx="0" cy="14" rx="64" ry="11" fill="#64748b" opacity="0.22" />
            {/* Glass Side Handles */}
            <ellipse cx="-60" cy="-48" rx="10" ry="14" fill="none" stroke="#38bdf8" strokeWidth="4" opacity="0.7" />
            <ellipse cx="60" cy="-48" rx="10" ry="14" fill="none" stroke="#38bdf8" strokeWidth="4" opacity="0.7" />
            {/* Clear Heatproof Glass Pot */}
            <path d="M-54 -66 L54 -66 L48 8 Q0 16 -48 8 Z" fill="#e0f2fe" fillOpacity="0.45" stroke="#0284c7" strokeWidth="2.2" />
            {/* Visible Golden-Orange Sour Soup with Tomato & Pineapple Chunks! */}
            {poured && (
              <g>
                <path d="M-49 -44 L49 -44 L45 5 Q0 12 -45 5 Z" fill="#fb923c" opacity="0.82" />
                <ellipse cx="0" cy="-44" rx="49" ry="9" fill="#fdba74" />
                {/* Red Tomato Wedge */}
                <path d="M-24 -22 Q-12 -34 2 -22 Q-12 -14 -24 -22 Z" fill="#dc2626" />
                {/* Yellow Pineapple Chunk */}
                <polygon points="10,-28 28,-24 22,-10 8,-14" fill="#fde047" stroke="#eab308" strokeWidth="1" />
                {/* Green Herb Leaf */}
                <ellipse cx="-4" cy="-36" rx="9" ry="3.5" fill="#16a34a" />
              </g>
            )}
            {/* Specular Glass Highlight */}
            <rect x="-42" y="-58" width="8" height="58" rx="4" fill="#ffffff" opacity="0.65" />
            {/* Glass Lid Knob & Dome */}
            <path d="M-54 -66 Q0 -96 54 -66 Z" fill="#e0f2fe" fillOpacity="0.52" stroke="#0284c7" strokeWidth="2" />
            <circle cx="0" cy="-86" r="7" fill="#bae6fd" stroke="#0284c7" strokeWidth="2" />

            <text x="0" y="-128" textAnchor="middle" fill="#0f172a" fontSize="13" fontWeight="800">
              3. Nồi Thủy tinh / Gốm sứ
            </text>
            <rect x="-76" y="34" width="152" height="26" rx="8" fill={poured ? '#f0fdf4' : '#ffffff'} stroke={poured ? '#bbf7d0' : '#cbd5e1'} />
            <text x="0" y="51" textAnchor="middle" fill={poured ? '#15803d' : '#64748b'} fontSize="11" fontWeight="700">
              {poured ? 'Không PƯ — An toàn, giữ vị!' : 'Trơ với acid loãng'}
            </text>
          </g>
        </svg>
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setPoured(true)}
          className="flex items-center gap-1.5 rounded-xl bg-orange-600 px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-orange-700 cursor-pointer"
        >
          <Droplets className="h-3.5 w-3.5" />
          Đổ canh chua / giấm ăn vào cả 3 đồ nấu
        </button>
        <button
          type="button"
          onClick={() => setPoured(false)}
          className="flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Đặt lại
        </button>
      </div>
    </div>
  );
}

/* =========================================================================
 * 10. TÁCH DẦU LOANG & CỘT LỌC NƯỚC SINH HOẠT — Daylight Lab SVG
 * ========================================================================= */
function OilAndFilterSim() {
  const [subTab, setSubTab] = useState<'oil' | 'filter'>('oil');
  const [valveOpened, setValveOpened] = useState(false);
  const [filtered, setFiltered] = useState(false);

  return (
    <div className="space-y-3.5">
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setSubTab('oil')}
          className={`rounded-lg border px-3 py-1.5 text-xs font-bold cursor-pointer ${
            subTab === 'oil'
              ? 'border-orange-600 bg-orange-600 text-white'
              : 'border-slate-200 bg-white text-slate-700'
          }`}
        >
          1. Phễu chiết tách Dầu – Nước
        </button>
        <button
          type="button"
          onClick={() => setSubTab('filter')}
          className={`rounded-lg border px-3 py-1.5 text-xs font-bold cursor-pointer ${
            subTab === 'filter'
              ? 'border-blue-600 bg-blue-600 text-white'
              : 'border-slate-200 bg-white text-slate-700'
          }`}
        >
          2. Cột lọc nước nhiều tầng
        </button>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-[#F8FAFC] shadow-xs">
        {subTab === 'oil' ? (
          <svg viewBox="0 0 640 275" className="h-[265px] w-full">
            <rect x="0" y="0" width="640" height="228" fill="#f1f5f9" />
            <rect x="0" y="228" width="640" height="47" fill="#e2e8f0" />
            {/* Ring Stand */}
            <rect x="210" y="220" width="140" height="10" rx="4" fill="#475569" />
            <rect x="225" y="26" width="8" height="196" fill="#64748b" />
            <line x1="233" y1="86" x2="288" y2="86" stroke="#475569" strokeWidth="5" />
            {/* Pear-Shaped Glass Separatory Funnel */}
            <polygon points="274,34 386,34 342,140 318,140" fill="#ffffff" stroke="#64748b" strokeWidth="2.5" />
            {/* Floating Golden Oil Layer */}
            <polygon points="286,56 374,56 360,88 300,88" fill="#eab308" opacity="0.9" />
            {/* Bottom Water Layer */}
            {!valveOpened && (
              <polygon points="300,88 360,88 340,136 320,136" fill="#38bdf8" opacity="0.82" />
            )}
            {/* Stopcock Valve */}
            <rect x="314" y="142" width="32" height="11" rx="4" fill={valveOpened ? '#16a34a' : '#dc2626'} />
            {/* Receiving Glass Beaker */}
            <rect x="282" y="170" width="96" height="60" rx="6" fill="#ffffff" stroke="#64748b" strokeWidth="2.5" />
            {valveOpened && (
              <rect x="286" y="190" width="88" height="36" rx="4" fill="#38bdf8" opacity="0.82" />
            )}
            <rect x="18" y="16" width="232" height="58" rx="12" fill="#ffffff" stroke="#cbd5e1" />
            <text x="32" y="38" fill="#a16207" fontSize="12.5" fontWeight="800">
              Dầu ăn (0.85 g/cm³) nổi trên
            </text>
            <text x="32" y="58" fill="#0369a1" fontSize="11.5" fontWeight="600">
              {valveOpened ? 'Đã xả lớp nước riêng xuống cốc!' : 'Nước (1.0 g/cm³) chìm ở đáy phễu'}
            </text>
          </svg>
        ) : (
          <svg viewBox="0 0 640 275" className="h-[265px] w-full">
            <rect x="0" y="0" width="640" height="228" fill="#f1f5f9" />
            <rect x="0" y="228" width="640" height="47" fill="#e2e8f0" />
            {/* Multi-Layer Transparent Filter Column */}
            <rect x="255" y="24" width="130" height="142" rx="10" fill="#ffffff" stroke="#64748b" strokeWidth="2.5" />
            <rect x="260" y="30" width="120" height="28" fill="#92400e" opacity="0.78" />
            <rect x="260" y="60" width="120" height="28" fill="#94a3b8" />
            <rect x="260" y="90" width="120" height="28" fill="#fde68a" />
            <rect x="260" y="120" width="120" height="28" fill="#334155" />
            {/* Receiving Clean Water Beaker */}
            <rect x="268" y="178" width="104" height="52" rx="6" fill="#ffffff" stroke="#64748b" strokeWidth="2.5" />
            {filtered && (
              <rect x="272" y="194" width="96" height="32" rx="4" fill="#38bdf8" opacity="0.82" />
            )}
            <rect x="18" y="24" width="210" height="114" rx="12" fill="#ffffff" stroke="#cbd5e1" />
            <text x="32" y="48" fill="#92400e" fontSize="12" fontWeight="700">1. Nước đục (cát, bùn)</text>
            <text x="32" y="74" fill="#475569" fontSize="12" fontWeight="700">2. Tầng sỏi giữ rác lớn</text>
            <text x="32" y="100" fill="#a16207" fontSize="12" fontWeight="700">3. Tầng cát mịn giữ bùn</text>
            <text x="32" y="126" fill="#1e293b" fontSize="12" fontWeight="700">4. Than hoạt tính khử mùi</text>
            <rect x="404" y="182" width="192" height="42" rx="10" fill={filtered ? '#f0fdf4' : '#ffffff'} stroke={filtered ? '#bbf7d0' : '#cbd5e1'} />
            <text x="500" y="208" textAnchor="middle" fill={filtered ? '#15803d' : '#64748b'} fontSize="12.5" fontWeight="800">
              {filtered ? 'Thu được nước trong!' : 'Chưa đổ nước đục'}
            </text>
          </svg>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        {subTab === 'oil' ? (
          <>
            <button
              type="button"
              onClick={() => setValveOpened(true)}
              className="rounded-xl bg-orange-600 px-4 py-2 text-xs font-bold text-white hover:bg-orange-700 cursor-pointer"
            >
              Mở van phễu chiết tách nước
            </button>
            <button
              type="button"
              onClick={() => setValveOpened(false)}
              className="flex items-center gap-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Đặt lại
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={() => setFiltered(true)}
              className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700 cursor-pointer"
            >
              Đổ nước đục qua cột lọc
            </button>
            <button
              type="button"
              onClick={() => setFiltered(false)}
              className="flex items-center gap-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Đặt lại
            </button>
          </>
        )}
      </div>
    </div>
  );
}

function renderScenarioCanvas(
  id: RealWorldScenarioId,
  guidedStep: GuidedStep,
  onChallengeComplete: () => void
) {
  switch (id) {
    case 'soil_liming':
      return <SoilLimingSim guidedStep={guidedStep} onChallengeComplete={onChallengeComplete} />;
    case 'kettle_descaling_acid_rain':
      return <KettleAcidRainSim />;
    case 'baking_fire_extinguisher':
      return <BakingAndFireSim />;
    case 'rust_removal':
      return <RustRemovalSim />;
    case 'bordeaux_fungicide':
      return <BordeauxSim />;
    case 'silver_mirror_thermos':
      return <SilverMirrorSim guidedStep={guidedStep} onChallengeComplete={onChallengeComplete} />;
    case 'starch_food_test':
      return <StarchFoodSim />;
    case 'wound_h2o2_catalase':
      return <WoundH2O2Sim guidedStep={guidedStep} onChallengeComplete={onChallengeComplete} />;
    case 'sour_soup_cookware':
      return <SourSoupCookwareSim />;
    case 'oil_water_filtration':
      return <OilAndFilterSim />;
  }
}

/* =========================================================================
 * KHUÔN TƯƠNG TÁC ĐỘNG CHO BÀI ỨNG DỤNG THỰC TẾ TỪ ADMIN CMS (3 khuôn)
 * ========================================================================= */
function DynamicCmsLessonSim({
  lesson,
  guidedStep,
  onChallengeComplete,
}: {
  lesson: DynamicRealWorldLesson;
  guidedStep: GuidedStep;
  onChallengeComplete: () => void;
}) {
  const cfg = lesson.template_config ?? {};
  const [compared, setCompared] = useState(false);
  const [sliderVal, setSliderVal] = useState<number>(Number(cfg.min ?? 0));
  const [selectedQuiz, setSelectedQuiz] = useState<'a' | 'b' | null>(null);

  useEffect(() => {
    if (guidedStep === 2) {
      setCompared(true);
      setSliderVal(Math.round((Number(cfg.min ?? 0) + Number(cfg.max ?? 100)) * 0.7));
    } else if (guidedStep === 1 || guidedStep === 3) {
      setCompared(false);
      setSliderVal(Number(cfg.min ?? 0));
      setSelectedQuiz(null);
    }
  }, [guidedStep, cfg.min, cfg.max]);

  return (
    <div className="space-y-3.5">
      {lesson.image_url && (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 p-3 text-center">
          <img
            src={lesson.image_url}
            alt={lesson.title}
            className="mx-auto max-h-[260px] rounded-xl object-contain"
          />
        </div>
      )}

      {lesson.template_type === 'compare_two' && (
        <div className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <p className="text-xs font-extrabold text-slate-800">
                {String(cfg.leftLabel || 'Trạng thái A (Ban đầu)')}
              </p>
              <p className="mt-1.5 text-xs text-slate-600">
                {compared
                  ? String(cfg.leftResult || 'Quan sát đối chứng ban đầu')
                  : 'Bấm nút bên dưới để chạy thí nghiệm so sánh'}
              </p>
            </div>
            <div
              className={`rounded-xl border p-4 transition-colors ${
                compared
                  ? 'border-emerald-300 bg-emerald-50/70'
                  : 'border-slate-200 bg-slate-50'
              }`}
            >
              <p className="text-xs font-extrabold text-emerald-900">
                {String(cfg.rightLabel || 'Trạng thái B (Sau tác động)')}
              </p>
              <p className="mt-1.5 text-xs text-slate-700">
                {compared
                  ? String(cfg.rightResult || 'Hiện tượng xảy ra rõ rệt!')
                  : 'Chưa kích hoạt tác động'}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setCompared(true);
                if (guidedStep === 3) onChallengeComplete();
              }}
              className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700 cursor-pointer"
            >
              Thực hiện so sánh 2 trường hợp
            </button>
            <button
              type="button"
              onClick={() => setCompared(false)}
              className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 cursor-pointer"
            >
              Đặt lại
            </button>
          </div>
        </div>
      )}

      {lesson.template_type === 'slider_step' && (
        <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
          <div className="flex items-center justify-between text-xs font-bold text-slate-800">
            <span>{String(cfg.sliderLabel || 'Mức điều chỉnh')}</span>
            <span className="font-mono text-blue-700">
              {sliderVal} {String(cfg.unit || '%')}
            </span>
          </div>
          <input
            type="range"
            min={Number(cfg.min ?? 0)}
            max={Number(cfg.max ?? 100)}
            value={sliderVal}
            onChange={(e) => {
              const v = Number(e.target.value);
              setSliderVal(v);
              if (guidedStep === 3 && v >= Number(cfg.max ?? 100) * 0.5) {
                onChallengeComplete();
              }
            }}
            className="w-full accent-blue-600"
          />
        </div>
      )}

      {lesson.template_type === 'quiz_visual' && (
        <div className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50 p-4">
          <p className="text-xs font-extrabold text-slate-900">
            {String(cfg.question || 'Chọn nhận định đúng cho tình huống trên:')}
          </p>
          <div className="grid gap-2 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => {
                setSelectedQuiz('a');
                if (guidedStep === 3) onChallengeComplete();
              }}
              className={`rounded-xl border px-3 py-2.5 text-left text-xs font-semibold cursor-pointer ${
                selectedQuiz === 'a'
                  ? 'border-emerald-500 bg-emerald-50 text-emerald-900'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
              }`}
            >
              A. {String(cfg.correctOption || 'Đáp án đúng theo bản chất khoa học')}
            </button>
            <button
              type="button"
              onClick={() => setSelectedQuiz('b')}
              className={`rounded-xl border px-3 py-2.5 text-left text-xs font-semibold cursor-pointer ${
                selectedQuiz === 'b'
                  ? 'border-rose-400 bg-rose-50 text-rose-900'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
              }`}
            >
              B. {String(cfg.distractorOption || 'Đáp án nhiễu cần phân biệt')}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

type UnifiedScenarioRef =
  | { subject: 'chemistry'; id: RealWorldScenarioId; grade: 6 | 7 | 8 | 9; titleVi: string; shortTitleVi: string; gradeRef: string; isDynamic?: false }
  | { subject: 'physics'; id: PhysicsRealWorldScenarioId; grade: 6 | 7 | 8 | 9; titleVi: string; shortTitleVi: string; gradeRef: string; isDynamic?: false }
  | { subject: 'chemistry' | 'physics'; id: string; grade: 6 | 7 | 8 | 9; titleVi: string; shortTitleVi: string; gradeRef: string; isDynamic: true; dynamicLesson: DynamicRealWorldLesson };

function extractGradeFromRef(gradeRef: string): 6 | 7 | 8 | 9 {
  if (gradeRef.includes('KHTN 6')) return 6;
  if (gradeRef.includes('KHTN 7')) return 7;
  if (gradeRef.includes('KHTN 9')) return 9;
  return 8;
}

const ALL_UNIFIED_SCENARIOS: UnifiedScenarioRef[] = [
  ...REAL_WORLD_SCENARIO_LIST.map((sc) => ({
    subject: 'chemistry' as const,
    id: sc.id,
    grade: extractGradeFromRef(sc.gradeRef),
    titleVi: sc.titleVi,
    shortTitleVi: sc.shortTitleVi,
    gradeRef: sc.gradeRef,
  })),
  ...PHYSICS_REAL_WORLD_LIST.map((sc) => ({
    subject: 'physics' as const,
    id: sc.id,
    grade: sc.grade,
    titleVi: sc.titleVi,
    shortTitleVi: sc.shortTitleVi,
    gradeRef: sc.gradeRef,
  })),
];

export function RealWorldHub({
  sourceSubject,
  match,
  hasActiveLabMixture,
  activePhysicsLabId,
  dynamicLessons = [],
  onTrySuggestedPair,
  onBackToLab,
}: RealWorldHubProps) {
  const physicsMatch = useMemo(
    () => resolvePhysicsRealWorldMatch(activePhysicsLabId),
    [activePhysicsLabId]
  );

  const [subjectFilter, setSubjectFilter] = useState<'all' | 'chemistry' | 'physics'>(
    sourceSubject === 'physics' ? 'physics' : 'all'
  );
  const [gradeFilter, setGradeFilter] = useState<0 | 6 | 7 | 8 | 9>(0);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRef, setSelectedRef] = useState<
    | { subject: 'chemistry'; id: RealWorldScenarioId; isDynamic?: false }
    | { subject: 'physics'; id: PhysicsRealWorldScenarioId; isDynamic?: false }
    | { subject: 'chemistry' | 'physics'; id: string; isDynamic: true }
  >(() =>
    sourceSubject === 'physics'
      ? { subject: 'physics', id: physicsMatch.scenario.id }
      : { subject: 'chemistry', id: match.scenario?.id ?? 'soil_liming' }
  );
  const [manualOverride, setManualOverride] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [guidedStep, setGuidedStep] = useState<GuidedStep>(0);
  const [guidedPlaying, setGuidedPlaying] = useState(false);
  const [challengeDone, setChallengeDone] = useState(false);
  const [sgkModalFigure, setSgkModalFigure] = useState<SgkFigureEntry | null>(null);

  const allScenarios: UnifiedScenarioRef[] = useMemo(() => {
    const dynRefs: UnifiedScenarioRef[] = dynamicLessons.map((dl) => ({
      subject: dl.subject,
      id: dl.id,
      grade: dl.grade,
      titleVi: dl.title,
      shortTitleVi: dl.title,
      gradeRef: dl.subtitle || dl.sgk_page_label || `KHTN ${dl.grade} • CMS`,
      isDynamic: true,
      dynamicLesson: dl,
    }));
    return [...ALL_UNIFIED_SCENARIOS, ...dynRefs];
  }, [dynamicLessons]);

  const handleChallengeComplete = useCallback(() => {
    setChallengeDone(true);
  }, []);

  // Reset guided lesson player when switching scenarios
  useEffect(() => {
    setGuidedStep(0);
    setGuidedPlaying(false);
    setChallengeDone(false);
  }, [selectedRef.subject, selectedRef.id]);

  // Sync cleanly when entering from Chemistry or Physics lab
  useEffect(() => {
    if (sourceSubject === 'physics') {
      setSelectedRef({ subject: 'physics', id: physicsMatch.scenario.id });
      setSubjectFilter('physics');
      setManualOverride(false);
    } else {
      setSelectedRef({ subject: 'chemistry', id: match.scenario?.id ?? 'soil_liming' });
      setManualOverride(false);
    }
  }, [sourceSubject, physicsMatch.scenario.id, match.scenario?.id, match.studentMixtureSummaryVi]);

  const filteredScenarios = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allScenarios.filter((sc) => {
      if (subjectFilter !== 'all' && sc.subject !== subjectFilter) return false;
      if (gradeFilter !== 0 && sc.grade !== gradeFilter) return false;
      if (!q) return true;
      return (
        sc.titleVi.toLowerCase().includes(q) ||
        sc.shortTitleVi.toLowerCase().includes(q) ||
        sc.gradeRef.toLowerCase().includes(q)
      );
    });
  }, [allScenarios, subjectFilter, gradeFilter, searchQuery]);

  // Khi học sinh lọc theo Lớp (6/7/8/9) hoặc Phân môn: tự động chọn bài đầu tiên nếu bài hiện tại không nằm trong danh sách lọc -> KHÔNG BAO GIỜ trống cột phải!
  useEffect(() => {
    if (filteredScenarios.length === 0) return;
    const stillVisible = filteredScenarios.some(
      (sc) => sc.subject === selectedRef.subject && sc.id === selectedRef.id
    );
    if (!stillVisible) {
      const first = filteredScenarios[0];
      if (first.isDynamic) {
        setSelectedRef({ subject: first.subject, id: first.id, isDynamic: true });
      } else if (first.subject === 'chemistry') {
        setSelectedRef({ subject: 'chemistry', id: first.id });
      } else {
        setSelectedRef({ subject: 'physics', id: first.id });
      }
      setManualOverride(true);
    }
  }, [filteredScenarios, selectedRef.subject, selectedRef.id]);

  const activeDynamicLesson = selectedRef.isDynamic
    ? dynamicLessons.find((dl) => dl.id === selectedRef.id) ?? null
    : null;
  const activeChemScenario =
    !selectedRef.isDynamic && selectedRef.subject === 'chemistry'
      ? REAL_WORLD_SCENARIOS[selectedRef.id]
      : null;
  const activePhysScenario =
    !selectedRef.isDynamic && selectedRef.subject === 'physics'
      ? PHYSICS_REAL_WORLD_SCENARIOS[selectedRef.id]
      : null;
  const activeSgkFigure = useMemo(
    () => findSgkFigureForKey(selectedRef.id),
    [selectedRef.id]
  );

  // CHỈ hiện badge liên kết khi đúng kịch bản khớp với thí nghiệm đang mở bên Hóa hoặc Lý!
  const isViewingMatchedChemExperiment =
    sourceSubject === 'chemistry' &&
    hasActiveLabMixture &&
    !manualOverride &&
    !match.isOutOfScope &&
    selectedRef.subject === 'chemistry' &&
    Boolean(match.scenario && selectedRef.id === match.scenario.id);

  const isViewingMatchedPhysExperiment =
    sourceSubject === 'physics' &&
    !manualOverride &&
    selectedRef.subject === 'physics' &&
    selectedRef.id === physicsMatch.scenario.id;

  const sidebarContent = (
    <>
      <div className="shrink-0 border-b border-slate-200 px-4 py-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
              <Compass className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-extrabold text-slate-900">Ứng dụng Thực tế</h2>
              <p className="text-[11px] text-slate-500">20 bài KHTN 6–9 • 10 Hóa + 10 Lý</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onBackToLab}
            className="hidden items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer lg:flex"
          >
            <ArrowLeft className="h-3 w-3" />
            Về Lab 3D
          </button>
          <button
            type="button"
            onClick={() => setMobileDrawerOpen(false)}
            aria-label="Đóng danh sách bài"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 cursor-pointer lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Search Box */}
        <div className="relative mt-3">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Tìm bài (vd: vôi, tàu ngầm, CB, đâm cá)..."
            className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-3 text-xs text-slate-900 placeholder-slate-400 outline-none focus:border-emerald-500 focus:bg-white focus:ring-2 focus:ring-emerald-100"
          />
        </div>

        {/* Subject Filter Pills */}
        <div className="mt-2.5 flex flex-wrap gap-1">
          {(
            [
              { id: 'all', label: 'Tất cả (20)' },
              { id: 'chemistry', label: 'Hóa học (10)' },
              { id: 'physics', label: 'Vật lí (10)' },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setSubjectFilter(f.id)}
              className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                subjectFilter === f.id
                  ? f.id === 'physics'
                    ? 'bg-orange-600 text-white'
                    : f.id === 'chemistry'
                      ? 'bg-blue-600 text-white'
                      : 'bg-emerald-600 text-white'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        {/* Grade Filter Chips */}
        <div className="mt-1.5 flex flex-wrap gap-1">
          {([0, 6, 7, 8, 9] as const).map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => setGradeFilter(g)}
              className={`rounded-md px-2 py-0.5 text-[10.5px] font-semibold cursor-pointer ${
                gradeFilter === g
                  ? 'bg-slate-800 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {g === 0 ? 'Mọi lớp' : `Lớp ${g}`}
            </button>
          ))}
        </div>
      </div>

      {/* Clean Vertical Scenario List */}
      <div className="flex-1 space-y-1 overflow-y-auto p-2.5">
        {filteredScenarios.map((sc, idx) => {
          const isSelected =
            selectedRef.subject === sc.subject &&
            selectedRef.id === sc.id &&
            !(sourceSubject === 'chemistry' && match.isOutOfScope && !manualOverride);
          const isChemMatch =
            hasActiveLabMixture &&
            !match.isOutOfScope &&
            sc.subject === 'chemistry' &&
            match.scenario?.id === sc.id;
          const isPhysMatch =
            sc.subject === 'physics' && physicsMatch.scenario.id === sc.id;

          return (
            <button
              key={`${sc.subject}_${sc.id}`}
              type="button"
              onClick={() => {
                if (sc.isDynamic) {
                  setSelectedRef({ subject: sc.subject, id: sc.id, isDynamic: true });
                  setManualOverride(true);
                } else if (sc.subject === 'chemistry') {
                  setSelectedRef({ subject: 'chemistry', id: sc.id });
                  setManualOverride(
                    !(sourceSubject === 'chemistry' && sc.id === match.scenario?.id)
                  );
                } else {
                  setSelectedRef({ subject: 'physics', id: sc.id });
                  setManualOverride(
                    !(sourceSubject === 'physics' && sc.id === physicsMatch.scenario.id)
                  );
                }
                setMobileDrawerOpen(false);
              }}
              className={`flex w-full items-start gap-2.5 rounded-xl border px-3 py-2.5 text-left transition-all cursor-pointer ${
                isSelected
                  ? sc.subject === 'physics'
                    ? 'border-orange-500 bg-orange-50/90 shadow-2xs'
                    : 'border-emerald-500 bg-emerald-50/90 shadow-2xs'
                  : 'border-transparent bg-white hover:border-slate-200 hover:bg-slate-50'
              }`}
            >
              <span
                className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-[10.5px] font-bold ${
                  isSelected
                    ? sc.subject === 'physics'
                      ? 'bg-orange-600 text-white'
                      : 'bg-emerald-600 text-white'
                    : sc.subject === 'physics'
                      ? 'bg-orange-100 text-orange-800'
                      : 'bg-blue-100 text-blue-800'
                }`}
              >
                {idx + 1}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-1.5">
                  <p className="truncate text-xs font-bold text-slate-900">
                    {sc.shortTitleVi}
                  </p>
                  {isChemMatch && (
                    <span className="shrink-0 rounded-full bg-blue-100 px-1.5 py-0.5 text-[9.5px] font-bold text-blue-700">
                      Vừa pha
                    </span>
                  )}
                  {isPhysMatch && sourceSubject === 'physics' && (
                    <span className="shrink-0 rounded-full bg-orange-100 px-1.5 py-0.5 text-[9.5px] font-bold text-orange-700">
                      Đang mở
                    </span>
                  )}
                </div>
                <p className="mt-0.5 flex items-center gap-1 truncate text-[10.5px] text-slate-500">
                  {sc.subject === 'physics' ? (
                    <Atom className="h-3 w-3 shrink-0 text-orange-500" />
                  ) : (
                    <FlaskConical className="h-3 w-3 shrink-0 text-blue-500" />
                  )}
                  <span className="truncate">{sc.gradeRef}</span>
                </p>
              </div>
            </button>
          );
        })}
      </div>
    </>
  );

  return (
    <div className="relative flex h-full w-full min-h-0 flex-1 overflow-hidden bg-[#F6F8FB] text-slate-900">
      {/* DESKTOP (>= 1024px) FIXED LEFT SIDEBAR */}
      <aside className="hidden h-full w-[300px] shrink-0 flex-col overflow-hidden border-r border-slate-200 bg-white lg:flex">
        {sidebarContent}
      </aside>

      {/* MOBILE / TABLET (< 1024px) SLIDE-OVER DRAWER */}
      {mobileDrawerOpen && (
        <div
          data-testid="realworld-mobile-drawer"
          className="fixed inset-0 z-50 flex lg:hidden"
        >
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-[2px]"
            onClick={() => setMobileDrawerOpen(false)}
          />
          <aside className="relative z-10 flex h-full w-[86vw] max-w-[330px] flex-col overflow-hidden bg-white shadow-2xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* RIGHT MAIN STAGE: Full width on Mobile/Tablet, flex-1 min-w-0 on Desktop */}
      <section className="flex-1 min-w-0 overflow-y-auto overflow-x-hidden p-3 sm:p-5 lg:p-6 [@media(max-height:520px)]:p-2">
        <div className="mx-auto w-full max-w-4xl space-y-3.5 sm:space-y-4 [@media(max-height:520px)]:space-y-1.5">
          {/* Mobile / Tablet Top Trigger Bar (< 1024px) */}
          <div className="flex items-center justify-between gap-2 lg:hidden">
            <button
              type="button"
              data-testid="mobile-lessons-drawer-btn"
              onClick={() => setMobileDrawerOpen(true)}
              className="flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-white px-3.5 py-2 text-xs font-bold text-emerald-800 shadow-xs hover:bg-emerald-50 cursor-pointer [@media(max-height:520px)]:px-2.5 [@media(max-height:520px)]:py-1 [@media(max-height:520px)]:text-[11px]"
            >
              <Menu className="h-3.5 w-3.5 text-emerald-600" />
              <span>Danh sách 20 bài (Lọc)</span>
            </button>
            <button
              type="button"
              onClick={onBackToLab}
              className="flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-xs hover:bg-slate-50 cursor-pointer [@media(max-height:520px)]:px-2.5 [@media(max-height:520px)]:py-1 [@media(max-height:520px)]:text-[11px]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Về Lab 3D</span>
            </button>
          </div>
          {sourceSubject === 'chemistry' && match.isOutOfScope && !manualOverride ? (
            <div className="space-y-4 rounded-2xl border border-amber-200 bg-white p-6 shadow-sm">
              <div className="flex items-start gap-3">
                <AlertTriangle className="mt-0.5 h-6 w-6 shrink-0 text-amber-600" />
                <div>
                  <h3 className="text-base font-extrabold text-slate-900">
                    Tổ hợp ngoài phạm vi kiểm chứng (Tầng 3)
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    {match.outOfScopeMessageVi}
                  </p>
                </div>
              </div>
              <div className="grid gap-2.5 sm:grid-cols-2">
                {match.suggestedPairs?.map((sug) => (
                  <button
                    key={sug.labelVi}
                    type="button"
                    onClick={() => {
                      onTrySuggestedPair(sug.chemicalIds);
                      setSelectedRef({ subject: 'chemistry', id: sug.scenarioId });
                      setManualOverride(false);
                    }}
                    className="flex items-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-left text-xs font-bold text-blue-900 hover:bg-blue-100 cursor-pointer"
                  >
                    <FlaskConical className="h-4 w-4 shrink-0 text-blue-600" />
                    <span>{sug.labelVi}</span>
                  </button>
                ))}
              </div>
            </div>
          ) : activeDynamicLesson ? (
            <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 pb-3">
                <div>
                  <h1 className="text-lg font-extrabold tracking-tight text-slate-900">
                    {activeDynamicLesson.title}
                  </h1>
                  <p className="mt-1 flex flex-wrap items-center gap-1.5 text-xs font-semibold text-blue-700">
                    <BookOpen className="h-3.5 w-3.5 shrink-0" />
                    <span>{activeDynamicLesson.subtitle || activeDynamicLesson.sgk_page_label}</span>
                    {activeDynamicLesson.formula_badge && (
                      <>
                        <span className="text-slate-300">•</span>
                        <span className="break-words font-mono text-slate-700">
                          {activeDynamicLesson.formula_badge}
                        </span>
                      </>
                    )}
                  </p>
                </div>
              </div>

              {(activeDynamicLesson.narration_steps?.step1 ||
                activeDynamicLesson.narration_steps?.step2) && (
                <GuidedLessonPlayer
                  scenarioId={activeDynamicLesson.id}
                  step={guidedStep}
                  playing={guidedPlaying}
                  challengeDone={challengeDone}
                  customScript={{
                    step1IntroVi: activeDynamicLesson.narration_steps.step1 || activeDynamicLesson.title,
                    step2MechanismVi:
                      activeDynamicLesson.narration_steps.step2 || activeDynamicLesson.mechanism_text,
                    step3ChallengeVi:
                      activeDynamicLesson.narration_steps.step3 ||
                      'Em hãy thao tác trên phần mô phỏng bên dưới để kiểm chứng!',
                  }}
                  onChangeStep={setGuidedStep}
                  onChangePlaying={setGuidedPlaying}
                  onRestart={() => setChallengeDone(false)}
                />
              )}

              <DynamicCmsLessonSim
                lesson={activeDynamicLesson}
                guidedStep={guidedStep}
                onChallengeComplete={handleChallengeComplete}
              />

              <div className="grid gap-3 pt-1 sm:grid-cols-2">
                <div className="rounded-xl border border-blue-200 bg-blue-50/60 p-3.5 text-xs leading-relaxed text-slate-800">
                  <p className="flex items-center gap-1.5 font-bold text-blue-900">
                    <CheckCircle2 className="h-4 w-4 text-blue-600" />
                    Cơ chế khoa học
                  </p>
                  <p className="mt-1.5">{activeDynamicLesson.mechanism_text}</p>
                </div>
                <div className="rounded-xl border border-amber-200 bg-amber-50/75 p-3.5 text-xs leading-relaxed text-amber-950">
                  <p className="flex items-center gap-1.5 font-bold text-amber-900">
                    <ShieldCheck className="h-4 w-4 text-amber-600" />
                    An toàn trong đời sống
                  </p>
                  <p className="mt-1.5">{activeDynamicLesson.safety_text}</p>
                </div>
              </div>
            </div>
          ) : activeChemScenario ? (
            <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm sm:p-5 [@media(max-height:520px)]:space-y-2 [@media(max-height:520px)]:p-2.5">
              {isViewingMatchedChemExperiment && (
                <div
                  data-testid="linked-lab-badge"
                  className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-800 [@media(max-height:520px)]:hidden"
                >
                  <Link2 className="h-3.5 w-3.5 text-blue-600" />
                  <span>Liên kết từ thí nghiệm vừa pha: {match.studentMixtureSummaryVi}</span>
                </div>
              )}

              {isViewingMatchedChemExperiment && match.safetyLockBannerVi && (
                <div
                  data-testid="real-world-safety-lock"
                  className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs leading-relaxed text-rose-900 [@media(max-height:520px)]:p-2"
                >
                  <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
                  <div>
                    <p className="font-extrabold text-rose-800">LƯU Ý AN TOÀN KHOA HỌC THỰC TẾ</p>
                    <p className="mt-0.5">{match.safetyLockBannerVi}</p>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 [@media(max-height:520px)]:pb-1.5">
                <div className="min-w-0 flex-1">
                  <h1 className="text-lg font-extrabold tracking-tight text-slate-900 [@media(max-height:520px)]:text-sm">
                    {activeChemScenario.titleVi}
                  </h1>
                  <p className="mt-1 flex flex-wrap items-center gap-1.5 text-xs font-semibold text-blue-700 [@media(max-height:520px)]:mt-0.5 [@media(max-height:520px)]:text-[11px]">
                    <BookOpen className="h-3.5 w-3.5 shrink-0" />
                    <span>{activeChemScenario.gradeRef}</span>
                    <span className="text-slate-300">•</span>
                    <span className="break-words font-mono text-slate-700">
                      {activeChemScenario.realWorldEquationDisplay}
                    </span>
                  </p>
                </div>
                {activeSgkFigure && (
                  <button
                    type="button"
                    data-testid="realworld-sgk-figure-btn"
                    onClick={() => setSgkModalFigure(activeSgkFigure)}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-bold text-blue-800 hover:bg-blue-100 cursor-pointer [@media(max-height:520px)]:px-2 [@media(max-height:520px)]:py-1 [@media(max-height:520px)]:text-[11px]"
                  >
                    <BookOpen className="h-3.5 w-3.5 text-blue-600" />
                    <span>Xem hình SGK (tr. {activeSgkFigure.printed_page})</span>
                  </button>
                )}
              </div>

              <GuidedLessonPlayer
                scenarioId={activeChemScenario.id}
                step={guidedStep}
                playing={guidedPlaying}
                challengeDone={challengeDone}
                onChangeStep={setGuidedStep}
                onChangePlaying={setGuidedPlaying}
                onRestart={() => setChallengeDone(false)}
              />

              {renderScenarioCanvas(activeChemScenario.id, guidedStep, handleChallengeComplete)}

              <div className="grid gap-3 pt-1 sm:grid-cols-2">
                <div className="rounded-xl border border-blue-200 bg-blue-50/60 p-3.5 text-xs leading-relaxed text-slate-800">
                  <p className="flex items-center gap-1.5 font-bold text-blue-900">
                    <CheckCircle2 className="h-4 w-4 text-blue-600" />
                    Cơ chế khoa học
                  </p>
                  <p className="mt-1.5">{activeChemScenario.summaryVi}</p>
                </div>
                <div className="rounded-xl border border-amber-200 bg-amber-50/75 p-3.5 text-xs leading-relaxed text-amber-950">
                  <p className="flex items-center gap-1.5 font-bold text-amber-900">
                    <ShieldCheck className="h-4 w-4 text-amber-600" />
                    An toàn trong đời sống
                  </p>
                  <p className="mt-1.5">{activeChemScenario.defaultSafetyNoteVi}</p>
                </div>
              </div>
            </div>
          ) : (
            activePhysScenario && (
              <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm sm:p-5 [@media(max-height:520px)]:space-y-2 [@media(max-height:520px)]:p-2.5">
                {isViewingMatchedPhysExperiment && (
                  <div
                    data-testid="linked-physics-badge"
                    className="inline-flex items-center gap-2 rounded-full border border-orange-200 bg-orange-50 px-3 py-1 text-xs font-semibold text-orange-800 [@media(max-height:520px)]:hidden"
                  >
                    <Link2 className="h-3.5 w-3.5 text-orange-600" />
                    <span>Liên kết từ thí nghiệm Vật lí đang mở: {physicsMatch.labTitleVi}</span>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 [@media(max-height:520px)]:pb-1.5">
                  <div className="min-w-0 flex-1">
                    <h1 className="text-lg font-extrabold tracking-tight text-slate-900 [@media(max-height:520px)]:text-sm">
                      {activePhysScenario.titleVi}
                    </h1>
                    <p className="mt-1 flex flex-wrap items-center gap-1.5 text-xs font-semibold text-orange-700 [@media(max-height:520px)]:mt-0.5 [@media(max-height:520px)]:text-[11px]">
                      <BookOpen className="h-3.5 w-3.5 shrink-0" />
                      <span>{activePhysScenario.gradeRef}</span>
                      <span className="text-slate-300">•</span>
                      <span className="break-words font-mono text-slate-700">
                        {activePhysScenario.formulaDisplay}
                      </span>
                    </p>
                  </div>
                  {activeSgkFigure && (
                    <button
                      type="button"
                      data-testid="realworld-sgk-figure-btn"
                      onClick={() => setSgkModalFigure(activeSgkFigure)}
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-orange-200 bg-orange-50 px-3 py-1.5 text-xs font-bold text-orange-800 hover:bg-orange-100 cursor-pointer [@media(max-height:520px)]:px-2 [@media(max-height:520px)]:py-1 [@media(max-height:520px)]:text-[11px]"
                    >
                      <BookOpen className="h-3.5 w-3.5 text-orange-600" />
                      <span>Xem hình SGK (tr. {activeSgkFigure.printed_page})</span>
                    </button>
                  )}
                </div>

                <GuidedLessonPlayer
                  scenarioId={activePhysScenario.id}
                  step={guidedStep}
                  playing={guidedPlaying}
                  challengeDone={challengeDone}
                  onChangeStep={setGuidedStep}
                  onChangePlaying={setGuidedPlaying}
                  onRestart={() => setChallengeDone(false)}
                />

                {renderPhysicsRealWorldSim(activePhysScenario.id, guidedStep, handleChallengeComplete)}

                <div className="grid gap-3 pt-1 sm:grid-cols-2">
                  <div className="rounded-xl border border-blue-200 bg-blue-50/60 p-3.5 text-xs leading-relaxed text-slate-800">
                    <p className="flex items-center gap-1.5 font-bold text-blue-900">
                      <CheckCircle2 className="h-4 w-4 text-blue-600" />
                      Nguyên lý vật lí
                    </p>
                    <p className="mt-1.5">{activePhysScenario.summaryVi}</p>
                  </div>
                  <div className="rounded-xl border border-amber-200 bg-amber-50/75 p-3.5 text-xs leading-relaxed text-amber-950">
                    <p className="flex items-center gap-1.5 font-bold text-amber-900">
                      <ShieldCheck className="h-4 w-4 text-amber-600" />
                      An toàn &amp; Ứng dụng thực tế
                    </p>
                    <p className="mt-1.5">{activePhysScenario.safetyNoteVi}</p>
                  </div>
                </div>
              </div>
            )
          )}
        </div>
      </section>

      <SgkReferenceModal
        figure={sgkModalFigure}
        onClose={() => setSgkModalFigure(null)}
      />
    </div>
  );
}
