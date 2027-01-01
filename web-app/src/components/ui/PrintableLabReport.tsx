import { ChemicalFormula } from './ChemicalFormula';
import { FormattedAiText } from './FormattedAiText';
import { MathFormula } from './MathFormula';

export interface PrintableReportData {
  subject: 'chemistry' | 'physics';
  titleVi: string;
  subtitleVi?: string;
  sgkRef?: string;
  snapshotDataUrl: string | null;
  formulaMode: 'chem' | 'math' | 'none';
  formulaLatex?: string;
  metrics: { label: string; value: string }[];
  tableHeaders?: string[];
  tableRows?: string[][];
  phenomenonVi: string;
  safetyAlertVi?: string;
  aiExplanationVi?: string;
  aiCitations?: string[];
  generatedAt: string;
}

interface PrintableLabReportProps {
  report: PrintableReportData | null;
}

export function PrintableLabReport({ report }: PrintableLabReportProps) {
  if (!report) return null;

  return (
    <article className="hidden print:block bg-white text-slate-900 font-sans text-[12px] leading-relaxed">
      {/* Quốc hiệu & Tiêu đề Phiếu Báo Cáo A4 */}
      <header className="border-b-2 border-slate-800 pb-3 text-center">
        <p className="text-[10.5px] font-bold uppercase tracking-wider text-slate-600">
          CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM • Độc lập - Tự do - Hạnh phúc
        </p>
        <h1 className="mt-1.5 text-[17px] font-extrabold uppercase tracking-wide text-slate-950">
          PHIẾU BÁO CÁO THỰC HÀNH KHOA HỌC TỰ NHIÊN (LABX 3D)
        </h1>
        <div className="mt-1.5 flex flex-wrap items-center justify-center gap-x-5 gap-y-0.5 text-[11px] text-slate-700">
          <span>
            <strong>Phân môn:</strong>{' '}
            {report.subject === 'chemistry' ? 'Hóa học (KHTN 6–9)' : 'Vật lí (KHTN 6–9)'}
          </span>
          <span>
            <strong>Ngày giờ:</strong> {report.generatedAt}
          </span>
          {report.sgkRef && (
            <span>
              <strong>Nguồn SGK:</strong> {report.sgkRef}
            </span>
          )}
        </div>
      </header>

      {/* Tên thí nghiệm */}
      <section className="mt-3 rounded-lg border border-slate-300 bg-slate-50 px-3.5 py-2">
        <p className="text-[13.5px] font-bold text-slate-950">{report.titleVi}</p>
        {report.subtitleVi && (
          <p className="mt-0.5 text-[11px] text-slate-600">{report.subtitleVi}</p>
        )}
      </section>

      {/* Ảnh chụp 3D độ phân giải cao */}
      {report.snapshotDataUrl && (
        <section className="mt-3">
          <h2 className="mb-1 text-[11px] font-bold uppercase tracking-wider text-slate-700">
            1. Hình ảnh kết quả thí nghiệm 3D
          </h2>
          <div className="overflow-hidden rounded-lg border border-slate-400 bg-slate-100 p-1">
            <img
              src={report.snapshotDataUrl}
              alt="Ảnh chụp thí nghiệm 3D LabX"
              className="mx-auto max-h-[235px] w-auto object-contain"
            />
          </div>
        </section>
      )}

      {/* Phương trình hóa học / Công thức vật lí KaTeX */}
      <section className="mt-3">
        <h2 className="mb-1 text-[11px] font-bold uppercase tracking-wider text-slate-700">
          2. {report.subject === 'chemistry' ? 'Phương trình hóa học chuẩn' : 'Công thức vật lí áp dụng'}
        </h2>
        <div className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-center text-[13px] font-semibold text-slate-950">
          {report.formulaMode === 'chem' && report.formulaLatex ? (
            <ChemicalFormula formula={report.formulaLatex} displayMode />
          ) : report.formulaMode === 'math' && report.formulaLatex ? (
            <MathFormula latex={report.formulaLatex} />
          ) : (
            <span className="italic text-slate-600">
              Không có phương trình hóa học (biến đổi vật lý hoặc không xảy ra phản ứng)
            </span>
          )}
        </div>
      </section>

      {/* Bảng thông số đo đạc */}
      <section className="mt-3">
        <h2 className="mb-1 text-[11px] font-bold uppercase tracking-wider text-slate-700">
          3. Thông số đo đạc &amp; Hiện tượng quan sát
        </h2>
        <div className="grid grid-cols-3 gap-2">
          {report.metrics.map((m) => (
            <div key={m.label} className="rounded border border-slate-300 px-2.5 py-1.5">
              <div className="text-[10px] text-slate-500">{m.label}</div>
              <div className="font-mono text-[12px] font-bold text-slate-950">{m.value}</div>
            </div>
          ))}
        </div>

        {report.tableHeaders && report.tableRows && report.tableRows.length > 0 && (
          <table className="mt-2 w-full border-collapse border border-slate-300 text-[11px]">
            <thead>
              <tr className="bg-slate-100">
                <th className="border border-slate-300 px-2 py-1 text-left">Lần đo</th>
                {report.tableHeaders.map((h) => (
                  <th key={h} className="border border-slate-300 px-2 py-1 text-left">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {report.tableRows.map((row, rIdx) => (
                <tr key={rIdx}>
                  <td className="border border-slate-300 px-2 py-1 font-mono">{rIdx + 1}</td>
                  {row.map((cell, cIdx) => (
                    <td key={cIdx} className="border border-slate-300 px-2 py-1 font-mono">
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        )}

        <div className="mt-2 rounded border border-slate-300 px-3 py-2">
          <p className="font-bold text-slate-900">Mô tả hiện tượng / Kết luận:</p>
          <p className="mt-0.5 text-slate-800">{report.phenomenonVi}</p>
        </div>

        {report.safetyAlertVi && (
          <div className="mt-2 rounded border border-amber-600/60 bg-amber-50 px-3 py-1.5 text-[11px] text-slate-900">
            <strong>Lưu ý an toàn phòng thí nghiệm (GHS):</strong> {report.safetyAlertVi}
          </div>
        )}
      </section>

      {/* Tóm tắt giải thích từ Trợ lý AI SGK (nếu có) */}
      {report.aiExplanationVi && (
        <section className="mt-3 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2">
          <h2 className="text-[11px] font-bold uppercase tracking-wider text-slate-700">
            4. Giải thích kiến thức chuẩn SGK (Trợ lý AI Hybrid RAG)
          </h2>
          <FormattedAiText
            text={report.aiExplanationVi}
            theme="light"
            className="mt-1 text-[11px] text-slate-800"
          />
          {report.aiCitations && report.aiCitations.length > 0 && (
            <p className="mt-1 text-[10px] font-semibold text-slate-600">
              Trích dẫn: {report.aiCitations.join(' • ')}
            </p>
          )}
        </section>
      )}

      {/* Khung ký tên Học sinh & Nhận xét Giáo viên */}
      <footer className="mt-6 grid grid-cols-2 gap-6 border-t border-slate-300 pt-3 text-center text-[11px]">
        <div>
          <p className="font-bold uppercase text-slate-900">Học sinh thực hiện</p>
          <p className="text-[10px] italic text-slate-500">(Ghi mã học sinh &amp; lớp)</p>
          <div className="mt-10 border-b border-dotted border-slate-400" />
        </div>
        <div>
          <p className="font-bold uppercase text-slate-900">Nhận xét của Giáo viên</p>
          <p className="text-[10px] italic text-slate-500">(Đánh giá quy trình &amp; an toàn)</p>
          <div className="mt-10 border-b border-dotted border-slate-400" />
        </div>
      </footer>
    </article>
  );
}
