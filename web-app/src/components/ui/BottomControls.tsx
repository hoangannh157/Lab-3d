import { Info, Pause, Play, RotateCcw } from 'lucide-react';
import type { DemoScenario } from '../../types/lab';

interface BottomControlsProps {
  hintText: string;
  paused: boolean;
  progress: number;
  speedMultiplier: number;
  scenarios: DemoScenario[];
  activeDemoId: string | null;
  showDemosDrawer: boolean;
  onTogglePause: () => void;
  onScrubProgress: (val: number) => void;
  onChangeSpeed: (speed: 1 | 2) => void;
  onReset: () => void;
  onSelectDemo: (demo: DemoScenario) => void;
}

export function BottomControls({
  hintText,
  paused,
  progress,
  speedMultiplier,
  scenarios,
  activeDemoId,
  showDemosDrawer,
  onTogglePause,
  onScrubProgress,
  onChangeSpeed,
  onReset,
  onSelectDemo,
}: BottomControlsProps) {
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-3 z-20 flex flex-col items-center gap-2 px-4 [@media(max-height:520px)]:bottom-1.5 [@media(max-height:520px)]:gap-1">
      {/* Quick 4 Verified Demo Cards */}
      {showDemosDrawer && (
        <div className="pointer-events-auto flex max-w-2xl flex-wrap justify-center gap-2 rounded-2xl border border-slate-200 bg-white/95 p-2.5 shadow-lg backdrop-blur-md">
          {scenarios.map((demo) => {
            const active = activeDemoId === demo.id;
            return (
              <button
                key={demo.id}
                type="button"
                onClick={() => onSelectDemo(demo)}
                className={`w-[154px] rounded-xl border px-2.5 py-2 text-left transition-all cursor-pointer ${
                  active
                    ? 'border-blue-500 bg-blue-50'
                    : 'border-slate-200 bg-slate-50/70 hover:border-blue-300 hover:bg-white'
                }`}
              >
                <div className="text-[10px] font-bold uppercase text-blue-700">
                  {demo.badge}
                </div>
                <div className="truncate text-xs font-bold text-slate-900">
                  {demo.titleVi}
                </div>
                <div className="truncate text-[10px] text-slate-500">
                  {demo.subtitleVi}
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Contextual Hint / 3D Hover Feedback Pill (hidden on short landscape phones < 520px) */}
      <div
        title={hintText}
        className="pointer-events-auto flex max-w-[92vw] items-center gap-2 rounded-full border border-slate-200 bg-white/92 px-3.5 py-1 text-[11px] font-medium text-slate-700 shadow-sm backdrop-blur-md sm:max-w-xl sm:px-4 sm:py-1.5 sm:text-xs [@media(max-height:520px)]:hidden"
      >
        <Info className="h-3.5 w-3.5 shrink-0 text-blue-600" />
        <span className="truncate">{hintText}</span>
      </div>

      {/* Playback Control Bar */}
      <div className="pointer-events-auto flex max-w-[94vw] items-center gap-1.5 rounded-2xl border border-slate-200 bg-white/94 px-2.5 py-1.5 shadow-md backdrop-blur-md sm:gap-2 sm:px-3 [@media(max-height:520px)]:py-1 [@media(max-height:520px)]:px-2">
        <button
          type="button"
          onClick={onTogglePause}
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-blue-600 text-white hover:bg-blue-700 cursor-pointer"
          title={paused ? 'Tiếp tục mô phỏng' : 'Tạm dừng mô phỏng'}
          aria-label={paused ? 'Tiếp tục mô phỏng' : 'Tạm dừng mô phỏng'}
        >
          {paused ? <Play className="h-3.5 w-3.5 fill-current" /> : <Pause className="h-3.5 w-3.5" />}
        </button>

        {/* Progress Scrubber */}
        <input
          type="range"
          aria-label="Thanh tiến trình phản ứng"
          min={0}
          max={100}
          value={Math.round(progress)}
          onChange={(e) => onScrubProgress(Number(e.target.value))}
          className="h-1.5 w-24 cursor-pointer accent-blue-600 sm:w-44"
          title="Kéo để xem tiến trình phản ứng"
        />

        {/* Speed 1x / 2x */}
        <div className="flex overflow-hidden rounded-lg border border-slate-200 bg-slate-100 text-[11px] font-bold">
          <button
            type="button"
            onClick={() => onChangeSpeed(1)}
            className={`px-2 py-1 cursor-pointer ${
              speedMultiplier === 1 ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500 hover:text-slate-900'
            }`}
          >
            1x
          </button>
          <button
            type="button"
            onClick={() => onChangeSpeed(2)}
            className={`px-2 py-1 cursor-pointer ${
              speedMultiplier === 2 ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500 hover:text-slate-900'
            }`}
          >
            2x
          </button>
        </div>

        {/* Reset */}
        <button
          type="button"
          onClick={onReset}
          className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:border-rose-300 hover:bg-rose-50 hover:text-rose-800 cursor-pointer"
        >
          <RotateCcw className="h-3 w-3" />
          <span>Reset</span>
        </button>
      </div>
    </div>
  );
}
