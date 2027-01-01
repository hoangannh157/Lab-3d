import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Compass,
  FlaskConical,
  Image as ImageIcon,
  KeyRound,
  Lock,
  Plus,
  RefreshCw,
  Save,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { type ChangeEvent, useMemo, useState } from 'react';
import { SGK_FIGURES_INDEX } from '../../data/sgkFigures';
import {
  type DynamicRealWorldLesson,
  deleteAdminChemical,
  deleteAdminExperiment,
  deleteAdminRealWorldLesson,
  deleteAdminRule,
  saveAdminChemical,
  saveAdminExperiment,
  saveAdminRealWorldLesson,
  saveAdminRule,
  validateAdminEquation,
  verifyAdminPin,
} from '../../services/api';
import type {
  Chemical,
  ChemicalCategory,
  ExperimentFSM,
  GhsWarningLevel,
  ReactionRuleRecord,
} from '../../types/lab';

type AdminTab = 'chemicals' | 'rules' | 'experiments' | 'realworld';

interface AdminCmsModalProps {
  open: boolean;
  chemicals: Chemical[];
  rules: ReactionRuleRecord[];
  experiments: ExperimentFSM[];
  realworldLessons: DynamicRealWorldLesson[];
  onClose: () => void;
  onDataChanged: () => Promise<void>;
}

const SESSION_PIN_KEY = 'labx3d_admin_session_pin';

const SUB_DIGITS: Record<string, string> = {
  '0': '₀',
  '1': '₁',
  '2': '₂',
  '3': '₃',
  '4': '₄',
  '5': '₅',
  '6': '₆',
  '7': '₇',
  '8': '₈',
  '9': '₉',
};

function formatPrettyEquation(raw: string): string {
  return raw
    .replace(/\s+v(?=\s|$|\+)/g, '↓')
    .replace(/\s+\^(?=\s|$|\+)/g, '↑')
    .replace(/->/g, '→')
    .replace(/([A-Za-z\)])(\d+)/g, (_m, prefix: string, nums: string) =>
      prefix + nums.replace(/\d/g, (d) => SUB_DIGITS[d] ?? d)
    );
}

