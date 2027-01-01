import {
  ArrowDownToLine,
  Droplets,
  Eraser,
  Flame,
  FlameKindling,
  FlaskConical,
  RefreshCw,
  ShieldCheck,
  Thermometer,
  X,
} from 'lucide-react';
import type { BenchSelection, Chemical } from '../../types/lab';
import type { VesselType } from '../lab3d/Beaker';
import { BURN_METAL_SPECS, type BurnMetalId } from '../lab3d/MetalTongs';

interface QuickActionBarProps {
  selection: BenchSelection;
  vesselType: VesselType;
  vesselOnTripod: boolean;
  burnerOn: boolean;
  thermometerDipped: boolean;
  litmusActive: boolean;
  tongsMetal: BurnMetalId;
  tongsInFlame: boolean;
  selectedBottle: Chemical | null;
  onMoveVesselToTripod: (onTripod: boolean) => void;
  onStir: () => void;
  onWashVessel: () => void;
  onIgniteBurner: () => void;
  onSnuffBurner: () => void;
  onSetThermometerDipped: (dipped: boolean) => void;
  onToggleLitmus: () => void;
  onSelectTongsMetal: (metal: BurnMetalId) => void;
  onSetTongsInFlame: (inFlame: boolean) => void;
  onDropMetalIntoVessel: (metal: BurnMetalId) => void;
  onPourBottle: (chem: Chemical) => void;
  onUnstageBottle: (chemicalId: string) => void;
  onClose: () => void;
}

const VESSEL_LABELS: Record<VesselType, string> = {
  beaker: 'Cốc thủy tinh 250 mL',
  erlenmeyer: 'Bình tam giác',
  evaporating_dish: 'Bát sứ chịu nhiệt',
  test_tube_clamp: 'Ống nghiệm (kẹp gỗ)',
  filter_funnel: 'Phễu lọc & giấy lọc',
};

const BURN_METALS: BurnMetalId[] = ['mg_s', 'al_s', 'fe_s', 'cu_s'];

