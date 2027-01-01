import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Bot,
  CheckCircle2,
  Compass,
  FileDown,
  FlaskConical,
  Loader2,
  PanelRightClose,
  PanelRightOpen,
  Save,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { useState } from 'react';
import { formatChemicalSubscripts } from '../../data/realWorldChemistry';
import type { AiExplanationResponse } from '../../services/api';
import type {
  Chemical,
  GhsWarningLevel,
  ReactionResult,
  VerificationTier,
} from '../../types/lab';
import { ChemicalFormula } from './ChemicalFormula';
import { FormattedAiText } from './FormattedAiText';

interface ReactionPanelProps {
  result: ReactionResult;
  activeChemicals: Chemical[];
  animatedProgress: number;
  aiExplanation: AiExplanationResponse | null;
  aiLoading: boolean;
  onAskAi: () => void;
  onOpenRealWorld: () => void;
  onSaveSession: () => Promise<void>;
  onExportPdf: () => void;
  onCollapsedChange?: (collapsed: boolean) => void;
  saveStatus: string | null;
}

const TIER_LABEL: Record<VerificationTier, string> = {
  tier1_sgk_verified: 'Tầng 1 • Chuẩn SGK',
  tier2_rule_inferred: 'Tầng 2 • Luật ion',
  tier3_unverified: 'Tầng 3 • Ngoài phạm vi',
};

const STATUS_PILL = {
  chemical: {
    label: 'ĐANG PHẢN ỨNG',
    cls: 'border-emerald-200 bg-emerald-50 text-emerald-800',
    dot: 'bg-emerald-600',
  },
  physical: {
    label: 'BIẾN ĐỔI VẬT LÝ',
    cls: 'border-indigo-200 bg-indigo-50 text-indigo-800',
    dot: 'bg-indigo-600',
  },
  no_reaction: {
    label: 'SẴN SÀNG',
    cls: 'border-blue-200 bg-blue-50 text-blue-800',
    dot: 'bg-blue-600',
  },
  out_of_scope: {
    label: 'NGOÀI PHẠM VI',
    cls: 'border-amber-200 bg-amber-50 text-amber-800',
    dot: 'bg-amber-600',
  },
} as const;

const GHS_STYLES: Record<
  GhsWarningLevel,
  { code: string; boxCls: string; iconCls: string }
> = {
  safe: {
    code: 'GHS — AN TOÀN',
    boxCls: 'border-emerald-200 bg-emerald-50 text-emerald-900',
    iconCls: 'text-emerald-600',
  },
  irritant: {
    code: 'GHS07 — CẢNH BÁO',
    boxCls: 'border-amber-200 bg-amber-50 text-amber-900',
    iconCls: 'text-amber-600',
  },
  corrosive: {
    code: 'GHS05 — ĂN MÒN',
    boxCls: 'border-rose-200 bg-rose-50 text-rose-900',
    iconCls: 'text-rose-600',
  },
  flammable: {
    code: 'GHS02 — DỄ CHÁY',
    boxCls: 'border-orange-200 bg-orange-50 text-orange-900',
    iconCls: 'text-orange-600',
  },
  toxic: {
    code: 'GHS06 — ĐỘC HẠI',
    boxCls: 'border-red-200 bg-red-50 text-red-900',
    iconCls: 'text-red-600',
  },
};

const THERMAL_LABEL: Record<ReactionResult['thermalStatus'], string> = {
  exothermic: 'Tỏa nhiệt',
  endothermic: 'Thu nhiệt',
  neutral: 'Không đổi',
};

function formatDisplayChemName(nameVi: string): string {
  return nameVi.replace(/\s+\([^)]*\)\s*$/, '').trim();
}