export function AdminCmsModal({
  open,
  chemicals,
  rules,
  experiments,
  realworldLessons,
  onClose,
  onDataChanged,
}: AdminCmsModalProps) {
  const [adminKey, setAdminKey] = useState<string>(() =>
    typeof window !== 'undefined' ? window.sessionStorage.getItem(SESSION_PIN_KEY) ?? '' : ''
  );
  const [pinInput, setPinInput] = useState<string>('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(false);

  const [tab, setTab] = useState<AdminTab>('realworld');
  const [statusMsg, setStatusMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [saving, setSaving] = useState<boolean>(false);

  // --- TAB 1: CHEMICALS FORM ---
  const [chemEditMode, setChemEditMode] = useState<boolean>(false);
  const [chemForm, setChemForm] = useState({
    id: '',
    nameVi: '',
    formula: '',
    category: 'salt' as ChemicalCategory,
    state: 'aqueous' as 'solid' | 'liquid' | 'aqueous' | 'gas',
    defaultColorHex: '#3b82f6',
    defaultOpacity: 0.45,
    containerType: 'glass_reagent',
    ghsLevel: 'safe' as GhsWarningLevel,
    sgkRef: 'KHTN 8 - KNTT',
    safetyNoteVi: 'Tuân thủ quy tắc an toàn phòng thí nghiệm KHTN.',
    isEveryday: false,
  });

  // --- TAB 2: REACTION RULES FORM ---
  const [ruleEditMode, setRuleEditMode] = useState<boolean>(false);
  const [ruleForm, setRuleForm] = useState({
    id: '',
    reactantIdsText: 'cuso4_aq, naoh_aq',
    kind: 'chemical' as 'chemical' | 'physical' | 'no_reaction',
    equationLatex: 'CuSO4 + 2NaOH -> Cu(OH)2↓ + Na2SO4',
    phenomenonVi: '',
    thermalStatus: 'neutral' as 'neutral' | 'exothermic' | 'endothermic',
    ghsLevel: 'safe' as GhsWarningLevel,
    safetyAlertVi: 'Đeo kính bảo hộ khi pha hóa chất.',
    sgkRef: 'KHTN 8 - KNTT',
    requiresHeat: false,
    liquidColorHex: '#7ac2fa',
    bubbleRate: 0,
    precipitateAmount: 0.5,
    precipitateColorHex: '#1463e6',
    pH: 7.0,
  });
  const [eqCheckResult, setEqCheckResult] = useState<{
    valid: boolean;
    message: string;
  } | null>(null);

  // --- TAB 3: EXPERIMENTS FSM FORM ---
  const [expEditMode, setExpEditMode] = useState<boolean>(false);
  const [expForm, setExpForm] = useState({
    id: '',
    grade: 8,
    titleVi: '',
    sgkRef: 'KHTN 8 - KNTT, tr. 40',
    steps: [
      {
        stepIndex: 0,
        instructionVi: 'Rót hóa chất thứ nhất vào cốc thủy tinh.',
        expectedAction: 'add_chemical' as 'add_chemical' | 'stir' | 'dip_litmus' | 'heat',
        targetChemicalId: 'cuso4_aq',
      },
      {
        stepIndex: 1,
        instructionVi: 'Thêm hóa chất thứ hai để quan sát hiện tượng.',
        expectedAction: 'add_chemical' as 'add_chemical' | 'stir' | 'dip_litmus' | 'heat',
        targetChemicalId: 'naoh_aq',
      },
    ],
  });

  // --- TAB 4: REALWORLD LESSONS FORM ---
  const [rwEditMode, setRwEditMode] = useState<boolean>(false);
  const [rwForm, setRwForm] = useState({
    id: '',
    subject: 'chemistry' as 'chemistry' | 'physics',
    grade: 8 as 6 | 7 | 8 | 9,
    title: '',
    subtitle: 'KHTN 8 • Ứng dụng thực tế',
    formula_badge: '',
    template_type: 'compare_two' as 'compare_two' | 'slider_step' | 'quiz_visual',
    leftLabel: 'Trạng thái A (Ban đầu)',
    leftResult: 'Chưa có phản ứng / hiệu ứng',
    rightLabel: 'Trạng thái B (Sau tác động)',
    rightResult: 'Hiện tượng xảy ra rõ rệt',
    sliderLabel: 'Mức điều chỉnh',
    sliderMin: 0,
    sliderMax: 100,
    sliderUnit: '%',
    quizQuestion: 'Hiện tượng chính xảy ra trong tình huống này là gì?',
    quizOptionA: 'Đáp án đúng theo bản chất khoa học',
    quizOptionB: 'Đáp án nhiễu cần phân biệt',
    mechanism_text: '',
    safety_text: '',
    step1: '',
    step2: '',
    step3: '',
    sgk_page_label: 'KHTN 8, tr. 45',
    image_url: '',
  });

  const sortedChemicals = useMemo(
    () => [...chemicals].sort((a, b) => a.nameVi.localeCompare(b.nameVi, 'vi')),
    [chemicals]
  );

  if (!open) return null;

  const notify = (kind: 'ok' | 'err', text: string) => {
    setStatusMsg({ kind, text });
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthLoading(true);
    try {
      await verifyAdminPin(pinInput.trim());
      setAdminKey(pinInput.trim());
      window.sessionStorage.setItem(SESSION_PIN_KEY, pinInput.trim());
      setPinInput('');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Xác thực thất bại.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = () => {
    setAdminKey('');
    window.sessionStorage.removeItem(SESSION_PIN_KEY);
    setStatusMsg(null);
  };

  const handleCheckEquation = async () => {
    setEqCheckResult(null);
    try {
      const res = await validateAdminEquation(adminKey, ruleForm.equationLatex);
      setEqCheckResult({ valid: res.valid, message: res.message });
    } catch (err) {
      setEqCheckResult({
        valid: false,
        message: err instanceof Error ? err.message : 'Không kiểm tra được phương trình.',
      });
    }
  };

  const handleSaveChemical = async () => {
    setSaving(true);
    try {
      const res = await saveAdminChemical(adminKey, chemForm, chemEditMode);
      await onDataChanged();
      notify('ok', `Đã lưu hóa chất "${res.id}" lên Supabase và đồng bộ giao diện.`);
      setChemEditMode(false);
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Lỗi lưu hóa chất.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveRule = async () => {
    setSaving(true);
    try {
      const reactantIds = ruleForm.reactantIdsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const payload = {
        id: ruleForm.id,
        reactantIds,
        kind: ruleForm.kind,
        tier: 'tier1_sgk_verified',
        equationLatex: ruleForm.kind === 'chemical' ? ruleForm.equationLatex : null,
        phenomenonVi: ruleForm.phenomenonVi,
        thermalStatus: ruleForm.thermalStatus,
        ghsLevel: ruleForm.ghsLevel,
        safetyAlertVi: ruleForm.safetyAlertVi,
        sgkRef: ruleForm.sgkRef,
        requiresHeat: ruleForm.requiresHeat,
        targetVisual: {
          liquidLevel: 0.6,
          liquidColorHex: ruleForm.liquidColorHex,
          liquidOpacity: 0.55,
          bubbleRate: Number(ruleForm.bubbleRate),
          bubbleColorHex: '#ffffff',
          precipitateAmount: Number(ruleForm.precipitateAmount),
          precipitateColorHex: ruleForm.precipitateColorHex,
          smokeLevel: 0,
          temperatureC: ruleForm.thermalStatus === 'exothermic' ? 42 : 25,
          pH: Number(ruleForm.pH),
          burnerOn: ruleForm.requiresHeat,
          progress: 100,
        },
        verifiedByTeacher: true,
      };
      const res = await saveAdminRule(adminKey, payload, ruleEditMode);
      await onDataChanged();
      notify('ok', `Đã lưu quy tắc phản ứng "${res.id}" (cân bằng nguyên tử hợp lệ) lên Supabase.`);
      setRuleEditMode(false);
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Lỗi lưu quy tắc phản ứng.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveExperiment = async () => {
    setSaving(true);
    try {
      const payload = {
        id: expForm.id,
        grade: Number(expForm.grade),
        titleVi: expForm.titleVi,
        sgkRef: expForm.sgkRef,
        steps: expForm.steps.map((s, idx) => ({ ...s, stepIndex: idx })),
        quizQuestions: [],
      };
      const res = await saveAdminExperiment(adminKey, payload, expEditMode);
      await onDataChanged();
      notify('ok', `Đã lưu bài thực hành SGK "${res.id}" — hiển thị ngay trong Dropdown Thực hành SGK.`);
      setExpEditMode(false);
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Lỗi lưu bài thực hành.');
    } finally {
      setSaving(false);
    }
  };

  const handleImageUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1.5 * 1024 * 1024) {
      notify('err', 'Ảnh tải lên quá lớn (> 1.5 MB). Vui lòng chọn ảnh gọn hơn.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setRwForm((prev) => ({ ...prev, image_url: reader.result as string }));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveRealWorld = async () => {
    setSaving(true);
    try {
      const template_config =
        rwForm.template_type === 'compare_two'
          ? {
              leftLabel: rwForm.leftLabel,
              leftResult: rwForm.leftResult,
              rightLabel: rwForm.rightLabel,
              rightResult: rwForm.rightResult,
            }
          : rwForm.template_type === 'slider_step'
            ? {
                sliderLabel: rwForm.sliderLabel,
                min: Number(rwForm.sliderMin),
                max: Number(rwForm.sliderMax),
                unit: rwForm.sliderUnit,
              }
            : {
                question: rwForm.quizQuestion,
                correctOption: rwForm.quizOptionA,
                distractorOption: rwForm.quizOptionB,
              };

      const payload = {
        id: rwForm.id,
        subject: rwForm.subject,
        grade: Number(rwForm.grade),
        title: rwForm.title,
        subtitle: rwForm.subtitle,
        formula_badge: rwForm.formula_badge,
        template_type: rwForm.template_type,
        template_config,
        mechanism_text: rwForm.mechanism_text,
        safety_text: rwForm.safety_text,
        narration_steps: {
          step1: rwForm.step1,
          step2: rwForm.step2,
          step3: rwForm.step3,
        },
        sgk_page_label: rwForm.sgk_page_label,
        image_url: rwForm.image_url,
        linked_rule_ids: [],
        is_active: true,
      };
      const res = await saveAdminRealWorldLesson(adminKey, payload, rwEditMode);
      await onDataChanged();
      notify(
        'ok',
        `Đã lưu bài Ứng dụng Thực tế "${res.id}" — xuất hiện ngay trong tab Ứng dụng Thực tế kèm giọng đọc!`
      );
      setRwEditMode(false);
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Lỗi lưu bài Ứng dụng Thực tế.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      data-testid="admin-cms-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-2 backdrop-blur-xs sm:p-5"
      onClick={onClose}
    >
      <div
        className="flex h-[90vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-[#F6F8FB] text-slate-900 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Daylight Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-indigo-200 bg-indigo-50 text-indigo-600">
              <SlidersHorizontal className="h-4.5 w-4.5" />
            </div>
            <div>
              <h2 className="text-sm font-extrabold text-slate-900">
                Quản trị Nội dung LabX 3D (Admin CMS — Supabase)
              </h2>
              <p className="text-xs text-slate-500">
                Thêm/sửa trực tiếp Hóa chất, Quy tắc phản ứng, Bài thực hành SGK &amp; Ứng dụng Thực tế không cần viết code
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {adminKey && (
              <>
                <button
                  type="button"
                  onClick={() => void onDataChanged()}
                  className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Đồng bộ Supabase
                </button>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 cursor-pointer"
                >
                  Khóa phiên
                </button>
              </>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng cửa sổ quản trị"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* AUTH GATE OR 4-TAB PORTAL */}
        {!adminKey ? (
          <div className="flex flex-1 items-center justify-center p-6">
            <form
              onSubmit={handleLogin}
              className="w-full max-w-md space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600 border border-blue-200">
                  <Lock className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-slate-900">
                    Xác thực Quản trị viên / Giáo viên
                  </h3>
                  <p className="text-xs text-slate-500">
                    Nhập Mã PIN Quản trị cấu hình trong biến môi trường máy chủ
                  </p>
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-bold text-slate-700">
                  Mã PIN Quản trị (`X-Admin-Key`)
                </label>
                <div className="relative">
                  <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="password"
                    data-testid="admin-pin-input"
                    value={pinInput}
                    onChange={(e) => setPinInput(e.target.value)}
                    placeholder="Nhập mã PIN quản trị..."
                    required
                    className="w-full rounded-xl border border-slate-300 bg-slate-50 py-2.5 pl-9 pr-3 text-sm text-slate-900 outline-none focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-100"
                  />
                </div>
              </div>

              {authError && (
                <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-800">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600" />
                  <span>{authError}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={authLoading || !pinInput.trim()}
                data-testid="admin-pin-submit"
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-bold text-white shadow-xs hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
              >
                <ShieldCheck className="h-4 w-4" />
                {authLoading ? 'Đang kiểm tra...' : 'Mở trang Quản trị'}
              </button>
            </form>
          </div>
        ) : (
          <div className="flex min-h-0 flex-1 flex-col">
            {/* 4 Daylight Tabs */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-5 py-2.5">
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    { id: 'chemicals', label: `Hóa chất (${chemicals.length})`, icon: FlaskConical },
                    { id: 'rules', label: `Quy tắc Phản ứng (${rules.length})`, icon: ShieldCheck },
                    { id: 'experiments', label: `Bài Thực hành SGK (${experiments.length})`, icon: BookOpen },
                    { id: 'realworld', label: `Bài Ứng dụng Thực tế (${realworldLessons.length})`, icon: Compass },
                  ] as const
                ).map((t) => {
                  const Icon = t.icon;
                  const active = tab === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      data-testid={`admin-tab-${t.id}`}
                      onClick={() => {
                        setTab(t.id);
                        setStatusMsg(null);
                      }}
                      className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                        active
                          ? 'bg-blue-600 text-white shadow-xs'
                          : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      <span>{t.label}</span>
                    </button>
                  );
                })}
              </div>

              {statusMsg && (
                <div
                  className={`flex items-center gap-1.5 rounded-lg border px-3 py-1 text-xs font-semibold ${
                    statusMsg.kind === 'ok'
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                      : 'border-rose-200 bg-rose-50 text-rose-800'
                  }`}
                >
                  {statusMsg.kind === 'ok' ? (
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                  ) : (
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-rose-600" />
                  )}
                  <span>{statusMsg.text}</span>
                </div>
              )}
            </div>

            {/* TAB CONTENT BODY */}
            <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 overflow-y-auto p-4 lg:grid-cols-12">
              {/* ==================== TAB 1: CHEMICALS ==================== */}
              {tab === 'chemicals' && (
                <>
                  <div className="space-y-2 rounded-2xl border border-slate-200 bg-white p-3.5 lg:col-span-5 lg:max-h-[68vh] lg:overflow-y-auto">
                    <p className="text-xs font-extrabold uppercase tracking-wide text-slate-500">
                      Danh sách hóa chất trên Supabase ({chemicals.length})
                    </p>
                    {sortedChemicals.map((c) => (
                      <div
                        key={c.id}
                        className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setChemEditMode(true);
                            setChemForm({
                              id: c.id,
                              nameVi: c.nameVi,
                              formula: c.formula,
                              category: c.category,
                              state: c.state,
                              defaultColorHex: c.defaultColorHex,
                              defaultOpacity: c.defaultOpacity,
                              containerType: c.containerType ?? 'glass_reagent',
                              ghsLevel: c.ghsLevel,
                              sgkRef: c.sgkRef ?? '',
                              safetyNoteVi: c.safetyNoteVi,
                              isEveryday: Boolean(c.isEveryday),
                            });
                          }}
                          className="min-w-0 flex-1 text-left cursor-pointer"
                        >
                          <p className="truncate font-bold text-slate-900">
                            {c.nameVi} <span className="font-mono text-blue-700">({c.formula})</span>
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {c.id} • {c.category} • {c.ghsLevel}
                          </p>
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await deleteAdminChemical(adminKey, c.id);
                              await onDataChanged();
                              notify('ok', `Đã xóa hóa chất ${c.id}.`);
                            } catch (err) {
                              notify('err', err instanceof Error ? err.message : 'Lỗi xóa.');
                            }
                          }}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                          title="Xóa hóa chất"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>

                  <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 lg:col-span-7">
                    <h3 className="text-sm font-extrabold text-slate-900">
                      {chemEditMode ? `Chỉnh sửa hóa chất: ${chemForm.id}` : 'Thêm hóa chất mới (Chuẩn IUPAC GDPT 2018)'}
                    </h3>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <label className="text-xs font-semibold text-slate-700">
                        Mã ID (vd: znso4_aq)
                        <input
                          value={chemForm.id}
                          onChange={(e) => setChemForm({ ...chemForm, id: e.target.value })}
                          className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                        />
                      </label>
                      <label className="text-xs font-semibold text-slate-700">
                        Tên IUPAC (vd: Zinc sulfate)
                        <input
                          value={chemForm.nameVi}
                          onChange={(e) => setChemForm({ ...chemForm, nameVi: e.target.value })}
                          className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                        />
                      </label>
                      <label className="text-xs font-semibold text-slate-700">
                        Công thức (vd: ZnSO4)
                        <input
                          value={chemForm.formula}
                          onChange={(e) => setChemForm({ ...chemForm, formula: e.target.value })}
                          className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono text-xs"
                        />
                      </label>
                      <label className="text-xs font-semibold text-slate-700">
                        Nhóm chất
                        <select
                          value={chemForm.category}
                          onChange={(e) => setChemForm({ ...chemForm, category: e.target.value as ChemicalCategory })}
                          className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                        >
                          <option value="acid">Acid</option>
                          <option value="base">Base</option>
                          <option value="oxide">Oxide</option>
                          <option value="salt">Muối (Salt)</option>
                          <option value="metal">Kim loại (Metal)</option>
                          <option value="indicator">Chỉ thị</option>
                          <option value="everyday">Đời thường</option>
                        </select>
                      </label>
                      <label className="text-xs font-semibold text-slate-700">
                        Màu hiển thị 3D
                        <input
                          type="color"
                          value={chemForm.defaultColorHex}
                          onChange={(e) => setChemForm({ ...chemForm, defaultColorHex: e.target.value })}
                          className="mt-1 h-8 w-full rounded-lg border border-slate-300 p-0.5"
                        />
                      </label>
                      <label className="text-xs font-semibold text-slate-700">
                        Mức cảnh báo GHS
                        <select
                          value={chemForm.ghsLevel}
                          onChange={(e) => setChemForm({ ...chemForm, ghsLevel: e.target.value as GhsWarningLevel })}
                          className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                        >
                          <option value="safe">An toàn (safe)</option>
                          <option value="irritant">Kích ứng (irritant)</option>
                          <option value="corrosive">Ăn mòn (corrosive)</option>
                          <option value="flammable">Dễ cháy (flammable)</option>
                          <option value="toxic">Độc hại (toxic)</option>
                        </select>
                      </label>
                    </div>
                    <label className="block text-xs font-semibold text-slate-700">
                      Ghi chú an toàn
                      <textarea
                        rows={2}
                        value={chemForm.safetyNoteVi}
                        onChange={(e) => setChemForm({ ...chemForm, safetyNoteVi: e.target.value })}
                        className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                      />
                    </label>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handleSaveChemical()}
                      className="flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
                    >
                      <Save className="h-3.5 w-3.5" />
                      Lưu hóa chất lên Supabase
                    </button>
                  </div>
                </>
              )}

              {/* ==================== TAB 2: REACTION RULES ==================== */}
              {tab === 'rules' && (
                <>
                  <div className="space-y-2 rounded-2xl border border-slate-200 bg-white p-3.5 lg:col-span-5 lg:max-h-[68vh] lg:overflow-y-auto">
                    <p className="text-xs font-extrabold uppercase tracking-wide text-slate-500">
                      Quy tắc phản ứng Tầng 1 ({rules.length})
                    </p>
                    {rules.map((r) => (
                      <div
                        key={r.id}
                        className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setRuleEditMode(true);
                            setRuleForm({
                              id: r.id,
                              reactantIdsText: r.reactantIds.join(', '),
                              kind: (r.result.kind === 'out_of_scope' ? 'chemical' : r.result.kind) as
                                | 'chemical'
                                | 'physical'
                                | 'no_reaction',
                              equationLatex: r.result.equationLatex ?? '',
                              phenomenonVi: r.result.phenomenonVi,
                              thermalStatus: r.result.thermalStatus,
                              ghsLevel: r.result.ghsLevel,
                              safetyAlertVi: r.result.safetyAlertVi,
                              sgkRef: r.result.sgkRef ?? '',
                              requiresHeat: Boolean(r.requiresHeat),
                              liquidColorHex: r.result.targetVisual.liquidColorHex,
                              bubbleRate: r.result.targetVisual.bubbleRate,
                              precipitateAmount: r.result.targetVisual.precipitateAmount,
                              precipitateColorHex: r.result.targetVisual.precipitateColorHex,
                              pH: r.result.targetVisual.pH ?? 7.0,
                            });
                            setEqCheckResult(null);
                          }}
                          className="min-w-0 flex-1 text-left cursor-pointer"
                        >
                          <p className="truncate font-bold text-slate-900">
                            {r.result.equationLatex
                              ? formatPrettyEquation(r.result.equationLatex)
                              : r.id}
                          </p>
                          <p className="truncate text-[11px] text-slate-500">
                            {r.reactantIds.join(' + ')} • {r.result.sgkRef || r.result.kind}
                          </p>
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await deleteAdminRule(adminKey, r.id);
                              await onDataChanged();
                              notify('ok', `Đã xóa quy tắc ${r.id}.`);
                            } catch (err) {
                              notify('err', err instanceof Error ? err.message : 'Lỗi xóa.');
                            }
                          }}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>

                  <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 lg:col-span-7">
                    <h3 className="text-sm font-extrabold text-slate-900">
                      {ruleEditMode ? `Sửa quy tắc: ${ruleForm.id}` : 'Thêm quy tắc phản ứng mới (Kiểm định cân bằng nguyên tử)'}
                    </h3>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <label className="text-xs font-semibold text-slate-700">
                        Mã quy tắc (vd: rule_zn_hcl)
                        <input
                          value={ruleForm.id}
                          onChange={(e) => setRuleForm({ ...ruleForm, id: e.target.value })}
                          className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                        />
                      </label>
                      <label className="text-xs font-semibold text-slate-700">
                        Cặp mã hóa chất (cách nhau dấu phẩy)
                        <input
                          value={ruleForm.reactantIdsText}
                          onChange={(e) => setRuleForm({ ...ruleForm, reactantIdsText: e.target.value })}
                          className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono text-xs"
                        />
                      </label>
                    </div>

                    <div className="rounded-xl border border-blue-200 bg-blue-50/60 p-3">
                      <label className="block text-xs font-bold text-blue-900">
                        Phương trình hóa học (Bắt buộc cân bằng nguyên tử trước khi lưu)
                      </label>
                      <div className="mt-1.5 flex flex-wrap gap-2">
                        <input
                          value={ruleForm.equationLatex}
                          onChange={(e) => {
                            setRuleForm({ ...ruleForm, equationLatex: e.target.value });
                            setEqCheckResult(null);
                          }}
                          placeholder="vd: Zn + 2HCl -> ZnCl2 + H2↑"
                          className="min-w-0 flex-1 rounded-lg border border-blue-200 bg-white px-2.5 py-1.5 font-mono text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => void handleCheckEquation()}
                          className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-blue-700 cursor-pointer"
                        >
                          Kiểm tra cân bằng nguyên tử
                        </button>
                      </div>
                      {eqCheckResult && (
                        <p
                          className={`mt-2 text-xs font-semibold ${
                            eqCheckResult.valid ? 'text-emerald-700' : 'text-rose-700'
                          }`}
                        >
                          {eqCheckResult.valid ? '✓ ' : '✗ '}
                          {eqCheckResult.message}
                        </p>
                      )}
                    </div>

                    <label className="block text-xs font-semibold text-slate-700">
                      Hiện tượng quan sát chuẩn SGK
                      <textarea
                        rows={2}
                        value={ruleForm.phenomenonVi}
                        onChange={(e) => setRuleForm({ ...ruleForm, phenomenonVi: e.target.value })}
                        className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                      />
                    </label>

                    <div className="grid gap-3 sm:grid-cols-4">
                      <label className="text-xs font-semibold text-slate-700">
                        Màu dung dịch
                        <input
                          type="color"
                          value={ruleForm.liquidColorHex}
                          onChange={(e) => setRuleForm({ ...ruleForm, liquidColorHex: e.target.value })}
                          className="mt-1 h-8 w-full rounded-lg border border-slate-300 p-0.5"
                        />
                      </label>
                      <label className="text-xs font-semibold text-slate-700">
                        Tốc độ bọt (0–1)
                        <input
                          type="number"
                          step="0.1"
                          min="0"
                          max="1"
                          value={ruleForm.bubbleRate}
                          onChange={(e) => setRuleForm({ ...ruleForm, bubbleRate: Number(e.target.value) })}
                          className="mt-1 w-full rounded-lg border border-slate-300 px-2 py-1.5 text-xs"
                        />
                      </label>
                      <label className="text-xs font-semibold text-slate-700">
                        Kết tủa (0–1)
                        <input
                          type="number"
                          step="0.1"
                          min="0"
                          max="1"
                          value={ruleForm.precipitateAmount}
                          onChange={(e) => setRuleForm({ ...ruleForm, precipitateAmount: Number(e.target.value) })}
                          className="mt-1 w-full rounded-lg border border-slate-300 px-2 py-1.5 text-xs"
                        />
                      </label>
                      <label className="text-xs font-semibold text-slate-700">
                        pH sau PƯ
                        <input
                          type="number"
                          step="0.1"
                          min="0"
                          max="14"
                          value={ruleForm.pH}
                          onChange={(e) => setRuleForm({ ...ruleForm, pH: Number(e.target.value) })}
                          className="mt-1 w-full rounded-lg border border-slate-300 px-2 py-1.5 text-xs"
                        />
                      </label>
                    </div>

                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handleSaveRule()}
                      className="flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
                    >
                      <Save className="h-3.5 w-3.5" />
                      Lưu quy tắc phản ứng lên Supabase
                    </button>
                  </div>
                </>
              )}

              {/* ==================== TAB 3: EXPERIMENTS FSM ==================== */}
              {tab === 'experiments' && (
                <>
                  <div className="space-y-2 rounded-2xl border border-slate-200 bg-white p-3.5 lg:col-span-5 lg:max-h-[68vh] lg:overflow-y-auto">
                    <p className="text-xs font-extrabold uppercase tracking-wide text-slate-500">
                      Bài Thực hành SGK FSM ({experiments.length})
                    </p>
                    {experiments.map((ex) => (
                      <div
                        key={ex.id}
                        className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setExpEditMode(true);
                            setExpForm({
                              id: ex.id,
                              grade: ex.grade,
                              titleVi: ex.titleVi,
                              sgkRef: ex.sgkRef,
                              steps: ex.steps.map((s) => ({
                                stepIndex: s.stepIndex,
                                instructionVi: s.instructionVi,
                                expectedAction: (s.expectedAction as
                                  | 'add_chemical'
                                  | 'stir'
                                  | 'dip_litmus'
                                  | 'heat') ?? 'add_chemical',
                                targetChemicalId: s.targetChemicalId ?? 'cuso4_aq',
                              })),
                            });
                          }}
                          className="min-w-0 flex-1 text-left cursor-pointer"
                        >
                          <p className="truncate font-bold text-slate-900">
                            [KHTN {ex.grade}] {ex.titleVi}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {ex.sgkRef} • {ex.steps.length} bước FSM
                          </p>
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await deleteAdminExperiment(adminKey, ex.id);
                              await onDataChanged();
                              notify('ok', `Đã xóa bài thực hành ${ex.id}.`);
                            } catch (err) {
                              notify('err', err instanceof Error ? err.message : 'Lỗi xóa.');
                            }
                          }}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>

                  <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 lg:col-span-7">
                    <h3 className="text-sm font-extrabold text-slate-900">
                      {expEditMode ? `Sửa bài thực hành: ${expForm.id}` : 'Thêm Bài Thực hành SGK mới (Tự cập nhật Dropdown)'}
                    </h3>
                    <div className="grid gap-3 sm:grid-cols-3">
                      <label className="text-xs font-semibold text-slate-700">
                        Mã bài (vd: exp_khtn8_zn_hcl)
                        <input
                          value={expForm.id}
                          onChange={(e) => setExpForm({ ...expForm, id: e.target.value })}
                          className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                        />
                      </label>
                      <label className="text-xs font-semibold text-slate-700">
                        Lớp (6–9)
                        <select
                          value={expForm.grade}
                          onChange={(e) => setExpForm({ ...expForm, grade: Number(e.target.value) })}
                          className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                        >
                          {[6, 7, 8, 9].map((g) => (
                            <option key={g} value={g}>KHTN {g}</option>
                          ))}
                        </select>
                      </label>
                      <label className="text-xs font-semibold text-slate-700">
                        Trang SGK
                        <input
                          value={expForm.sgkRef}
                          onChange={(e) => setExpForm({ ...expForm, sgkRef: e.target.value })}
                          className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                        />
                      </label>
                    </div>
                    <label className="block text-xs font-semibold text-slate-700">
                      Tên bài thực hành
                      <input
                        value={expForm.titleVi}
                        onChange={(e) => setExpForm({ ...expForm, titleVi: e.target.value })}
                        placeholder="vd: Thí nghiệm kẽm Zn tác dụng với dung dịch HCl sinh khí H₂"
                        className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                      />
                    </label>
                    <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-800">Các bước chấm điểm FSM</span>
                        <button
                          type="button"
                          onClick={() =>
                            setExpForm((prev) => ({
                              ...prev,
                              steps: [
                                ...prev.steps,
                                {
                                  stepIndex: prev.steps.length,
                                  instructionVi: 'Bước thao tác mới...',
                                  expectedAction: 'add_chemical',
                                  targetChemicalId: 'hcl_aq',
                                },
                              ],
                            }))
                          }
                          className="flex items-center gap-1 rounded-lg bg-white border border-slate-300 px-2 py-1 text-[11px] font-bold text-blue-700 cursor-pointer"
                        >
                          <Plus className="h-3 w-3" /> Thêm bước
                        </button>
                      </div>
                      {expForm.steps.map((st, idx) => (
                        <div key={idx} className="grid gap-2 sm:grid-cols-12">
                          <select
                            value={st.expectedAction}
                            onChange={(e) => {
                              const next = [...expForm.steps];
                              next[idx] = {
                                ...next[idx],
                                expectedAction: e.target.value as 'add_chemical' | 'stir' | 'dip_litmus' | 'heat',
                              };
                              setExpForm({ ...expForm, steps: next });
                            }}
                            className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs sm:col-span-3"
                          >
                            <option value="add_chemical">Thêm chất</option>
                            <option value="stir">Khuấy đều</option>
                            <option value="dip_litmus">Nhúng quỳ tím</option>
                            <option value="heat">Đun nóng</option>
                          </select>
                          <select
                            value={st.targetChemicalId}
                            onChange={(e) => {
                              const next = [...expForm.steps];
                              next[idx] = { ...next[idx], targetChemicalId: e.target.value };
                              setExpForm({ ...expForm, steps: next });
                            }}
                            className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs sm:col-span-3"
                          >
                            {sortedChemicals.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.formula} ({c.id})
                              </option>
                            ))}
                          </select>
                          <input
                            value={st.instructionVi}
                            onChange={(e) => {
                              const next = [...expForm.steps];
                              next[idx] = { ...next[idx], instructionVi: e.target.value };
                              setExpForm({ ...expForm, steps: next });
                            }}
                            className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs sm:col-span-6"
                          />
                        </div>
                      ))}
                    </div>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handleSaveExperiment()}
                      className="flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
                    >
                      <Save className="h-3.5 w-3.5" />
                      Lưu bài thực hành SGK
                    </button>
                  </div>
                </>
              )}

              {/* ==================== TAB 4: REALWORLD LESSONS ==================== */}
              {tab === 'realworld' && (
                <>
                  <div className="space-y-2 rounded-2xl border border-slate-200 bg-white p-3.5 lg:col-span-4 lg:max-h-[68vh] lg:overflow-y-auto">
                    <p className="text-xs font-extrabold uppercase tracking-wide text-slate-500">
                      Bài Thực tế động trên Supabase ({realworldLessons.length})
                    </p>
                    {realworldLessons.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4 text-center text-xs text-slate-500">
                        Chưa có bài tùy biến nào ngoài 20 bài mặc định. Hãy điền biểu mẫu bên phải để thêm bài mới không cần code!
                      </div>
                    ) : (
                      realworldLessons.map((item) => (
                        <div
                          key={item.id}
                          className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs"
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setRwEditMode(true);
                              setRwForm((prev) => ({
                                ...prev,
                                id: item.id,
                                subject: item.subject,
                                grade: item.grade,
                                title: item.title,
                                subtitle: item.subtitle,
                                formula_badge: item.formula_badge,
                                template_type: item.template_type,
                                mechanism_text: item.mechanism_text,
                                safety_text: item.safety_text,
                                step1: item.narration_steps?.step1 ?? '',
                                step2: item.narration_steps?.step2 ?? '',
                                step3: item.narration_steps?.step3 ?? '',
                                sgk_page_label: item.sgk_page_label,
                                image_url: item.image_url,
                              }));
                            }}
                            className="min-w-0 flex-1 text-left cursor-pointer"
                          >
                            <p className="truncate font-bold text-slate-900">{item.title}</p>
                            <p className="text-[11px] text-slate-500">
                              KHTN {item.grade} • {item.template_type}
                            </p>
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                await deleteAdminRealWorldLesson(adminKey, item.id);
                                await onDataChanged();
                                notify('ok', `Đã xóa bài ${item.id}.`);
                              } catch (err) {
                                notify('err', err instanceof Error ? err.message : 'Lỗi xóa.');
                              }
                            }}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))
                    )}
                  </div>

                  <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 lg:col-span-8">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-sm font-extrabold text-slate-900">
                        {rwEditMode
                          ? `Chỉnh sửa bài: ${rwForm.id}`
                          : 'Tạo Bài Ứng dụng Thực tế mới (3 khuôn tương tác + Giọng đọc 3 bước)'}
                      </h3>
                      <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700 border border-emerald-200">
                        Lưu xong hiện ngay ở Tab Ứng dụng Thực tế
                      </span>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-4">
                      <label className="text-xs font-semibold text-slate-700">
                        Mã ID (vd: rw_muoi_tan)
                        <input
                          value={rwForm.id}
                          onChange={(e) => setRwForm({ ...rwForm, id: e.target.value })}
                          placeholder="rw_bai_moi"
                          className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                        />
                      </label>
                      <label className="text-xs font-semibold text-slate-700">
                        Phân môn
                        <select
                          value={rwForm.subject}
                          onChange={(e) =>
                            setRwForm({ ...rwForm, subject: e.target.value as 'chemistry' | 'physics' })
                          }
                          className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                        >
                          <option value="chemistry">Hóa học</option>
                          <option value="physics">Vật lí</option>
                        </select>
                      </label>
                      <label className="text-xs font-semibold text-slate-700">
                        Lớp (6–9)
                        <select
                          value={rwForm.grade}
                          onChange={(e) =>
                            setRwForm({ ...rwForm, grade: Number(e.target.value) as 6 | 7 | 8 | 9 })
                          }
                          className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                        >
                          {[6, 7, 8, 9].map((g) => (
                            <option key={g} value={g}>Lớp {g}</option>
                          ))}
                        </select>
                      </label>
                      <label className="text-xs font-semibold text-slate-700">
                        Khuôn tương tác
                        <select
                          value={rwForm.template_type}
                          onChange={(e) =>
                            setRwForm({
                              ...rwForm,
                              template_type: e.target.value as 'compare_two' | 'slider_step' | 'quiz_visual',
                            })
                          }
                          className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-semibold text-blue-800"
                        >
                          <option value="compare_two">1. So sánh 2 bên (compare_two)</option>
                          <option value="slider_step">2. Thanh trượt / bước (slider_step)</option>
                          <option value="quiz_visual">3. Ảnh + Câu hỏi (quiz_visual)</option>
                        </select>
                      </label>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <label className="text-xs font-semibold text-slate-700">
                        Tiêu đề bài giảng
                        <input
                          value={rwForm.title}
                          onChange={(e) => setRwForm({ ...rwForm, title: e.target.value })}
                          placeholder="vd: Pha nước muối sinh lí 0,9% đúng nồng độ"
                          className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                        />
                      </label>
                      <label className="text-xs font-semibold text-slate-700">
                        Công thức / Phương trình nổi bật
                        <input
                          value={rwForm.formula_badge}
                          onChange={(e) => setRwForm({ ...rwForm, formula_badge: e.target.value })}
                          placeholder="vd: C% = (m_ct / m_dd) × 100%"
                          className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono text-xs"
                        />
                      </label>
                    </div>

                    {/* Ảnh minh họa: URL / Upload ảnh / Chọn hình SGK có sẵn */}
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2">
                      <p className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                        <ImageIcon className="h-3.5 w-3.5 text-blue-600" />
                        Ảnh minh họa hoặc Hình đối chiếu SGK
                      </p>
                      <div className="grid gap-2 sm:grid-cols-3">
                        <input
                          value={rwForm.image_url}
                          onChange={(e) => setRwForm({ ...rwForm, image_url: e.target.value })}
                          placeholder="Dán URL ảnh hoặc chọn SGK..."
                          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                        />
                        <select
                          value=""
                          onChange={(e) => {
                            if (e.target.value) setRwForm({ ...rwForm, image_url: e.target.value });
                          }}
                          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                        >
                          <option value="">-- Chọn từ 22 hình SGK --</option>
                          {SGK_FIGURES_INDEX.map((f) => (
                            <option key={f.id} value={f.image_path}>
                              KHTN {f.grade} tr.{f.printed_page} — {f.id}
                            </option>
                          ))}
                        </select>
                        <label className="flex items-center justify-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-bold text-blue-800 hover:bg-blue-100 cursor-pointer">
                          <Upload className="h-3.5 w-3.5" />
                          <span>Tải ảnh từ máy</span>
                          <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
                        </label>
                      </div>
                    </div>

                    {/* Lời giảng 3 bước (Tự phát giọng đọc tiếng Việt) */}
                    <div className="grid gap-2.5 sm:grid-cols-3">
                      <label className="text-xs font-semibold text-slate-700">
                        Lời giảng Bước 1 (Tình huống)
                        <textarea
                          rows={2}
                          value={rwForm.step1}
                          onChange={(e) => setRwForm({ ...rwForm, step1: e.target.value })}
                          placeholder="Đặt vấn đề đời sống..."
                          className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                        />
                      </label>
                      <label className="text-xs font-semibold text-slate-700">
                        Lời giảng Bước 2 (Cơ chế)
                        <textarea
                          rows={2}
                          value={rwForm.step2}
                          onChange={(e) => setRwForm({ ...rwForm, step2: e.target.value })}
                          placeholder="Giải thích nguyên lý KHTN..."
                          className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                        />
                      </label>
                      <label className="text-xs font-semibold text-slate-700">
                        Lời giảng Bước 3 (Nhiệm vụ HS)
                        <textarea
                          rows={2}
                          value={rwForm.step3}
                          onChange={(e) => setRwForm({ ...rwForm, step3: e.target.value })}
                          placeholder="Giao thao tác cho học sinh..."
                          className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                        />
                      </label>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <label className="text-xs font-semibold text-slate-700">
                        Cơ chế khoa học
                        <textarea
                          rows={2}
                          value={rwForm.mechanism_text}
                          onChange={(e) => setRwForm({ ...rwForm, mechanism_text: e.target.value })}
                          className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                        />
                      </label>
                      <label className="text-xs font-semibold text-slate-700">
                        Lưu ý an toàn đời sống
                        <textarea
                          rows={2}
                          value={rwForm.safety_text}
                          onChange={(e) => setRwForm({ ...rwForm, safety_text: e.target.value })}
                          className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                        />
                      </label>
                    </div>

                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handleSaveRealWorld()}
                      className="flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                    >
                      <Save className="h-3.5 w-3.5" />
                      Lưu bài Ứng dụng Thực tế lên Supabase
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
