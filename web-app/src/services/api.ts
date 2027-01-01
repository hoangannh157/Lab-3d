import experimentsJson from '../data/experiments.json';
import { CHEMICAL_CATALOG, TIER1_RULES } from '../engine/ruleEngine';
import type {
  Chemical,
  ExperimentFSM,
  ReactionResult,
  ReactionRuleRecord,
  SgkCitation,
} from '../types/lab';

const API_BASE =
  (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '') ?? '';

/**
 * Trên Web Production (Vercel all-in-one), VITE_API_BASE_URL để trống ("") -> gọi same-origin `/api/...`.
 * Khi đóng gói Android Capacitor APK, build sẽ truyền `VITE_API_BASE_URL=https://labx3d.vercel.app`.
 */
function canCallApi(): boolean {
  if (API_BASE) return true;
  return typeof window !== 'undefined' && window.location.protocol.startsWith('http');
}

function apiUrl(path: string): string {
  return `${API_BASE}${path}`;
}

const SESSION_KEY = 'labx3d_anonymous_session_id';

export function getOrCreateAnonymousSessionId(): string {
  if (typeof window === 'undefined') return 'guest_ssr';
  const existing = window.localStorage.getItem(SESSION_KEY);
  if (existing) return existing;
  const randomPart = Math.random().toString(36).slice(2, 10);
  const created = `guest_${Date.now().toString(36)}_${randomPart}`;
  window.localStorage.setItem(SESSION_KEY, created);
  return created;
}

export interface DynamicRealWorldLesson {
  id: string;
  subject: 'chemistry' | 'physics';
  grade: 6 | 7 | 8 | 9;
  title: string;
  subtitle: string;
  formula_badge: string;
  template_type: 'compare_two' | 'slider_step' | 'quiz_visual';
  template_config: Record<string, unknown>;
  mechanism_text: string;
  safety_text: string;
  narration_steps: {
    step1?: string;
    step2?: string;
    step3?: string;
  };
  sgk_page_label: string;
  image_url: string;
  linked_rule_ids: string[];
  is_active: boolean;
}

export interface CatalogResponse {
  chemicals: Chemical[];
  rules: ReactionRuleRecord[];
  experiments: ExperimentFSM[];
  realworldLessons: DynamicRealWorldLesson[];
  source: 'remote_api' | 'local_instant_catalog';
}

export interface AiExplanationResponse {
  explanation_vi: string;
  citations?: SgkCitation[];
  sgk_citations: string[];
  rag_version?: string;
  retrieved_chunks_count?: number;
  cache_hit: boolean;
  source: string;
  latency_ms: number;
}

export interface SessionSubmitPayload {
  class_code?: string;
  student_alias?: string;
  experiment_id?: string;
  safety_violation_count: number;
  fsm_score: number;
  quiz_score: number;
  duration_seconds: number;
}

export interface SessionSubmitResponse {
  status: string;
  storage: string;
}

/**
 * Phòng thủ Cold-start:
 * Luôn sẵn sàng với gói dữ liệu cục bộ (~0 ms) và đồng bộ bất đồng bộ từ FastAPI GET /api/catalog.
 */
export async function fetchCatalogWithFallback(
  forceRefresh = false
): Promise<CatalogResponse> {
  const localExps = experimentsJson as ExperimentFSM[];
  if (!canCallApi()) {
    return {
      chemicals: CHEMICAL_CATALOG,
      rules: TIER1_RULES,
      experiments: localExps,
      realworldLessons: [],
      source: 'local_instant_catalog',
    };
  }

  try {
    const controller = new AbortController();
    // Chờ tối đa 6s để chịu được cold-start mà không làm treo UI 3D
    const timeout = window.setTimeout(() => controller.abort(), 6000);
    const url = apiUrl(`/api/catalog/all${forceRefresh ? '?refresh=true' : ''}`);
    const response = await fetch(url, {
      signal: controller.signal,
    });
    window.clearTimeout(timeout);

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    const payload = (await response.json()) as {
      chemicals?: Chemical[];
      rules?: ReactionRuleRecord[];
      experiments?: ExperimentFSM[];
      realworld_lessons?: DynamicRealWorldLesson[];
    };
    if (Array.isArray(payload.chemicals) && Array.isArray(payload.rules)) {
      return {
        chemicals: payload.chemicals,
        rules: payload.rules,
        experiments:
          Array.isArray(payload.experiments) && payload.experiments.length > 0
            ? payload.experiments
            : localExps,
        realworldLessons: Array.isArray(payload.realworld_lessons)
          ? payload.realworld_lessons
          : [],
        source: 'remote_api',
      };
    }
  } catch {
    // Fallback an toàn giữ phản hồi 3D tức thì ~0 ms
  }

  return {
    chemicals: CHEMICAL_CATALOG,
    rules: TIER1_RULES,
    experiments: localExps,
    realworldLessons: [],
    source: 'local_instant_catalog',
  };
}

