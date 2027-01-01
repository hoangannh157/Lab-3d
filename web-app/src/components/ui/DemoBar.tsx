import { Beaker } from 'lucide-react';
import type { DemoScenario } from '../../types/lab';

interface DemoBarProps {
  scenarios: DemoScenario[];
  activeDemoId: string | null;
  onSelectDemo: (scenario: DemoScenario) => void;
}

export function DemoBar({ scenarios, activeDemoId, onSelectDemo }: DemoBarProps) {
  return (
    <div className="pointer-events-none absolute inset-x-3 bottom-3 z-10 flex justify-center">
      <div className="pointer-events-auto flex max-w-full items-center gap-2 overflow-x-auto rounded-2xl border border-slate-700/80 bg-slate-900/90 p-2 shadow-2xl backdrop-blur-md">
        <div className="hidden items-center gap-1.5 pl-2 pr-1 text-[11px] font-bold uppercase tracking-wider text-slate-400 xl:flex">
          <Beaker className="h-3.5 w-3.5 text-sky-400" />
          <span>Kịch bản kiểm chứng</span>
        </div>

        {scenarios.map((demo) => {
          const isActive = activeDemoId === demo.id;
          return (
            <button
              key={demo.id}
              type="button"
              onClick={() => onSelectDemo(demo)}
              className={`min-w-[152px] rounded-xl border px-3 py-2 text-left transition-all cursor-pointer ${
                isActive
                  ? 'border-sky-400 bg-sky-500/20 shadow-md shadow-sky-500/15'
                  : 'border-slate-700/80 bg-slate-800/80 hover:border-slate-500 hover:bg-slate-800'
              }`}
            >
              <div className="text-[10px] font-bold uppercase tracking-wide text-sky-300">
                {demo.badge}
              </div>
              <div className="mt-0.5 truncate text-xs font-bold text-slate-100">
                {demo.titleVi}
              </div>
              <div className="truncate text-[10px] text-slate-400">
                {demo.subtitleVi}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
