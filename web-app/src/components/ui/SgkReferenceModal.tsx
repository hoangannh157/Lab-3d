import { BookOpen, RotateCcw, X, ZoomIn, ZoomOut } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { SgkFigureEntry } from '../../data/sgkFigures';

interface SgkReferenceModalProps {
  figure: SgkFigureEntry | null;
  onClose: () => void;
}

export function SgkReferenceModal({ figure, onClose }: SgkReferenceModalProps) {
  const [zoom, setZoom] = useState<number>(1);

  useEffect(() => {
    setZoom(1);
  }, [figure?.id]);

  useEffect(() => {
    if (!figure) return;
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [figure, onClose]);

  if (!figure) return null;

  return (
    <div
      data-testid="sgk-reference-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-3 backdrop-blur-xs sm:p-6"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white text-slate-900 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Daylight Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50/90 px-4 py-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-blue-200 bg-blue-50 text-blue-600">
              <BookOpen className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h3 className="truncate text-sm font-extrabold text-slate-900">
                Đối chiếu SGK gốc — Trang {figure.printed_page}
              </h3>
              <p className="truncate text-xs text-slate-600">{figure.caption}</p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(1, Number((z - 0.25).toFixed(2))))}
              disabled={zoom <= 1}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
              title="Thu nhỏ"
            >
              <ZoomOut className="h-4 w-4" />
            </button>
            <span className="min-w-[46px] text-center font-mono text-xs font-bold text-slate-700">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(2.25, Number((z + 0.25).toFixed(2))))}
              disabled={zoom >= 2.25}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
              title="Phóng to đọc sơ đồ"
            >
              <ZoomIn className="h-4 w-4" />
            </button>
            {zoom > 1 && (
              <button
                type="button"
                onClick={() => setZoom(1)}
                className="flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                title="Đặt lại 100%"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng cửa sổ đối chiếu SGK"
              className="ml-1 flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-rose-50 hover:text-rose-700 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Zoomable SGK Page Image */}
        <div className="flex-1 overflow-auto bg-slate-100/90 p-4">
          <div className="mx-auto flex justify-center">
            <img
              src={figure.image_path}
              alt={figure.caption}
              style={{
                width: `${Math.round(zoom * 100)}%`,
                maxWidth: zoom === 1 ? '720px' : 'none',
              }}
              className="rounded-xl border border-slate-300 bg-white shadow-md transition-all duration-150"
            />
          </div>
        </div>

        {/* Mandatory Academic Attribution Footer */}
        <div className="border-t border-slate-200 bg-blue-50/75 px-4 py-2.5 text-[11.5px] leading-relaxed text-slate-700">
          <span className="font-bold text-blue-900">Nguồn tham chiếu:</span> SGK Khoa học tự nhiên{' '}
          {figure.grade} — Bộ Kết nối tri thức với cuộc sống (NXB Giáo dục Việt Nam), tr.{' '}
          {figure.printed_page} — trích dẫn phục vụ học tập &amp; nghiên cứu phi thương mại.
        </div>
      </div>
    </div>
  );
}