// ============================================================================
// ADMIN CMS API (Bảo mật bằng header X-Admin-Key, không hardcode mật khẩu)
// ============================================================================
async function adminFetchJson<T>(
  path: string,
  adminKey: string,
  init: RequestInit = {}
): Promise<T> {
  const res = await fetch(apiUrl(path), {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      'X-Admin-Key': adminKey,
      ...(init.headers ?? {}),
    },
  });
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    const detail = data.detail;
    const msg =
      typeof detail === 'string'
        ? detail
        : typeof detail === 'object' && detail && 'message' in detail
          ? String((detail as { message: unknown }).message)
          : `Lỗi máy chủ (HTTP ${res.status})`;
    throw new Error(msg);
  }
  return data as T;
}

export async function verifyAdminPin(pin: string): Promise<{ ok: boolean; message?: string }> {
  return adminFetchJson<{ ok: boolean; message?: string }>('/api/admin/verify', pin, {
    method: 'POST',
    body: JSON.stringify({ pin }),
  });
}

export async function validateAdminEquation(
  adminKey: string,
  equation: string
): Promise<{ valid: boolean; message: string; lhs: Record<string, number>; rhs: Record<string, number> }> {
  return adminFetchJson('/api/admin/validate-equation', adminKey, {
    method: 'POST',
    body: JSON.stringify({ equation }),
  });
}

export async function saveAdminChemical(
  adminKey: string,
  payload: Record<string, unknown>,
  isUpdate = false
): Promise<{ status: string; id: string }> {
  const id = String(payload.id ?? '');
  return adminFetchJson(
    isUpdate ? `/api/admin/chemicals/${encodeURIComponent(id)}` : '/api/admin/chemicals',
    adminKey,
    { method: isUpdate ? 'PUT' : 'POST', body: JSON.stringify(payload) }
  );
}

export async function deleteAdminChemical(adminKey: string, id: string): Promise<void> {
  await adminFetchJson(`/api/admin/chemicals/${encodeURIComponent(id)}`, adminKey, {
    method: 'DELETE',
  });
}

export async function saveAdminRule(
  adminKey: string,
  payload: Record<string, unknown>,
  isUpdate = false
): Promise<{ status: string; id: string }> {
  const id = String(payload.id ?? '');
  return adminFetchJson(
    isUpdate ? `/api/admin/rules/${encodeURIComponent(id)}` : '/api/admin/rules',
    adminKey,
    { method: isUpdate ? 'PUT' : 'POST', body: JSON.stringify(payload) }
  );
}

export async function deleteAdminRule(adminKey: string, id: string): Promise<void> {
  await adminFetchJson(`/api/admin/rules/${encodeURIComponent(id)}`, adminKey, {
    method: 'DELETE',
  });
}

export async function saveAdminExperiment(
  adminKey: string,
  payload: Record<string, unknown>,
  isUpdate = false
): Promise<{ status: string; id: string }> {
  const id = String(payload.id ?? '');
  return adminFetchJson(
    isUpdate ? `/api/admin/experiments/${encodeURIComponent(id)}` : '/api/admin/experiments',
    adminKey,
    { method: isUpdate ? 'PUT' : 'POST', body: JSON.stringify(payload) }
  );
}

export async function deleteAdminExperiment(adminKey: string, id: string): Promise<void> {
  await adminFetchJson(`/api/admin/experiments/${encodeURIComponent(id)}`, adminKey, {
    method: 'DELETE',
  });
}

export async function saveAdminRealWorldLesson(
  adminKey: string,
  payload: Record<string, unknown>,
  isUpdate = false
): Promise<{ status: string; id: string }> {
  const id = String(payload.id ?? '');
  return adminFetchJson(
    isUpdate
      ? `/api/admin/realworld-lessons/${encodeURIComponent(id)}`
      : '/api/admin/realworld-lessons',
    adminKey,
    { method: isUpdate ? 'PUT' : 'POST', body: JSON.stringify(payload) }
  );
}