export function QuickActionBar({
  selection,
  vesselType,
  vesselOnTripod,
  burnerOn,
  thermometerDipped,
  litmusActive,
  tongsMetal,
  tongsInFlame,
  selectedBottle,
  onMoveVesselToTripod,
  onStir,
  onWashVessel,
  onIgniteBurner,
  onSnuffBurner,
  onSetThermometerDipped,
  onToggleLitmus,
  onSelectTongsMetal,
  onSetTongsInFlame,
  onDropMetalIntoVessel,
  onPourBottle,
  onUnstageBottle,
  onClose,
}: QuickActionBarProps) {
  if (!selection) return null;

  return (
    <div
      data-testid="quick-action-bar"
      className="pointer-events-auto absolute bottom-[92px] left-1/2 z-30 flex max-w-[94vw] -translate-x-1/2 flex-wrap items-center justify-center gap-1.5 rounded-2xl border border-slate-200 bg-white/95 px-3 py-2 text-xs text-slate-800 shadow-lg backdrop-blur-md [@media(max-height:520px)]:bottom-[48px] [@media(max-height:520px)]:flex-nowrap [@media(max-height:520px)]:justify-start [@media(max-height:520px)]:overflow-x-auto [@media(max-height:520px)]:gap-1 [@media(max-height:520px)]:px-2 [@media(max-height:520px)]:py-1 [@media(max-height:520px)]:text-[11px]"
    >
      {/* 1. Vessel Actions */}
      {selection.kind === 'vessel' && (
        <>
          <span className="mr-0.5 flex shrink-0 items-center gap-1 whitespace-nowrap font-bold text-blue-700">
            <FlaskConical className="h-3.5 w-3.5 shrink-0" />
            <span className="[@media(max-height:520px)]:hidden">{VESSEL_LABELS[vesselType]}</span>
            <span className="hidden [@media(max-height:520px)]:inline">Bình chứa</span>
          </span>
          {!vesselOnTripod ? (
            <button
              type="button"
              onClick={() => onMoveVesselToTripod(true)}
              className="flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-orange-300 bg-orange-50 px-2.5 py-1.5 font-semibold text-orange-800 hover:bg-orange-100 cursor-pointer [@media(max-height:520px)]:px-2 [@media(max-height:520px)]:py-1"
            >
              <Flame className="h-3.5 w-3.5 text-orange-600" />
              Đặt lên kiềng đun
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onMoveVesselToTripod(false)}
              className="flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-blue-300 bg-blue-50 px-2.5 py-1.5 font-semibold text-blue-800 hover:bg-blue-100 cursor-pointer [@media(max-height:520px)]:px-2 [@media(max-height:520px)]:py-1"
            >
              <ArrowDownToLine className="h-3.5 w-3.5 text-blue-600" />
              Đặt xuống bàn
            </button>
          )}
          <button
            type="button"
            onClick={onStir}
            className="flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1.5 font-semibold text-indigo-800 hover:bg-indigo-100 cursor-pointer [@media(max-height:520px)]:px-2 [@media(max-height:520px)]:py-1"
          >
            <RefreshCw className="h-3.5 w-3.5 text-indigo-600" />
            Khuấy đều
          </button>
          <button
            type="button"
            onClick={onWashVessel}
            className="flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-semibold text-slate-700 hover:border-rose-300 hover:bg-rose-50 hover:text-rose-800 cursor-pointer [@media(max-height:520px)]:px-2 [@media(max-height:520px)]:py-1"
          >
            <Eraser className="h-3.5 w-3.5 text-amber-600" />
            Rửa sạch
          </button>
        </>
      )}

      {/* 2. Alcohol Burner / Match / Snuffer Cap Actions */}
      {(selection.kind === 'burner' || selection.kind === 'match' || selection.kind === 'cap') && (
        <>
          <span className="mr-1 flex items-center gap-1.5 font-bold text-orange-700">
            <Flame className="h-3.5 w-3.5" />
            {selection.kind === 'match'
              ? 'Que diêm — Chạm bấc đèn để châm lửa'
              : selection.kind === 'cap'
                ? 'Nắp đậy thủy tinh — Chạm ngọn lửa để tắt'
                : 'Đèn cồn & Kiềng 3 chân'}
          </span>
          {!burnerOn ? (
            <button
              type="button"
              onClick={onIgniteBurner}
              className="flex items-center gap-1 rounded-lg bg-orange-600 px-3 py-1.5 font-semibold text-white hover:bg-orange-700 cursor-pointer"
            >
              <FlameKindling className="h-3.5 w-3.5" />
              Châm lửa
            </button>
          ) : (
            <button
              type="button"
              onClick={onSnuffBurner}
              className="flex items-center gap-1 rounded-lg bg-rose-600 px-3 py-1.5 font-semibold text-white hover:bg-rose-700 cursor-pointer"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              Đậy nắp tắt lửa
            </button>
          )}
          {!vesselOnTripod ? (
            <button
              type="button"
              onClick={() => onMoveVesselToTripod(true)}
              className="flex items-center gap-1 rounded-lg border border-orange-300 bg-orange-50 px-2.5 py-1.5 font-semibold text-orange-800 hover:bg-orange-100 cursor-pointer"
            >
              Đưa bình lên kiềng
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onMoveVesselToTripod(false)}
              className="flex items-center gap-1 rounded-lg border border-blue-300 bg-blue-50 px-2.5 py-1.5 font-semibold text-blue-800 hover:bg-blue-100 cursor-pointer"
            >
              Nhấc bình xuống bàn
            </button>
          )}
        </>
      )}

      {/* 3. Metal Tongs Actions */}
      {selection.kind === 'tongs' && (
        <>
          <span className="mr-1 font-bold text-amber-800">
            Panh kẹp ({BURN_METAL_SPECS[tongsMetal].symbol})
          </span>
          <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-100 p-0.5">
            {BURN_METALS.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => onSelectTongsMetal(m)}
                className={`rounded px-1.5 py-0.5 text-[11px] font-bold cursor-pointer ${
                  tongsMetal === m
                    ? 'bg-orange-600 text-white'
                    : 'text-slate-700 hover:bg-white'
                }`}
              >
                {BURN_METAL_SPECS[m].symbol}
              </button>
            ))}
          </div>
          {!tongsInFlame ? (
            <button
              type="button"
              onClick={() => onSetTongsInFlame(true)}
              className="flex items-center gap-1 rounded-lg border border-orange-300 bg-orange-50 px-2.5 py-1.5 font-semibold text-orange-800 hover:bg-orange-100 cursor-pointer"
            >
              <Flame className="h-3.5 w-3.5 text-orange-600" />
              Đưa vào lửa đốt
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onSetTongsInFlame(false)}
              className="flex items-center gap-1 rounded-lg border border-blue-300 bg-blue-50 px-2.5 py-1.5 font-semibold text-blue-800 hover:bg-blue-100 cursor-pointer"
            >
              Hạ panh xuống
            </button>
          )}
          <button
            type="button"
            onClick={() => onDropMetalIntoVessel(tongsMetal)}
            className="flex items-center gap-1 rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1.5 font-semibold text-emerald-800 hover:bg-emerald-100 cursor-pointer"
          >
            Thả vào bình
          </button>
        </>
      )}

      {/* 4. Thermometer Actions */}
      {selection.kind === 'thermometer' && (
        <>
          <span className="mr-1 flex items-center gap-1.5 font-bold text-indigo-700">
            <Thermometer className="h-3.5 w-3.5" />
            Nhiệt kế điện tử
          </span>
          {!thermometerDipped ? (
            <button
              type="button"
              onClick={() => onSetThermometerDipped(true)}
              className="flex items-center gap-1 rounded-lg border border-indigo-300 bg-indigo-50 px-2.5 py-1.5 font-semibold text-indigo-800 hover:bg-indigo-100 cursor-pointer"
            >
              Đo nhiệt độ dung dịch
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onSetThermometerDipped(false)}
              className="flex items-center gap-1 rounded-lg border border-blue-300 bg-blue-50 px-2.5 py-1.5 font-semibold text-blue-800 hover:bg-blue-100 cursor-pointer"
            >
              Đặt xuống bàn
            </button>
          )}
        </>
      )}

      {/* 5. Litmus / Dropper Actions */}
      {selection.kind === 'litmus' && (
        <>
          <span className="mr-1 flex items-center gap-1.5 font-bold text-indigo-700">
            <Droplets className="h-3.5 w-3.5" />
            Khay Giấy quỳ &amp; Ống nhỏ giọt
          </span>
          <button
            type="button"
            onClick={onToggleLitmus}
            className="flex items-center gap-1 rounded-lg border border-indigo-300 bg-indigo-50 px-2.5 py-1.5 font-semibold text-indigo-800 hover:bg-indigo-100 cursor-pointer"
          >
            {litmusActive ? 'Thu giấy quỳ về khay' : 'Nhúng thử giấy quỳ tím'}
          </button>
        </>
      )}

      {/* 6. Staged Chemical Bottle Actions */}
      {selection.kind === 'bottle' && selectedBottle && (
        <>
          <span className="mr-0.5 shrink-0 whitespace-nowrap font-bold text-emerald-800">
            Đã chọn {selectedBottle.formula}
            <span className="[@media(max-height:520px)]:hidden"> — Chạm cốc để rót!</span>
          </span>
          <button
            type="button"
            onClick={() => onPourBottle(selectedBottle)}
            className="flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg bg-emerald-600 px-2.5 py-1.5 font-semibold text-white hover:bg-emerald-700 cursor-pointer [@media(max-height:520px)]:px-2 [@media(max-height:520px)]:py-1"
          >
            Rót ngay
          </button>
          <button
            type="button"
            onClick={() => {
              onUnstageBottle(selectedBottle.id);
              onClose();
            }}
            className="flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-semibold text-slate-700 hover:border-rose-300 hover:bg-rose-50 hover:text-rose-800 cursor-pointer [@media(max-height:520px)]:px-2 [@media(max-height:520px)]:py-1"
          >
            <X className="h-3.5 w-3.5 text-rose-600" />
            Cất chai
          </button>
        </>
      )}

      <button
        type="button"
        onClick={onClose}
        title="Đóng thanh thao tác nhanh"
        className="ml-0.5 shrink-0 rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
