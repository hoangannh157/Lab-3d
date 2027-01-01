import {
  Atom,
  BookOpenCheck,
  Bot,
  Compass,
  Cpu,
  FlaskConical,
  FolderOpen,
  Gamepad2,
  Globe,
  SlidersHorizontal,
  Trophy,
  UserRound,
  Zap,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { PHYSICS_LABS, type PhysicsLabId } from '../../engine/physicsEngine';
import type { GraphicsMode } from '../../types/lab';

export type SubjectMode = 'chemistry' | 'physics' | 'real_world' | 'arena';
export type WorkspaceTab = 'free' | 'sgk_fsm' | 'ai_tutor' | 'demos';

interface TopBarProps {
  subjectMode: SubjectMode;
  onChangeSubjectMode: (subject: SubjectMode) => void;
  graphicsMode: GraphicsMode;
  onToggleGraphicsMode: () => void;
  catalogSource: 'remote_api' | 'local_instant_catalog';
  activeTab: WorkspaceTab;
  onChangeTab: (tab: WorkspaceTab) => void;
  activePhysicsLabId: PhysicsLabId;
  onSelectPhysicsLab: (labId: PhysicsLabId) => void;
  activeArenaRoomCode?: string | null;
  onOpenAdmin?: () => void;
}

const MODE_TABS: { id: WorkspaceTab; label: string; icon: typeof Gamepad2 }[] = [
  { id: 'free', label: 'Chế độ Tự do', icon: Gamepad2 },
  { id: 'sgk_fsm', label: 'Thực hành SGK (GDPT 2018)', icon: BookOpenCheck },
  { id: 'ai_tutor', label: 'Hỏi đáp SGK', icon: Bot },
  { id: 'demos', label: 'Kho bài mẫu', icon: FolderOpen },
];

export function TopBar({
  subjectMode,
  onChangeSubjectMode,
  graphicsMode,
  onToggleGraphicsMode,
  catalogSource,
  activeTab,
  onChangeTab,
  activePhysicsLabId,
  onSelectPhysicsLab,
  activeArenaRoomCode,
  onOpenAdmin,
}: TopBarProps) {
  const [fps, setFps] = useState<number>(60);
  const is3DCanvasActive = subjectMode === 'chemistry' || subjectMode === 'physics';

  useEffect(() => {
    // Dừng vòng đo FPS hoàn toàn khi ở tab Ứng dụng Thực tế hoặc Đấu trường Arena (Canvas 3D đã unmount)
    if (!is3DCanvasActive) return;
    let frameId = 0;
    let frames = 0;
    let lastSample = performance.now();

    const tick = (now: number) => {
      frames += 1;
      const elapsed = now - lastSample;
      if (elapsed >= 500) {
        setFps(Math.round((frames * 1000) / elapsed));
        frames = 0;
        lastSample = now;
      }
      frameId = window.requestAnimationFrame(tick);
    };

    frameId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frameId);
  }, [is3DCanvasActive]);

  return (
    <header className="z-30 shrink-0 select-none bg-white/95 backdrop-blur-md">
      {/* Row 1: Daylight Academic Brand + 4 Official Navigation Tabs + Graphics/Status */}
      <div className="flex min-h-12 items-center justify-between gap-2 border-b border-slate-200 px-2.5 py-1.5 sm:px-4 sm:py-0 [@media(max-height:520px)]:min-h-10 [@media(max-height:520px)]:h-10 [@media(max-height:520px)]:py-0 [@media(max-height:520px)]:px-2">
        <div className="flex min-w-0 flex-1 items-center gap-2 sm:flex-initial sm:gap-3.5 [@media(max-height:520px)]:gap-1.5">
          <div className="hidden items-center gap-2 sm:flex [@media(max-height:520px)]:hidden">
            <div
              className={`flex h-8 w-8 items-center justify-center rounded-xl border ${
                subjectMode === 'chemistry'
                  ? 'border-blue-200 bg-blue-50 text-blue-600'
                  : subjectMode === 'physics'
                    ? 'border-orange-200 bg-orange-50 text-orange-600'
                    : subjectMode === 'real_world'
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-600'
                      : 'border-indigo-200 bg-indigo-50 text-indigo-600'
              }`}
            >
              {subjectMode === 'chemistry' ? (
                <FlaskConical className="h-4 w-4" />
              ) : subjectMode === 'physics' ? (
                <Atom className="h-4 w-4" />
              ) : subjectMode === 'real_world' ? (
                <Compass className="h-4 w-4" />
              ) : (
                <Trophy className="h-4 w-4" />
              )}
            </div>
            <h1 className="hidden text-sm font-extrabold tracking-tight text-slate-900 xl:block">
              <span className="text-blue-600">LabX 3D</span>{' '}
              <span className="font-normal text-slate-400">|</span>{' '}
              <span className="font-semibold text-slate-700">KHTN 6–9</span>
            </h1>
          </div>

          {/* 4 Official Mode Tabs */}
          <div className="flex max-w-full items-center gap-0.5 overflow-x-auto rounded-xl border border-slate-200 bg-slate-100/90 p-0.5">
            <button
              type="button"
              onClick={() => onChangeSubjectMode('chemistry')}
              className={`flex items-center gap-1 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition-all cursor-pointer sm:px-3 sm:text-xs [@media(max-height:520px)]:px-2 [@media(max-height:520px)]:py-1 [@media(max-height:520px)]:text-[11px] ${
                subjectMode === 'chemistry'
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-slate-700 hover:bg-white hover:text-slate-900'
              }`}
            >
              <FlaskConical className="h-3.5 w-3.5 shrink-0" />
              <span>Hóa học 3D</span>
            </button>

            <button
              type="button"
              onClick={() => onChangeSubjectMode('physics')}
              className={`flex items-center gap-1 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition-all cursor-pointer sm:px-3 sm:text-xs [@media(max-height:520px)]:px-2 [@media(max-height:520px)]:py-1 [@media(max-height:520px)]:text-[11px] ${
                subjectMode === 'physics'
                  ? 'bg-orange-600 text-white shadow-sm'
                  : 'text-slate-700 hover:bg-white hover:text-slate-900'
              }`}
            >
              <Atom className="h-3.5 w-3.5 shrink-0" />
              <span>Vật lí 3D</span>
            </button>

            <button
              type="button"
              onClick={() => onChangeSubjectMode('real_world')}
              className={`flex items-center gap-1 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition-all cursor-pointer sm:px-3 sm:text-xs [@media(max-height:520px)]:px-2 [@media(max-height:520px)]:py-1 [@media(max-height:520px)]:text-[11px] ${
                subjectMode === 'real_world'
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'text-slate-700 hover:bg-white hover:text-emerald-700'
              }`}
            >
              <Compass className="h-3.5 w-3.5 shrink-0" />
              <span>Ứng dụng Thực tế</span>
            </button>

            <button
              type="button"
              onClick={() => onChangeSubjectMode('arena')}
              className={`flex items-center gap-1 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition-all cursor-pointer sm:px-3 sm:text-xs [@media(max-height:520px)]:px-2 [@media(max-height:520px)]:py-1 [@media(max-height:520px)]:text-[11px] ${
                subjectMode === 'arena'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-700 hover:bg-white hover:text-indigo-700'
              }`}
            >
              <Trophy className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden sm:inline [@media(max-height:520px)]:hidden">Đấu trường Arena</span>
              <span className="sm:hidden [@media(max-height:520px)]:inline">Arena</span>
              {activeArenaRoomCode && (
                <span className="rounded bg-white/20 px-1.5 py-0.2 font-mono text-[10px] text-white">
                  {activeArenaRoomCode}
                </span>
              )}
            </button>
          </div>

          {/* Inline compact sub-selector ONLY on short landscape phones (max-height: 520px) so TopBar stays 1 slim row */}
          {is3DCanvasActive && (
            <div className="hidden items-center [@media(max-height:520px)]:flex">
              {subjectMode === 'chemistry' ? (
                <select
                  aria-label="Chế độ Hóa học"
                  value={activeTab}
                  onChange={(e) => onChangeTab(e.target.value as WorkspaceTab)}
                  className="h-7 rounded-lg border border-blue-200 bg-blue-50/90 px-2 text-[11px] font-bold text-blue-800 outline-none cursor-pointer"
                >
                  {MODE_TABS.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.label}
                    </option>
                  ))}
                </select>
              ) : (
                <select
                  aria-label="Chọn bài Vật lí"
                  value={activePhysicsLabId}
                  onChange={(e) => onSelectPhysicsLab(e.target.value as PhysicsLabId)}
                  className="h-7 rounded-lg border border-orange-200 bg-orange-50/90 px-2 text-[11px] font-bold text-orange-800 outline-none cursor-pointer"
                >
                  {PHYSICS_LABS.map((lab) => (
                    <option key={lab.id} value={lab.id}>
                      KHTN {lab.grade}: {lab.shortTitle}
                    </option>
                  ))}
                </select>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2">
          {/* Graphics Quality + Live FPS Pill (only when 3D Canvas is mounted) */}
          {is3DCanvasActive ? (
            <button
              type="button"
              data-testid="graphics-fps-pill"
              onClick={onToggleGraphicsMode}
              className={`flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-all cursor-pointer sm:px-3 sm:text-xs [@media(max-height:520px)]:px-2 [@media(max-height:520px)]:py-0.5 [@media(max-height:520px)]:text-[11px] ${
                graphicsMode === 'high'
                  ? 'border-slate-200 bg-white text-slate-700 hover:border-blue-300 hover:bg-blue-50/40'
                  : 'border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100'
              }`}
              title="Bấm để chuyển đổi giữa Đồ họa Cao (PBR) và Đồ họa Nhẹ (Low-spec)"
            >
              {graphicsMode === 'high' ? (
                <Zap className="h-3.5 w-3.5 text-amber-500" />
              ) : (
                <Cpu className="h-3.5 w-3.5 text-amber-600" />
              )}
              <span className="hidden sm:inline [@media(max-height:520px)]:hidden">
                {graphicsMode === 'high' ? 'Đồ họa Cao' : 'Low-spec'} ({fps} FPS)
              </span>
              <span className="sm:hidden [@media(max-height:520px)]:inline">
                {graphicsMode === 'high' ? 'Cao' : 'Nhẹ'} · {fps}
              </span>
            </button>
          ) : (
            <div className="hidden items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-800 md:flex sm:text-xs">
              <Cpu className="h-3.5 w-3.5 text-emerald-600" />
              <span>Tiết kiệm GPU (3D tạm tắt)</span>
            </div>
          )}

          {/* Online / Instant Catalog Badge */}
          <div
            className="hidden items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800 xl:flex"
            title={
              catalogSource === 'remote_api'
                ? 'Đã đồng bộ dữ liệu thật từ FastAPI Backend'
                : 'Chế độ Guest Instant 3D (~0 ms)'
            }
          >
            <Globe className="h-3.5 w-3.5 text-emerald-600" />
            <span>{catalogSource === 'remote_api' ? 'Online API' : 'Instant 3D'}</span>
          </div>

          {/* Guest Student Pill */}
          <div className="hidden items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700 lg:flex">
            <UserRound className="h-3.5 w-3.5 text-blue-600" />
            <span>Học sinh (Guest)</span>
          </div>

          {/* Admin CMS Button */}
          {onOpenAdmin && (
            <button
              type="button"
              data-testid="open-admin-cms-btn"
              onClick={onOpenAdmin}
              className="flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-[11px] font-bold text-indigo-800 transition-colors hover:bg-indigo-100 cursor-pointer sm:text-xs"
              title="Mở trang Quản trị nội dung (Admin CMS)"
            >
              <SlidersHorizontal className="h-3.5 w-3.5 text-indigo-600" />
              <span className="hidden sm:inline">Quản trị</span>
            </button>
          )}
        </div>
      </div>

      {/* Row 2: Context-aware Daylight Sub-Navigation (hidden on short landscape phone to maximize 3D height) */}
      {is3DCanvasActive && (
        <nav className="flex h-10 items-center gap-1.5 overflow-x-auto border-b border-slate-200 bg-[#F6F8FB] px-4 [@media(max-height:520px)]:hidden">
          {subjectMode === 'chemistry'
            ? MODE_TABS.map((tab) => {
                const Icon = tab.icon;
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => onChangeTab(tab.id)}
                    className={`flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                      isActive
                        ? 'border border-blue-200 bg-white text-blue-700 shadow-xs'
                        : 'text-slate-600 hover:bg-white/80 hover:text-slate-900'
                    }`}
                  >
                    <Icon
                      className={`h-3.5 w-3.5 ${isActive ? 'text-blue-600' : 'text-slate-500'}`}
                    />
                    <span>{tab.label}</span>
                  </button>
                );
              })
            : PHYSICS_LABS.map((lab) => {
                const isActive = activePhysicsLabId === lab.id;
                return (
                  <button
                    key={lab.id}
                    type="button"
                    onClick={() => onSelectPhysicsLab(lab.id)}
                    className={`flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                      isActive
                        ? 'border border-orange-300 bg-orange-50 text-orange-800 shadow-xs'
                        : 'text-slate-600 hover:bg-white/80 hover:text-slate-900'
                    }`}
                  >
                    <span
                      className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                        isActive
                          ? 'bg-orange-600 text-white'
                          : 'bg-slate-200/80 text-slate-700'
                      }`}
                    >
                      KHTN {lab.grade}
                    </span>
                    <span>{lab.shortTitle}</span>
                  </button>
                );
              })}
        </nav>
      )}
    </header>
  );
}