export async function deleteAdminRealWorldLesson(adminKey: string, id: string): Promise<void> {
  await adminFetchJson(`/api/admin/realworld-lessons/${encodeURIComponent(id)}`, adminKey, {
    method: 'DELETE',
  });
}

export function logReactionAsync(
  chemicalIds: string[],
  burnerOn: boolean,
  result: ReactionResult
): void {
  if (!canCallApi() || chemicalIds.length < 2) return;
  const sessionId = getOrCreateAnonymousSessionId();
  void fetch(apiUrl('/api/react'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      session_id: sessionId,
      chemical_ids: chemicalIds,
      burner_on: burnerOn,
      client_tier: result.tier,
    }),
  }).catch(() => {
    // Không chặn trải nghiệm 3D
  });
}

export async function requestAiExplanation(
  chemicalIds: string[],
  burnerOn: boolean,
  question: string,
  fallbackResult: ReactionResult
): Promise<AiExplanationResponse> {
  const started = performance.now();
  if (canCallApi()) {
    try {
      const response = await fetch(apiUrl('/api/explain'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          session_id: getOrCreateAnonymousSessionId(),
          chemical_ids: chemicalIds,
          burner_on: burnerOn,
          question,
        }),
      });
      if (response.ok) {
        return (await response.json()) as AiExplanationResponse;
      }
      if (response.status === 429) {
        return {
          explanation_vi:
            'Bạn đang hỏi quá nhanh (giới hạn tần suất bảo vệ quota lớp học). Vui lòng đợi vài giây rồi thử lại.',
          sgk_citations: [fallbackResult.sgkRef ?? 'SGK KHTN 6–9'],
          cache_hit: false,
          source: 'rate_limited',
          latency_ms: Math.round(performance.now() - started),
        };
      }
    } catch {
      // Fallback giải thích chuẩn SGK cục bộ
    }
  }

  return {
    explanation_vi: `${fallbackResult.phenomenonVi}${
      fallbackResult.equationLatex ? ` (Phương trình: ${fallbackResult.equationLatex})` : ''
    }`,
    sgk_citations: [fallbackResult.sgkRef ?? 'SGK KHTN 6–9 (GDPT 2018)'],
    cache_hit: false,
    source: 'local_sgk_fallback',
    latency_ms: Math.round(performance.now() - started),
  };
}

export async function requestPhysicsExplanation(params: {
  labId: string;
  labTitle: string;
  grade: number;
  sgkRef: string;
  physicsContext: Record<string, unknown>;
  question: string;
}): Promise<AiExplanationResponse> {
  const started = performance.now();
  if (canCallApi()) {
    try {
      const response = await fetch(apiUrl('/api/explain'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          session_id: getOrCreateAnonymousSessionId(),
          subject: 'physics',
          grade: params.grade,
          chemical_ids: [],
          burner_on: false,
          question: params.question,
          physics_context: {
            lab_id: params.labId,
            lab_title: params.labTitle,
            ...params.physicsContext,
          },
        }),
      });
      if (response.ok) {
        return (await response.json()) as AiExplanationResponse;
      }
      if (response.status === 429) {
        return {
          explanation_vi:
            'Bạn đang hỏi quá nhanh (giới hạn tần suất bảo vệ quota lớp học). Vui lòng đợi vài giây rồi thử lại.',
          sgk_citations: [params.sgkRef],
          cache_hit: false,
          source: 'rate_limited',
          latency_ms: Math.round(performance.now() - started),
        };
      }
    } catch {
      // Fallback cục bộ nếu backend chưa bật
    }
  }

  return {
    explanation_vi: `Thí nghiệm ${params.labTitle} (${params.sgkRef}) đang chạy ở chế độ tính toán cục bộ. Hãy khởi động Backend FastAPI (port 8000) để kích hoạt giải thích AI kèm trích dẫn trang SGK thật.`,
    sgk_citations: [params.sgkRef],
    cache_hit: false,
    source: 'local_physics_fallback',
    latency_ms: Math.round(performance.now() - started),
  };
}

