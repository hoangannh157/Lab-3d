import {
  CheckCircle2,
  Pause,
  Play,
  RotateCcw,
  Target,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import {
  type GuidedStep,
  REAL_WORLD_LESSON_SCRIPTS,
  getLessonAudioUrl,
} from '../../data/realWorldLessons';

interface GuidedLessonPlayerProps {
  scenarioId: string;
  step: GuidedStep;
  playing: boolean;
  challengeDone: boolean;
  customScript?: {
    step1IntroVi: string;
    step2MechanismVi: string;
    step3ChallengeVi: string;
    challengeGoalVi?: string;
    successMessageVi?: string;
  };
  onChangeStep: (next: GuidedStep) => void;
  onChangePlaying: (playing: boolean) => void;
  onRestart: () => void;
}

const STEP_LABELS: { step: 1 | 2 | 3; label: string }[] = [
  { step: 1, label: '1. Tình huống' },
  { step: 2, label: '2. Cơ chế tự chạy' },
  { step: 3, label: '3. Đến lượt em làm!' },
];

export function GuidedLessonPlayer({
  scenarioId,
  step,
  playing,
  challengeDone,
  customScript,
  onChangeStep,
  onChangePlaying,
  onRestart,
}: GuidedLessonPlayerProps) {
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const fallbackTimerRef = useRef<number | null>(null);

  const script =
    REAL_WORLD_LESSON_SCRIPTS[scenarioId] ??
    (customScript
      ? {
          step1IntroVi: customScript.step1IntroVi,
          step2MechanismVi: customScript.step2MechanismVi,
          step3ChallengeVi: customScript.step3ChallengeVi,
          challengeGoalVi:
            customScript.challengeGoalVi ??
            'Em hãy tự thao tác tương tác trên khung minh họa bên dưới để kiểm chứng!',
          successMessageVi:
            customScript.successMessageVi ??
            'Chính xác! Em đã hoàn thành nhiệm vụ thực hành thực tế.',
        }
      : undefined);

  const stopAllSpeech = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.onended = null;
      audioRef.current.onerror = null;
      audioRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    if (fallbackTimerRef.current !== null) {
      window.clearTimeout(fallbackTimerRef.current);
      fallbackTimerRef.current = null;
    }
  };

  // Cleanup when scenario changes or component unmounts
  useEffect(() => {
    return () => stopAllSpeech();
  }, [scenarioId]);

  // Synchronized Audio + Web Speech fallback + Auto-Advance engine (Steps 1 -> 2 -> pause at 3)
  useEffect(() => {
    stopAllSpeech();
    if (!playing || step === 0 || !script) return;

    const currentText =
      step === 1
        ? script.step1IntroVi
        : step === 2
          ? script.step2MechanismVi
          : script.step3ChallengeVi;

    const advanceAfterCurrent = () => {
      if (step === 1) {
        onChangeStep(2);
      } else if (step === 2) {
        // Tự dừng tại Bước 3 để học sinh tự thực hành!
        onChangeStep(3);
      } else {
        onChangePlaying(false);
      }
    };

    const scheduleFallbackAdvance = (ms: number) => {
      fallbackTimerRef.current = window.setTimeout(() => {
        advanceAfterCurrent();
      }, ms);
    };

    const speakFallbackOrTimer = () => {
      if (
        voiceEnabled &&
        typeof window !== 'undefined' &&
        'speechSynthesis' in window
      ) {
        try {
          const utt = new SpeechSynthesisUtterance(currentText);
          utt.lang = 'vi-VN';
          utt.rate = 0.96;
          utt.onend = () => {
            if (fallbackTimerRef.current !== null) {
              window.clearTimeout(fallbackTimerRef.current);
              fallbackTimerRef.current = null;
            }
            advanceAfterCurrent();
          };
          utt.onerror = () => {
            scheduleFallbackAdvance(step === 2 ? 5200 : 4200);
          };
          window.speechSynthesis.speak(utt);
          // Safety cap in case headless browser never fires speechSynthesis.onend
          scheduleFallbackAdvance(step === 2 ? 6800 : 5400);
          return;
        } catch {
          // fall through to timer
        }
      }
      scheduleFallbackAdvance(step === 2 ? 4800 : 3800);
    };

    if (!voiceEnabled) {
      scheduleFallbackAdvance(step === 2 ? 4800 : 3800);
      return () => stopAllSpeech();
    }

    const audio = new Audio(getLessonAudioUrl(scenarioId, step));
    audioRef.current = audio;

    audio.onended = () => {
      if (fallbackTimerRef.current !== null) {
        window.clearTimeout(fallbackTimerRef.current);
        fallbackTimerRef.current = null;
      }
      advanceAfterCurrent();
    };
    audio.onerror = () => {
      speakFallbackOrTimer();
    };

    const playPromise = audio.play();
    if (playPromise) {
      playPromise.catch(() => {
        // Autoplay policy or missing file -> seamless fallback so animation still runs!
        speakFallbackOrTimer();
      });
    }

    return () => stopAllSpeech();
  }, [scenarioId, step, playing, voiceEnabled]);

  if (!script) return null;

  const activeSubtitle =
    step === 1
      ? script.step1IntroVi
      : step === 2
        ? script.step2MechanismVi
        : step === 3
          ? script.step3ChallengeVi
          : null;

  const handleTogglePlay = () => {
    if (playing) {
      onChangePlaying(false);
      stopAllSpeech();
    } else {
      if (step === 0 || step === 3) {
        onRestart();
        onChangeStep(1);
      }
      onChangePlaying(true);
    }
  };

  return (
    <div className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50/90 p-3 [@media(max-height:520px)]:space-y-1 [@media(max-height:520px)]:p-1.5">
      {/* Row 1: Play/Pause + Voice Toggle + 3-Step Milestone Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 [@media(max-height:520px)]:flex-nowrap [@media(max-height:520px)]:gap-1.5">
        <div className="flex flex-wrap items-center gap-1.5 [@media(max-height:520px)]:flex-nowrap">
          <button
            type="button"
            onClick={handleTogglePlay}
            className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-3.5 py-1.5 text-xs font-bold text-white shadow-xs transition-colors cursor-pointer [@media(max-height:520px)]:px-2.5 [@media(max-height:520px)]:py-1 [@media(max-height:520px)]:text-[11px] ${
              playing
                ? 'bg-orange-600 hover:bg-orange-700'
                : 'bg-blue-600 hover:bg-blue-700'
            }`}
          >
            {playing ? (
              <>
                <Pause className="h-3.5 w-3.5" />
                <span>Tạm dừng</span>
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5 fill-current" />
                <span className="[@media(max-height:520px)]:hidden">Nghe giảng &amp; Xem minh họa</span>
                <span className="hidden [@media(max-height:520px)]:inline">Nghe giảng</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => setVoiceEnabled((v) => !v)}
            className={`flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer [@media(max-height:520px)]:px-2 [@media(max-height:520px)]:py-1 [@media(max-height:520px)]:text-[11px] ${
              voiceEnabled
                ? 'border-blue-200 bg-white text-blue-800 hover:bg-blue-50'
                : 'border-slate-200 bg-slate-100 text-slate-500 hover:bg-slate-200'
            }`}
            title={voiceEnabled ? 'Tắt giọng đọc tiếng Việt' : 'Bật giọng đọc tiếng Việt'}
          >
            {voiceEnabled ? (
              <Volume2 className="h-3.5 w-3.5 text-blue-600" />
            ) : (
              <VolumeX className="h-3.5 w-3.5" />
            )}
            <span className="hidden sm:inline [@media(max-height:520px)]:hidden">{voiceEnabled ? 'Giọng đọc: Bật' : 'Giọng đọc: Tắt'}</span>
          </button>

          {step > 0 && (
            <button
              type="button"
              onClick={() => {
                stopAllSpeech();
                onRestart();
                onChangeStep(0);
                onChangePlaying(false);
              }}
              className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
              title="Đặt lại bài giảng"
            >
              <RotateCcw className="h-3 w-3" />
              <span className="hidden sm:inline">Xem lại</span>
            </button>
          )}
        </div>

        {/* 3 Milestones: 1. Tình huống -> 2. Cơ chế tự chạy -> 3. Đến lượt em làm! */}
        <div className="flex flex-wrap items-center gap-1 [@media(max-height:520px)]:flex-nowrap [@media(max-height:520px)]:overflow-x-auto">
          {STEP_LABELS.map((item) => {
            const isActive = step === item.step;
            const isPassed = step > item.step || (item.step === 3 && challengeDone);
            return (
              <button
                key={item.step}
                type="button"
                onClick={() => {
                  onChangeStep(item.step);
                  onChangePlaying(item.step !== 3);
                }}
                className={`shrink-0 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-bold transition-all cursor-pointer [@media(max-height:520px)]:px-2 [@media(max-height:520px)]:py-0.5 [@media(max-height:520px)]:text-[10.5px] ${
                  isActive
                    ? item.step === 3
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'bg-blue-600 text-white shadow-xs'
                    : isPassed
                      ? 'border border-emerald-200 bg-emerald-50 text-emerald-800'
                      : 'border border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Row 2: Synchronized Live Subtitle (Step 1 & 2) OR Hands-On Mission Banner (Step 3) */}
      {step === 1 || step === 2 ? (
        <div
          data-testid="guided-subtitle-bar"
          className="flex items-start gap-2 rounded-lg border border-blue-200 bg-white px-3 py-2 text-xs leading-relaxed text-slate-800 shadow-2xs"
        >
          <span className="mt-0.5 shrink-0 rounded bg-blue-100 px-1.5 py-0.5 text-[10px] font-extrabold text-blue-800">
            {step === 1 ? 'BƯỚC 1 • TÌNH HUỐNG' : 'BƯỚC 2 • CƠ CHẾ TỰ CHẠY'}
          </span>
          <p className="font-medium text-slate-900">{activeSubtitle}</p>
        </div>
      ) : step === 3 ? (
        <div
          data-testid="guided-challenge-box"
          className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs ${
            challengeDone
              ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
              : 'border-amber-300 bg-amber-50 text-amber-950'
          }`}
        >
          <div className="flex items-start gap-2">
            {challengeDone ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
            ) : (
              <Target className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            )}
            <div>
              <span className="font-extrabold">
                {challengeDone ? 'Hoàn thành! ' : 'Đến lượt em thực hành: '}
              </span>
              <span className="font-medium">
                {challengeDone ? script.successVi : script.step3ChallengeVi}
              </span>
            </div>
          </div>
          {challengeDone && (
            <span className="shrink-0 rounded-full bg-emerald-600 px-2.5 py-0.5 text-[11px] font-extrabold text-white">
              Hoàn thành!
            </span>
          )}
        </div>
      ) : (
        <p className="text-[11.5px] text-slate-600 [@media(max-height:520px)]:hidden">
          Bấm <strong className="text-blue-700">Nghe giảng &amp; Xem minh họa</strong> để nghe thuyết minh tiếng Việt kết hợp hoạt cảnh tự chạy 2 bước, sau đó dừng lại để em tự tay thực hành.
        </p>
      )}
    </div>
  );
}
