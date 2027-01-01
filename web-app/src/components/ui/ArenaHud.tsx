import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Send,
  Trophy,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  type ArenaChallenge,
  type ArenaRoom,
  type ArenaSubmitResponse,
  submitArenaAttempt,
} from '../../services/api';

interface ArenaHudProps {
  room: ArenaRoom;
  playerAlias: string;
  challengeIndex: number;
  targetAchieved: boolean;
  safetyErrors: number;
  wrongAttempts: number;
  // Extra interactive quiz choices for detective / mystery challenges
  detectiveVerified: boolean;
  onDetectiveVerified: () => void;
  mysteryVerified: boolean;
  onMysteryVerified: () => void;
  onIncrementWrongAttempt: () => void;
  onNextChallenge: () => void;
  onOpenLeaderboard: () => void;
  onExitArena: () => void;
}

export function ArenaHud({
  room,
  playerAlias,
  challengeIndex,
  targetAchieved,
  safetyErrors,
  wrongAttempts,
  detectiveVerified,
  onDetectiveVerified,
  mysteryVerified,
  onMysteryVerified,
  onIncrementWrongAttempt,
  onNextChallenge,
  onOpenLeaderboard,
  onExitArena,
}: ArenaHudProps) {
  const challenge: ArenaChallenge | undefined = room.challenges[challengeIndex];
  const [elapsedSec, setElapsedSec] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState<ArenaSubmitResponse | null>(null);
  const [mysteryGuess, setMysteryGuess] = useState('');
  const [detectiveGuess, setDetectiveGuess] = useState('');
  const [quizFeedback, setQuizFeedback] = useState<string | null>(null);

  useEffect(() => {
    setElapsedSec(0);
    setSubmitted(null);
    setMysteryGuess('');
    setDetectiveGuess('');
    setQuizFeedback(null);
  }, [challenge?.id, room.room_code]);

  useEffect(() => {
    if (submitted) return;
    const id = window.setInterval(() => {
      setElapsedSec((prev) => Math.min(room.duration_seconds, prev + 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [submitted, room.duration_seconds]);

  if (!challenge) return null;

  const remaining = Math.max(0, room.duration_seconds - elapsedSec);
  const mins = String(Math.floor(remaining / 60)).padStart(2, '0');
  const secs = String(remaining % 60).padStart(2, '0');

  const effectiveAchieved =
    challenge.id === 'chem_3_detective_ph'
      ? targetAchieved && detectiveVerified
      : challenge.id === 'phys_3_archimedes_mystery'
        ? targetAchieved && mysteryVerified
        : targetAchieved;

  const handleSubmit = async () => {
    setSubmitting(true);
    try {
      const res = await submitArenaAttempt(room.room_code, {
        player_alias: playerAlias,
        challenge_id: challenge.id,
        target_achieved: effectiveAchieved,
        safety_errors: safetyErrors,
        wrong_attempts: wrongAttempts,
        elapsed_seconds: elapsedSec,
      });
      setSubmitted(res);
    } catch {
      setQuizFeedback('Lỗi kết nối Backend khi nộp bài Arena.');
    } finally {
      setSubmitting(false);
    }
  };

  const hasNext = challengeIndex + 1 < room.challenges.length;

  return (
    <div className="absolute left-1/2 top-3 z-30 w-[440px] max-w-[92vw] -translate-x-1/2 rounded-2xl border border-indigo-300 bg-white/95 p-3 text-slate-900 shadow-lg backdrop-blur-md">
      {/* Header Row */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-0.5 font-mono text-[11px] font-bold text-emerald-700">
            <Trophy className="h-3 w-3" />
            {room.room_code}
          </span>
          <span className="text-xs font-bold text-orange-700">
            {challenge.code} ({challengeIndex + 1}/{room.challenges.length})
          </span>
        </div>

        <div className="flex items-center gap-2">
          <span
            className={`flex items-center gap-1 rounded-md px-2 py-0.5 font-mono text-xs font-bold ${
              remaining <= 20
                ? 'bg-rose-100 text-rose-900'
                : 'bg-slate-100 text-blue-700'
            }`}
          >
            <Clock className="h-3.5 w-3.5" />
            {mins}:{secs}
          </span>
          <button
            type="button"
            onClick={onExitArena}
            className="rounded-md p-1 text-slate-500 hover:bg-slate-200 hover:text-slate-900 cursor-pointer"
            title="Thoát HUD thi đấu"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Mission Brief */}
      <div className="mt-1.5">
        <div className="text-xs font-bold text-slate-900">{challenge.titleVi}</div>
        <p className="mt-0.5 text-[11px] leading-snug text-slate-600">
          {challenge.missionVi}
        </p>
      </div>

      {/* Special inline check for Hóa 3 (Detective pH) */}
      {challenge.id === 'chem_3_detective_ph' && !submitted && (
        <div className="mt-2 flex items-center gap-1.5 rounded-lg bg-slate-100 p-1.5 text-[11px]">
          <select
            aria-label="Chọn kết quả nhận biết quỳ tím"
            value={detectiveGuess}
            onChange={(e) => {
              const val = e.target.value;
              setDetectiveGuess(val);
              if (val === 'hcl_red_naoh_blue_nacl_none') {
                onDetectiveVerified();
                setQuizFeedback('Chính xác! Đã nhận biết đúng 3 lọ.');
              } else if (val) {
                onIncrementWrongAttempt();
                setQuizFeedback('Chưa đúng — hãy thử lại giấy quỳ tím trên 3 dung dịch!');
              }
            }}
            className="flex-1 rounded border border-slate-300 bg-white px-2 py-1 text-[11px] text-slate-900"
          >
            <option value="">-- Chọn kết luận nhận biết 3 lọ --</option>
            <option value="hcl_red_naoh_blue_nacl_none">
              HCl: quỳ hóa đỏ • NaOH: quỳ hóa xanh • NaCl: không đổi màu
            </option>
            <option value="wrong_1">
              HCl: quỳ hóa xanh • NaOH: quỳ hóa đỏ • NaCl: hóa vàng
            </option>
            <option value="wrong_2">
              Cả 3 dung dịch đều làm quỳ tím hóa đỏ
            </option>
          </select>
        </div>
      )}

      {/* Special inline check for Lý 3 (Archimedes Mystery X) */}
      {challenge.id === 'phys_3_archimedes_mystery' && !submitted && (
        <div className="mt-2 flex items-center gap-1.5 rounded-lg bg-slate-100 p-1.5 text-[11px]">
          <select
            aria-label="Chọn khối lượng riêng vật bí ẩn X"
            value={mysteryGuess}
            onChange={(e) => {
              const val = e.target.value;
              setMysteryGuess(val);
              if (val === '1900') {
                onMysteryVerified();
                setQuizFeedback('Chính xác! D = 152g / 80cm³ = 1900 kg/m³.');
              } else if (val) {
                onIncrementWrongAttempt();
                setQuizFeedback('Chưa đúng — hãy đọc m trên cân và V dâng trong bình!');
              }
            }}
            className="flex-1 rounded border border-slate-300 bg-white px-2 py-1 text-[11px] text-slate-900"
          >
            <option value="">-- Chọn KLR D của Vật bí ẩn X --</option>
            <option value="600">600 kg/m³ (Gỗ)</option>
            <option value="1900">1900 kg/m³ (Vật liệu bí ẩn X: 152g / 80cm³)</option>
            <option value="2700">2700 kg/m³ (Nhôm)</option>
            <option value="7800">7800 kg/m³ (Sắt)</option>
          </select>
        </div>
      )}

      {quizFeedback && (
        <p className="mt-1 text-[10.5px] font-semibold text-orange-700">{quizFeedback}</p>
      )}

      {/* Status + Submit OR Submitted Score Breakdown */}
      {!submitted ? (
        <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-slate-200 pt-2">
          <div className="flex items-center gap-2 text-[11px]">
            {effectiveAchieved ? (
              <span className="flex items-center gap-1 font-bold text-emerald-700">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Đạt mục tiêu!
              </span>
            ) : (
              <span className="text-slate-500">Đang thực hành trên bàn 3D...</span>
            )}
            {safetyErrors > 0 && (
              <span className="flex items-center gap-0.5 rounded bg-rose-50 px-1.5 py-0.5 text-[10px] font-bold text-rose-700">
                <AlertTriangle className="h-3 w-3" />
                {safetyErrors} lỗi AT
              </span>
            )}
          </div>

          <button
            type="button"
            disabled={submitting}
            onClick={handleSubmit}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-extrabold shadow transition-all cursor-pointer ${
              effectiveAchieved
                ? 'bg-indigo-600 text-white hover:bg-emerald-400'
                : 'border border-slate-300 bg-slate-100 text-slate-800 hover:bg-slate-200'
            }`}
          >
            <Send className="h-3.5 w-3.5" />
            <span>{submitting ? 'Đang chấm...' : 'Nộp bài'}</span>
          </button>
        </div>
      ) : (
        <div className="mt-2.5 space-y-2 rounded-xl border border-emerald-200 bg-emerald-950/50 p-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-emerald-800">
              Điểm của {submitted.player_alias}:
            </span>
            <span className="font-mono text-lg font-black text-emerald-700">
              {submitted.score} / 100
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5 text-[10px] text-slate-800">
            <span className="rounded bg-slate-100 px-1.5 py-0.5">
              Chính xác: +{submitted.accuracy_pts}
            </span>
            <span className="rounded bg-slate-100 px-1.5 py-0.5">
              An toàn: +{submitted.safety_pts}
            </span>
            <span className="rounded bg-slate-100 px-1.5 py-0.5">
              Tốc độ: +{submitted.speed_pts}
            </span>
            {submitted.penalty_pts > 0 && (
              <span className="rounded bg-rose-900/70 px-1.5 py-0.5 text-rose-900">
                Phạt: −{submitted.penalty_pts}
              </span>
            )}
          </div>
          <div className="flex gap-2">
            {hasNext && (
              <button
                type="button"
                onClick={onNextChallenge}
                className="flex flex-1 items-center justify-center gap-1 rounded-lg bg-sky-500 py-1.5 text-xs font-bold text-white hover:bg-sky-400 cursor-pointer"
              >
                <span>Thử thách tiếp theo</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={onOpenLeaderboard}
              className="flex flex-1 items-center justify-center gap-1 rounded-lg border border-amber-400/50 bg-amber-50 py-1.5 text-xs font-bold text-orange-800 hover:bg-amber-500/30 cursor-pointer"
            >
              <Trophy className="h-3.5 w-3.5" />
              <span>Xem Bảng Xếp Hạng</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