export async function submitExperimentSession(
  payload: SessionSubmitPayload
): Promise<SessionSubmitResponse> {
  if (!canCallApi()) {
    return { status: 'local_only', storage: 'browser_only' };
  }

  const response = await fetch(apiUrl('/api/sessions/submit'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      session_id: getOrCreateAnonymousSessionId(),
      ...payload,
    }),
  });

  if (!response.ok) {
    throw new Error(`Không thể lưu phiên thực hành (HTTP ${response.status})`);
  }
  return (await response.json()) as SessionSubmitResponse;
}

// ============================================================================
// LABX ARENA API (Đấu trường thực hành KHTN 6–9)
// ============================================================================
export interface ArenaChallenge {
  id: string;
  subject: 'chemistry' | 'physics';
  physicsLabId?: string;
  grade: 6 | 7 | 8 | 9;
  code: string;
  titleVi: string;
  missionVi: string;
  hintVi: string;
  sgkRef: string;
  targetSummaryVi: string;
}

export interface ArenaRoom {
  room_code: string;
  title: string;
  created_by_label: string;
  challenge_ids: string[];
  challenges: ArenaChallenge[];
  duration_seconds: number;
  status: string;
  created_at: string;
  storage?: string;
}

export interface ArenaLeaderboardEntry {
  rank: number;
  player_alias: string;
  total_score: number;
  completed_count: number;
  total_safety_errors: number;
  total_elapsed_seconds: number;
  last_submitted_at: string;
}

export interface ArenaLeaderboardResponse {
  room_code: string;
  title: string;
  total_challenges: number;
  leaderboard: ArenaLeaderboardEntry[];
}

export interface ArenaSubmitPayload {
  player_alias: string;
  challenge_id: string;
  target_achieved: boolean;
  safety_errors: number;
  wrong_attempts: number;
  elapsed_seconds: number;
}

export interface ArenaSubmitResponse {
  room_code: string;
  player_alias: string;
  challenge_id: string;
  target_achieved: boolean;
  safety_errors: number;
  wrong_attempts: number;
  elapsed_seconds: number;
  score: number;
  accuracy_pts: number;
  safety_pts: number;
  speed_pts: number;
  penalty_pts: number;
  storage: string;
}

export async function fetchArenaChallenges(): Promise<ArenaChallenge[]> {
  if (!canCallApi()) return [];
  const res = await fetch(apiUrl('/api/arena/challenges'));
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = (await res.json()) as { challenges?: ArenaChallenge[] };
  return data.challenges ?? [];
}

export async function createArenaRoom(payload: {
  title: string;
  created_by_label: string;
  challenge_ids: string[];
  duration_seconds: number;
}): Promise<ArenaRoom> {
  if (!canCallApi()) throw new Error('Không thể kết nối máy chủ LabX Arena');
  const res = await fetch(apiUrl('/api/arena/rooms'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error((err as { detail?: string }).detail || `HTTP ${res.status}`);
  }
  return (await res.json()) as ArenaRoom;
}

export async function fetchArenaRoom(roomCode: string): Promise<ArenaRoom> {
  if (!canCallApi()) throw new Error('Không thể kết nối máy chủ LabX Arena');
  const res = await fetch(
    apiUrl(`/api/arena/rooms/${encodeURIComponent(roomCode.trim().toUpperCase())}`)
  );
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error((err as { detail?: string }).detail || `Không tìm thấy phòng ${roomCode}`);
  }
  return (await res.json()) as ArenaRoom;
}

export async function submitArenaAttempt(
  roomCode: string,
  payload: ArenaSubmitPayload
): Promise<ArenaSubmitResponse> {
  if (!canCallApi()) throw new Error('Không thể kết nối máy chủ LabX Arena');
  const res = await fetch(
    apiUrl(`/api/arena/rooms/${encodeURIComponent(roomCode.trim().toUpperCase())}/submit`),
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }
  );
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error((err as { detail?: string }).detail || `HTTP ${res.status}`);
  }
  return (await res.json()) as ArenaSubmitResponse;
}

export async function fetchArenaLeaderboard(
  roomCode: string
): Promise<ArenaLeaderboardResponse> {
  if (!canCallApi()) {
    return { room_code: roomCode, title: '', total_challenges: 0, leaderboard: [] };
  }
  const res = await fetch(
    apiUrl(`/api/arena/rooms/${encodeURIComponent(roomCode.trim().toUpperCase())}/leaderboard`)
  );
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return (await res.json()) as ArenaLeaderboardResponse;
}
