import {
  Check,
  Eraser,
  Flame,
  FlaskConical,
  Hand,
  PanelLeftOpen,
  Search,
  TestTube2,
  Wrench,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import type { ApparatusId, Chemical } from '../../types/lab';
import type { VesselType } from '../lab3d/Beaker';
import { BURN_METAL_SPECS, type BurnMetalId } from '../lab3d/MetalTongs';
import { ChemicalFormula } from './ChemicalFormula';
import { ChemicalIcon } from './ChemicalIcon';

interface ChemicalSidebarProps {
  chemicals: Chemical[];
  selectedIds: string[];
  stagedIds: string[];
  vesselType: VesselType;
  vesselOnTripod: boolean;
  tongsVisible: boolean;
  tongsMetal: BurnMetalId;
  burnerOn: boolean;
  litmusActive: boolean;
  onAddChemical: (chemicalId: string) => void;
  onStageChemical: (chemicalId: string) => void;
  onUnstageChemical: (chemicalId: string) => void;
  onSelectVessel: (vessel: VesselType) => void;
  onMoveVesselToTripod: (onTripod: boolean) => void;
  onToggleTongs: () => void;
  onSelectTongsMetal: (metal: BurnMetalId) => void;
  onPourNextTube: () => void;
  onToggleBurner: () => void;
  onToggleLitmus: () => void;
  onReset: () => void;
}

type SidebarMode = 'chemicals' | 'apparatus';

type FilterKey =
  | 'all'
  | 'acid'
  | 'base'
  | 'salt'
  | 'oxide'
  | 'metal'
  | 'indicator'
  | 'everyday';

const FILTER_TABS: { key: FilterKey; label: string }[] = [
  { key: 'all', label: 'Tất cả' },
  { key: 'acid', label: 'Acid' },
  { key: 'base', label: 'Base' },
  { key: 'salt', label: 'Muối' },
  { key: 'oxide', label: 'Oxide' },
  { key: 'metal', label: 'Kim loại' },
  { key: 'indicator', label: 'Chỉ thị/HC' },
  { key: 'everyday', label: 'Đời thường' },
];

interface ApparatusCardSpec {
  id: ApparatusId;
  nameVi: string;
  subtitleVi: string;
  badge: string;
  accentHex: string;
}

const APPARATUS_CATALOG: ApparatusCardSpec[] = [
  {
    id: 'beaker',
    nameVi: 'Cốc thủy tinh 250 mL',
    subtitleVi: 'Pha chế dung dịch, khuấy trộn & quan sát kết tủa, sủi bọt.',
    badge: 'Bình chứa chính',
    accentHex: '#2563eb',
  },
  {
    id: 'erlenmeyer',
    nameVi: 'Bình tam giác (Erlenmeyer)',
    subtitleVi: 'Cổ hẹp chống bắn, chuyên lắc trộn & thí nghiệm sinh khí.',
    badge: 'Sinh khí / Lắc',
    accentHex: '#0284c7',
  },
  {
    id: 'evaporating_dish',
    nameVi: 'Bát sứ chịu nhiệt',
    subtitleVi: 'Đặt lên kiềng 3 chân để đun nóng, cô cạn muối, đốt bột/đường.',
    badge: 'Đun nóng / Cô cạn',
    accentHex: '#ea580c',
  },
  {
    id: 'test_tube_clamp',
    nameVi: 'Ống nghiệm (có kẹp gỗ)',
    subtitleVi: 'Thí nghiệm lượng nhỏ, nhận biết nhanh & hơ lửa an toàn.',
    badge: 'Lượng nhỏ',
    accentHex: '#7c3aed',
  },
  {
    id: 'filter_funnel',
    nameVi: 'Phễu lọc & giấy lọc',
    subtitleVi: 'Lọc tách chất rắn không tan khỏi hỗn hợp lỏng (KHTN 6).',
    badge: 'Tách chất',
    accentHex: '#16a34a',
  },
  {
    id: 'metal_tongs',
    nameVi: 'Panh kẹp kim loại',
    subtitleVi: 'Gắp mẫu Mg, Al, Fe, Cu đốt trực tiếp trên ngọn lửa hoặc thả vào bình.',
    badge: 'Đốt kim loại',
    accentHex: '#d97706',
  },
];

const BURN_METALS: BurnMetalId[] = ['mg_s', 'al_s', 'fe_s', 'cu_s'];

export function ChemicalSidebar({
  chemicals,
  selectedIds,
  stagedIds,
  vesselType,
  vesselOnTripod,
  tongsVisible,
  tongsMetal,
  burnerOn,
  litmusActive,
  onAddChemical,
  onStageChemical,
  onUnstageChemical,
  onSelectVessel,
  onMoveVesselToTripod,
  onToggleTongs,
  onSelectTongsMetal,
  onPourNextTube,
  onToggleBurner,
  onToggleLitmus,
  onReset,
}: ChemicalSidebarProps) {
  const [collapsed, setCollapsed] = useState(() =>
    typeof window !== 'undefined'
      ? window.innerWidth < 1024 || window.innerHeight < 520
      : false
  );
  const [sidebarMode, setSidebarMode] = useState<SidebarMode>('chemicals');
  const [activeFilter, setActiveFilter] = useState<FilterKey>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const filteredChemicals = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return chemicals.filter((c) => {
      const catMatch =
        activeFilter === 'all' ||
        c.category === activeFilter ||
        (activeFilter === 'indicator' &&
          (c.category === 'indicator' || c.category === 'nonmetal')) ||
        (activeFilter === 'everyday' && (c.category === 'everyday' || Boolean(c.isEveryday)));
      if (!catMatch) return false;
      if (!q) return true;
      return (
        c.nameVi.toLowerCase().includes(q) ||
        c.formula.toLowerCase().includes(q)
      );
    });
  }, [chemicals, activeFilter, searchQuery]);

  if (collapsed) {
    return (
      <button
        type="button"
        onClick={() => setCollapsed(false)}
        className="absolute left-3 top-3 z-20 flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white/94 px-3 py-2 text-xs font-bold text-slate-800 shadow-md backdrop-blur-md hover:border-blue-300 hover:bg-white cursor-pointer [@media(max-height:520px)]:left-2 [@media(max-height:520px)]:top-2 [@media(max-height:520px)]:px-2.5 [@media(max-height:520px)]:py-1.5 [@media(max-height:520px)]:text-[11px]"
      >
        <PanelLeftOpen className="h-4 w-4 text-blue-600" />
        <span>Hóa chất ({chemicals.length}) • Dụng cụ (6)</span>
      </button>
    );
  }

  return (
    <aside className="absolute bottom-3 left-3 top-3 z-20 flex w-[276px] max-w-[86vw] flex-col rounded-2xl border border-slate-200 bg-white/92 text-slate-900 shadow-lg backdrop-blur-md">
      {/* Header + Mode Switch Tabs: Hóa chất (42) | Dụng cụ (6) */}
      <div className="border-b border-slate-200 px-2.5 pb-2.5 pt-2.5">
        <div className="mb-2 flex items-center justify-between px-1">
          <div className="flex items-center gap-1.5">
            <FlaskConical className="h-4 w-4 text-blue-600" />
            <h2 className="text-[11px] font-extrabold uppercase tracking-wider text-slate-800">
              Tủ Phòng Thí Nghiệm
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setCollapsed(true)}
            className="rounded-md p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
            title="Thu gọn tủ hóa chất & dụng cụ"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-1 rounded-xl border border-slate-200 bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => setSidebarMode('chemicals')}
            className={`flex items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-bold transition-all cursor-pointer ${
              sidebarMode === 'chemicals'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'text-slate-700 hover:bg-white hover:text-slate-900'
            }`}
          >
            <FlaskConical className="h-3.5 w-3.5" />
            <span>Hóa chất ({chemicals.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setSidebarMode('apparatus')}
            className={`flex items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-bold transition-all cursor-pointer ${
              sidebarMode === 'apparatus'
                ? 'bg-orange-600 text-white shadow-xs'
                : 'text-slate-700 hover:bg-white hover:text-slate-900'
            }`}
          >
            <Wrench className="h-3.5 w-3.5" />
            <span>Dụng cụ (6)</span>
          </button>
        </div>
      </div>

      {sidebarMode === 'chemicals' ? (
        <>
          {/* Search & Category Chips */}
          <div className="border-b border-slate-200 bg-slate-50/70 px-3 py-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                aria-label="Tìm kiếm hóa chất"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={`Tìm trong ${chemicals.length} chất (vd: CuO, Fe, I2)...`}
                className="w-full rounded-lg border border-slate-200 bg-white py-1.5 pl-8 pr-3 text-xs text-slate-900 placeholder-slate-400 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
            </div>

            <div className="mt-2 flex flex-wrap gap-1">
              {FILTER_TABS.map((tab) => {
                const active = activeFilter === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setActiveFilter(tab.key)}
                    className={`rounded-full px-2 py-0.5 text-[10.5px] font-semibold transition-colors cursor-pointer ${
                      active
                        ? 'bg-blue-600 text-white'
                        : 'border border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3-Column Bottle Icon Grid */}
          <div className="grid flex-1 grid-cols-3 content-start gap-1.5 overflow-y-auto p-2.5">
            {filteredChemicals.map((chem) => {
              const isLitmus = chem.id === 'litmus_paper';
              const isSelected = isLitmus ? litmusActive : selectedIds.includes(chem.id);
              const isStaged = stagedIds.includes(chem.id);

              return (
                <div
                  key={chem.id}
                  className={`group relative flex flex-col items-center rounded-xl border px-1 py-1.5 text-center transition-all ${
                    isSelected
                      ? 'border-blue-500 bg-blue-50 shadow-xs'
                      : isStaged
                        ? 'border-amber-400 bg-amber-50/80'
                        : 'border-slate-200 bg-white hover:border-blue-300 hover:bg-slate-50'
                  }`}
                >
                  {isSelected && (
                    <span className="absolute right-1 top-1 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-emerald-600 text-white">
                      <Check className="h-2.5 w-2.5 stroke-[3]" />
                    </span>
                  )}

                  {/* Click card to place 3D bottle on bench & pour into vessel */}
                  <button
                    type="button"
                    onClick={() => (isLitmus ? onToggleLitmus() : onAddChemical(chem.id))}
                    title={`${chem.nameVi} (${chem.formula}) — Bấm để cho vào bình & đặt lọ 3D lên kệ`}
                    className="flex w-full flex-col items-center cursor-pointer"
                  >
                    <ChemicalIcon
                      chemicalId={chem.id}
                      colorHex={chem.defaultColorHex}
                      containerType={chem.containerType}
                    />
                    <div className="mt-1 text-[10.5px] font-bold leading-tight text-slate-900">
                      {chem.category === 'everyday' || isLitmus ? (
                        <span className="line-clamp-1" title={chem.nameVi}>
                          {chem.nameVi.replace(/\s+\([^)]*\)\s*$/, '').trim()}
                        </span>
                      ) : (
                        <ChemicalFormula formula={chem.formula} />
                      )}
                    </div>
                    <span
                      className="mt-0.5 line-clamp-1 text-[9px] text-slate-500"
                      title={chem.nameVi}
                    >
                      {chem.nameVi.replace(/\s+\([^)]*\)\s*$/, '').trim()}
                    </span>
                  </button>

                  {/* Mini stage/unstage controls */}
                  {!isLitmus && (
                    <div className="mt-1 flex items-center gap-0.5">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onStageChemical(chem.id);
                        }}
                        title="Đặt chai/lọ 3D lên kệ bàn để tự tay cầm rót"
                        className={`flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[9px] font-semibold transition-colors cursor-pointer ${
                          isStaged
                            ? 'bg-amber-200/80 text-amber-900'
                            : 'bg-slate-100 text-slate-700 hover:bg-blue-100 hover:text-blue-800'
                        }`}
                      >
                        <Hand className="h-2.5 w-2.5" />
                        <span>{isStaged ? 'Trên bàn' : 'Đặt 3D'}</span>
                      </button>
                      {isStaged && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onUnstageChemical(chem.id);
                          }}
                          title="Cất chai này khỏi bàn 3D"
                          aria-label={`Cất ${chem.nameVi}`}
                          className="flex h-4 w-4 items-center justify-center rounded bg-rose-100 text-rose-700 hover:bg-rose-200 cursor-pointer"
                        >
                          <X className="h-2.5 w-2.5" />
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </>
      ) : (
        /* Apparatus Cabinet Tab — 6 Real Lab Tools */
        <div className="flex-1 space-y-2 overflow-y-auto p-2.5">
          <div className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-[10.5px] leading-relaxed text-slate-600">
            <span className="font-bold text-slate-900">Đồ cố định trên bàn:</span> Thảm chịu nhiệt, Đèn cồn + Nắp tắt lửa + Kiềng 3 chân, Giá ống nghiệm, Khay giấy quỳ &amp; Nhiệt kế.
          </div>

          {APPARATUS_CATALOG.map((item) => {
            const isTongs = item.id === 'metal_tongs';
            const active = isTongs ? tongsVisible : vesselType === item.id;

            return (
              <div
                key={item.id}
                className={`rounded-xl border p-2.5 transition-all ${
                  active
                    ? 'border-orange-400 bg-orange-50/70 shadow-xs'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span
                        className="inline-block h-2 w-2 rounded-full"
                        style={{ backgroundColor: item.accentHex }}
                      />
                      <h3 className="text-xs font-bold text-slate-900">{item.nameVi}</h3>
                    </div>
                    <p className="mt-1 text-[10.5px] leading-snug text-slate-600">
                      {item.subtitleVi}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-md border border-slate-200 bg-slate-100 px-1.5 py-0.5 text-[9.5px] font-semibold text-slate-700">
                    {item.badge}
                  </span>
                </div>

                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  {isTongs ? (
                    <>
                      <button
                        type="button"
                        onClick={onToggleTongs}
                        className={`rounded-lg px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                          tongsVisible
                            ? 'border border-rose-300 bg-rose-50 text-rose-800 hover:bg-rose-100'
                            : 'bg-orange-600 text-white hover:bg-orange-700'
                        }`}
                      >
                        {tongsVisible ? 'Cất panh kẹp' : 'Lấy ra bàn'}
                      </button>
                      {tongsVisible && (
                        <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-100 p-0.5">
                          {BURN_METALS.map((m) => (
                            <button
                              key={m}
                              type="button"
                              onClick={() => onSelectTongsMetal(m)}
                              className={`rounded px-1.5 py-0.5 text-[10px] font-bold cursor-pointer ${
                                tongsMetal === m
                                  ? 'bg-orange-600 text-white'
                                  : 'text-slate-700 hover:bg-white'
                              }`}
                            >
                              {BURN_METAL_SPECS[m].symbol}
                            </button>
                          ))}
                        </div>
                      )}
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => onSelectVessel(item.id as VesselType)}
                        className={`rounded-lg px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                          active
                            ? 'border border-emerald-300 bg-emerald-50 text-emerald-800'
                            : 'bg-blue-600 text-white hover:bg-blue-700'
                        }`}
                      >
                        {active ? 'Đang dùng trên bàn' : 'Đặt lên bàn'}
                      </button>
                      {active && (
                        <button
                          type="button"
                          onClick={() => onMoveVesselToTripod(!vesselOnTripod)}
                          className={`rounded-lg border px-2 py-1 text-[10.5px] font-semibold cursor-pointer ${
                            vesselOnTripod
                              ? 'border-blue-300 bg-blue-50 text-blue-800'
                              : 'border-orange-300 bg-orange-50 text-orange-800'
                          }`}
                        >
                          {vesselOnTripod ? 'Hạ xuống thảm' : 'Đặt lên kiềng đun'}
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Bottom 3 Quick Action Buttons */}
      <div className="grid grid-cols-3 gap-1.5 rounded-b-2xl border-t border-slate-200 bg-slate-50 p-2.5">
        <button
          type="button"
          onClick={onPourNextTube}
          className="flex items-center justify-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-2 text-[11px] font-semibold text-slate-700 hover:border-blue-300 hover:bg-blue-50 cursor-pointer"
        >
          <TestTube2 className="h-3.5 w-3.5 text-blue-600" />
          <span>Ống nghiệm</span>
        </button>

        <button
          type="button"
          onClick={onToggleBurner}
          className={`flex items-center justify-center gap-1 rounded-lg border px-2 py-2 text-[11px] font-semibold transition-all cursor-pointer ${
            burnerOn
              ? 'border-rose-300 bg-rose-50 text-rose-800'
              : 'border-slate-200 bg-white text-slate-700 hover:border-orange-300 hover:bg-orange-50'
          }`}
        >
          <Flame className={`h-3.5 w-3.5 ${burnerOn ? 'text-rose-600' : 'text-orange-500'}`} />
          <span>{burnerOn ? 'Tắt lửa' : 'Châm lửa'}</span>
        </button>

        <button
          type="button"
          onClick={onReset}
          className="flex items-center justify-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-2 text-[11px] font-semibold text-slate-700 hover:border-rose-300 hover:bg-rose-50 cursor-pointer"
        >
          <Eraser className="h-3.5 w-3.5 text-amber-600" />
          <span>Dọn dẹp</span>
        </button>
      </div>
    </aside>
  );
}