export function ReactionPanel({
  result,
  activeChemicals,
  animatedProgress,
  aiExplanation,
  aiLoading,
  onAskAi,
  onOpenRealWorld,
  onSaveSession,
  onExportPdf,
  onCollapsedChange,
  saveStatus,
}: ReactionPanelProps) {
  const [saving, setSaving] = useState(false);
  const [collapsed, setCollapsed] = useState(() =>
    typeof window !== 'undefined'
      ? window.innerWidth < 1024 || window.innerHeight < 520
      : false
  );
  const toggleCollapsed = (next: boolean) => {
    setCollapsed(next);
    onCollapsedChange?.(next);
  };

  const pct = Math.round(Math.min(100, Math.max(0, animatedProgress)));
  const statusPill =
    result.kind === 'chemical' && pct >= 100
      ? {
          label: 'HOÀN TẤT',
          cls: 'border-emerald-200 bg-emerald-50 text-emerald-800',
          dot: 'bg-emerald-600',
        }
      : STATUS_PILL[result.kind];
  const ghsInfo = GHS_STYLES[result.ghsLevel];

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSaveSession();
    } finally {
      setSaving(false);
    }
  };

  if (collapsed) {
    return (
      <button
        type="button"
        onClick={() => toggleCollapsed(false)}
        className="absolute right-3 top-3 z-20 flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white/94 px-3 py-2 text-xs font-bold text-slate-800 shadow-md backdrop-blur-md hover:border-blue-300 hover:bg-white cursor-pointer [@media(max-height:520px)]:right-2 [@media(max-height:520px)]:top-2 [@media(max-height:520px)]:px-2.5 [@media(max-height:520px)]:py-1.5 [@media(max-height:520px)]:text-[11px]"
        title="Mở bảng kết quả phản ứng"
      >
        <PanelRightOpen className="h-4 w-4 text-blue-600" />
        <span>Kết quả ({pct}%)</span>
      </button>
    );
  }

  return (
    <aside
      data-testid="reaction-panel"
      className="absolute bottom-3 right-3 top-3 z-20 flex w-[316px] max-w-[90vw] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white/92 text-slate-900 shadow-lg backdrop-blur-md"
    >
      {/* Header + Collapse Toggle */}
      <div className="flex items-center justify-between gap-1.5 border-b border-slate-200 px-3 py-2.5">
        <div className="flex min-w-0 items-center gap-1.5">
          <FlaskConical className="h-4 w-4 shrink-0 text-blue-600" />
          <h2 className="truncate text-[11px] font-extrabold uppercase tracking-wider text-slate-800">
            Phản Ứng Hóa Học
          </h2>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <span
            className={`flex items-center gap-1 whitespace-nowrap rounded-full border px-2 py-0.5 text-[9.5px] font-bold tracking-wide ${statusPill.cls}`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${statusPill.dot}`} />
            {statusPill.label}
          </span>
          <button
            type="button"
            onClick={() => toggleCollapsed(true)}
            className="rounded-md p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
            title="Thu gọn bảng kết quả để xem 3D toàn màn hình"
            aria-label="Thu gọn bảng kết quả"
          >
            <PanelRightClose className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Scrollable Body (scrollbar-gutter:stable + pr-4 prevents right-edge clipping) */}
      <div
        data-testid="reaction-panel-scroll"
        className="flex-1 space-y-2.5 overflow-y-auto overflow-x-hidden py-3 pl-3 pr-4 [scrollbar-gutter:stable]"
      >
        {/* Highlighted Equation Card */}
        <section className="rounded-xl border border-blue-200 bg-blue-50/75 px-2.5 py-2.5 text-center">
          {result.equationLatex ? (
            <>
              <div className="w-full overflow-x-auto pb-0.5 text-center font-semibold text-slate-900">
                <div className="inline-block min-w-full whitespace-nowrap px-0.5">
                  <ChemicalFormula formula={result.equationLatex} displayMode />
                </div>
              </div>
              {activeChemicals.length > 0 && (
                <p
                  className="mt-1 break-words text-[10.5px] font-medium leading-snug text-slate-600"
                  title={activeChemicals.map((c) => c.nameVi).join(' + ')}
                >
                  {activeChemicals.map((c) => formatDisplayChemName(c.nameVi)).join(' + ')}
                </p>
              )}
            </>
          ) : result.kind === 'physical' ? (
            <p className="text-xs font-bold text-indigo-800">
              Biến đổi vật lý — Không có phương trình hóa học
            </p>
          ) : result.kind === 'out_of_scope' ? (
            <p className="text-xs font-bold text-amber-800">
              Ngoài phạm vi mô phỏng kiểm chứng
            </p>
          ) : (
            <p className="text-xs text-slate-600">
              {activeChemicals.length === 0
                ? 'Chọn hóa chất hoặc chạm trực tiếp ống nghiệm / lọ hóa chất 3D'
                : 'Chưa có phương trình phản ứng hóa học'}
            </p>
          )}
          <div className="mt-1.5 text-[10px] font-semibold text-blue-700">
            {TIER_LABEL[result.tier]}
          </div>
        </section>

        {/* Phenomenon Description Card */}
        <section className="rounded-xl border border-slate-200 bg-slate-50/90 p-3">
          <p className="text-[11px] font-bold text-slate-500">Hiện tượng quan sát:</p>
          <p className="mt-1 text-xs leading-relaxed text-slate-800">
            {formatChemicalSubscripts(result.phenomenonVi)}
          </p>
          {result.sgkRef && (
            <div className="mt-2 flex items-center gap-1.5 text-[10.5px] font-semibold text-blue-700">
              <BookOpen className="h-3 w-3 shrink-0" />
              <span>{result.sgkRef}</span>
            </div>
          )}
        </section>

        {/* 3 Metric Cards */}
        <section className="grid w-full min-w-0 grid-cols-3 gap-1.5">
          <div className="min-w-0 rounded-xl border border-slate-200 bg-white px-1.5 py-2 text-center shadow-2xs">
            <p className="truncate text-[9.5px] font-medium text-slate-500">Nhiệt độ</p>
            <p className="mt-1 font-mono text-[12px] font-bold text-slate-900">
              {result.targetVisual.temperatureC.toFixed(1)} °C
            </p>
          </div>
          <div className="min-w-0 rounded-xl border border-slate-200 bg-white px-1.5 py-2 text-center shadow-2xs">
            <p className="truncate text-[9.5px] font-medium text-slate-500">Độ pH</p>
            <p className="mt-1 font-mono text-[12px] font-bold text-blue-700">
              {result.targetVisual.pH !== null
                ? result.targetVisual.pH.toFixed(1)
                : '—'}
            </p>
          </div>
          <div
            data-testid="thermal-metric-card"
            className="min-w-0 rounded-xl border border-slate-200 bg-white px-1.5 py-2 text-center shadow-2xs"
          >
            <p className="truncate text-[9.5px] font-medium text-slate-500">Nhiệt PƯ</p>
            <p className="mt-1 truncate text-[11px] font-bold text-slate-800">
              {THERMAL_LABEL[result.thermalStatus]}
            </p>
          </div>
        </section>

        {/* Reaction Progress Bar */}
        <section className="w-full min-w-0 px-0.5">
          <div className="mb-1.5 flex w-full min-w-0 items-center justify-between gap-2 text-xs">
            <span className="truncate font-medium text-slate-600">Tiến trình phản ứng:</span>
            <span
              data-testid="reaction-progress-pct"
              className="shrink-0 pr-1.5 font-mono font-bold text-blue-700"
            >
              {pct}%
            </span>
          </div>
          <div className="relative h-2.5 w-full min-w-0 rounded-full bg-slate-200">
            <div
              className="h-full rounded-full bg-blue-600 transition-all duration-300"
              style={{ width: `${pct}%` }}
            />
            {pct > 0 && (
              <span
                className="absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-blue-600 bg-white shadow-xs"
                style={{ left: `${Math.min(95, Math.max(4, pct))}%` }}
              />
            )}
          </div>
        </section>

        {/* GHS Warning Box (Pastel Daylight Style) */}
        <section role="alert" className={`w-full min-w-0 rounded-xl border p-3 ${ghsInfo.boxCls}`}>
          <div className="flex items-start gap-2">
            {result.ghsLevel === 'safe' ? (
              <ShieldCheck className={`mt-0.5 h-4 w-4 shrink-0 ${ghsInfo.iconCls}`} />
            ) : result.ghsLevel === 'corrosive' || result.ghsLevel === 'toxic' ? (
              <ShieldAlert className={`mt-0.5 h-4 w-4 shrink-0 ${ghsInfo.iconCls}`} />
            ) : (
              <AlertTriangle className={`mt-0.5 h-4 w-4 shrink-0 ${ghsInfo.iconCls}`} />
            )}
            <div className="min-w-0 text-[11px] leading-relaxed">
              <p className="font-bold tracking-wide">{ghsInfo.code}:</p>
              <p className="mt-0.5 break-words">
                {formatChemicalSubscripts(result.safetyAlertVi)}
              </p>
            </div>
          </div>
        </section>

        {/* Inline SGK Tutor Response */}
        {aiExplanation && (
          <section className="rounded-xl border border-blue-200 bg-blue-50/70 p-3 text-xs text-slate-800">
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <span className="flex items-center gap-1 font-bold text-blue-800">
                <Bot className="h-3.5 w-3.5" />
                Giải thích chuẩn SGK
              </span>
              <span className="rounded border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-800">
                {aiExplanation.cache_hit ? 'Cache Hit' : aiExplanation.source} •{' '}
                {aiExplanation.latency_ms} ms
              </span>
            </div>
            <FormattedAiText
              text={aiExplanation.explanation_vi}
              className="text-[11.5px] text-slate-800"
            />

            {(aiExplanation.citations?.length || aiExplanation.sgk_citations?.length) ? (
              <div className="mt-2.5 border-t border-blue-200 pt-2">
                <p className="mb-1 flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-blue-800">
                  <BookOpen className="h-3 w-3" />
                  Nguồn SGK GDPT 2018
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {aiExplanation.citations && aiExplanation.citations.length > 0
                    ? aiExplanation.citations.map((cit, idx) => {
                        const pages = cit.printed_pages ?? [];
                        const pLabel =
                          pages.length > 1
                            ? `tr. ${pages[0]}–${pages[pages.length - 1]}`
                            : pages.length === 1
                              ? `tr. ${pages[0]}`
                              : '';
                        return (
                          <span
                            key={`${cit.grade}-${cit.lesson_number}-${idx}`}
                            title={cit.lesson_title}
                            className="inline-flex items-center gap-1 rounded-md border border-blue-200 bg-white px-2 py-0.5 text-[10.5px] font-medium text-blue-800"
                          >
                            {cit.book_name}
                            {cit.lesson_number ? ` • ${cit.lesson_number}` : ''}
                            {pLabel ? ` • ${pLabel}` : ''}
                          </span>
                        );
                      })
                    : aiExplanation.sgk_citations.map((label, idx) => (
                        <span
                          key={idx}
                          className="inline-flex items-center rounded-md border border-blue-200 bg-white px-2 py-0.5 text-[10.5px] font-medium text-blue-800"
                        >
                          {label}
                        </span>
                      ))}
                </div>
              </div>
            ) : null}
          </section>
        )}

        {saveStatus && (
          <div className="flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-[11px] font-medium text-emerald-800">
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
            <span>{saveStatus}</span>
          </div>
        )}
      </div>

      {/* Bottom Buttons: Jump to Real-World Tab + SGK Explain + Save + PDF */}
      <div className="space-y-1.5 rounded-b-2xl border-t border-slate-200 bg-slate-50 p-3">
        <button
          type="button"
          onClick={onOpenRealWorld}
          className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-bold text-white shadow-xs hover:bg-emerald-700 cursor-pointer"
        >
          <Compass className="h-3.5 w-3.5" />
          <span>Xem ứng dụng thực tế</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </button>

        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            disabled={aiLoading}
            onClick={onAskAi}
            className="flex items-center justify-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-2 text-[11px] font-bold text-blue-800 hover:bg-blue-100 disabled:opacity-60 cursor-pointer"
          >
            {aiLoading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <BookOpen className="h-3.5 w-3.5 text-blue-600" />
            )}
            <span>Giải thích SGK</span>
          </button>

          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="flex items-center justify-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-2 text-[11px] font-bold text-emerald-800 hover:bg-emerald-100 disabled:opacity-60 cursor-pointer"
          >
            {saving ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Save className="h-3.5 w-3.5 text-emerald-600" />
            )}
            <span>Lưu phiên</span>
          </button>
        </div>

        <button
          type="button"
          onClick={onExportPdf}
          className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:border-slate-300 hover:bg-slate-100 cursor-pointer"
        >
          <FileDown className="h-3.5 w-3.5 text-slate-600" />
          <span>Xuất báo cáo thực hành (PDF)</span>
        </button>
      </div>
    </aside>
  );
}
