import React from 'react';
import { ActiveTab, CohortSummary, SurveyRecord } from '../types/survey';
import {
  computeThemeFrequencies,
  getCohortColor,
  STATUS_LABELS,
} from '../utils/surveyAnalytics';
import { CohortMeanProfileChart } from './Charts';

interface OverviewViewProps {
  allRecords: SurveyRecord[];
  validRecords: SurveyRecord[];
  cohortSummaries: CohortSummary[];
  onNavigate: (tab: ActiveTab) => void;
  onInspectCohortInvalid: (cohort: string) => void;
}

export const OverviewView: React.FC<OverviewViewProps> = ({
  allRecords,
  validRecords,
  cohortSummaries,
  onNavigate,
  onInspectCohortInvalid,
}) => {
  const totalCount = allRecords.length;
  const validCount = validRecords.length;
  const invalidCount = totalCount - validCount;
  const validPct = totalCount > 0 ? (validCount / totalCount) * 100 : 0;

  // Global mean across all valid scores
  const allValidNumeric = validRecords.flatMap((r) =>
    Object.values(r.scores).filter((v): v is number => v !== null)
  );
  const globalMean =
    allValidNumeric.length > 0
      ? allValidNumeric.reduce((a, b) => a + b, 0) / allValidNumeric.length
      : 0;

  // Compute invalid reason breakdown across entire dataset
  const invalidReasons: Record<string, number> = {};
  for (const r of allRecords) {
    if (!r.isValid) {
      invalidReasons[r.status] = (invalidReasons[r.status] || 0) + 1;
    }
  }

  // Highlight top theme per cohort
  const topHighlights = cohortSummaries.map((cs) => {
    const cohortValid = validRecords.filter((r) => r.cohort === cs.cohort);
    const topCause = computeThemeFrequencies(cohortValid, 'Muc_3_Nguyen_nhan').items[0];
    const topBehavior = computeThemeFrequencies(cohortValid, 'Muc_2_Bieu_hien').items[0];
    const topOutcome = computeThemeFrequencies(cohortValid, 'Muc_4_He_qua_hoac_Ung_xu').items[0];
    return {
      cohort: cs.cohort,
      topCause,
      topBehavior,
      topOutcome,
      n: cohortValid.length,
    };
  });

  // Detect reverse pattern in Học sinh Cau_9 / Cau_10 for analytical insight
  const studentSummary = cohortSummaries.find((c) => c.cohort === 'Học sinh');
  const studentCau1to8Avg = studentSummary
    ? studentSummary.questionStats.slice(0, 8).reduce((a, b) => a + b.mean, 0) / 8
    : 0;
  const studentCau9to10Avg = studentSummary
    ? studentSummary.questionStats.slice(8, 10).reduce((a, b) => a + b.mean, 0) / 2
    : 0;

  return (
    <div className="space-y-6">
      {/* 4-Column KPI Strip */}
      <section aria-label="Chỉ số tổng hợp">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-slate-200 rounded-lg p-5">
            <p className="text-xs font-medium text-slate-500">Tổng phiếu thu về</p>
            <p className="mt-2 text-3xl font-semibold text-slate-900 font-mono tabular-nums">
              {totalCount.toLocaleString('vi-VN')}
            </p>
            <p className="mt-1.5 text-xs text-slate-500">
              Từ {cohortSummaries.length} nhóm đối tượng khảo sát
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg p-5">
            <p className="text-xs font-medium text-slate-500">Phiếu hợp lệ (HOP_LE)</p>
            <div className="mt-2 flex items-baseline gap-2.5">
              <span className="text-3xl font-semibold text-emerald-700 font-mono tabular-nums">
                {validCount.toLocaleString('vi-VN')}
              </span>
              <span className="text-sm font-medium text-emerald-700 font-mono tabular-nums">
                {validPct.toFixed(1)}%
              </span>
            </div>
            <p className="mt-1.5 text-xs text-slate-500">
              Đủ điều kiện đưa vào phân tích định lượng
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg p-5">
            <p className="text-xs font-medium text-slate-500">Phiếu loại bỏ (Không hợp lệ)</p>
            <div className="mt-2 flex items-baseline gap-2.5">
              <span className="text-3xl font-semibold text-red-600 font-mono tabular-nums">
                {invalidCount.toLocaleString('vi-VN')}
              </span>
              <span className="text-sm font-medium text-red-600 font-mono tabular-nums">
                {(100 - validPct).toFixed(1)}%
              </span>
            </div>
            <p className="mt-1.5 text-xs text-slate-500">
              Trống, thiếu câu hoặc chọn lặp 1 mức
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg p-5">
            <p className="text-xs font-medium text-slate-500">Điểm trung bình chung</p>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-3xl font-semibold text-slate-900 font-mono tabular-nums">
                {globalMean.toFixed(2)}
              </span>
              <span className="text-xs text-slate-500 font-mono tabular-nums">/ 5.00</span>
            </div>
            <p className="mt-1.5 text-xs text-slate-500">
              Tính trên {allValidNumeric.length.toLocaleString('vi-VN')} lượt trả lời Câu 1–10
            </p>
          </div>
        </div>
      </section>

      {/* Cohort Breakdown & Data Cleaning Audit */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-6">
          <div className="flex items-center justify-between gap-4 mb-5">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Cơ cấu mẫu & Kiểm định dữ liệu theo đối tượng
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Phân tách số phiếu hợp lệ và các nhóm lỗi bị loại trừ trước khi phân tích
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('records')}
              className="text-xs font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Xem bảng dữ liệu →
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                  <th className="py-2.5 pr-4">Đối tượng</th>
                  <th className="py-2.5 px-3 text-right">Tổng thu</th>
                  <th className="py-2.5 px-3 text-right">Hợp lệ</th>
                  <th className="py-2.5 px-3 text-right">Loại bỏ</th>
                  <th className="py-2.5 px-3 text-right">Tỷ lệ hợp lệ</th>
                  <th className="py-2.5 pl-3 text-right">TB (Câu 1–10)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {cohortSummaries.map((cs) => {
                  const c = getCohortColor(cs.cohort);
                  return (
                    <tr key={cs.cohort} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 pr-4 font-medium text-slate-900 whitespace-nowrap">
                        <span className="inline-flex items-center gap-2">
                          <span
                            className="w-2.5 h-2.5 rounded-xs shrink-0"
                            style={{ backgroundColor: c.hex }}
                          />
                          {cs.cohort}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700">
                        {cs.total}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums font-medium text-emerald-700">
                        {cs.valid}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums">
                        {cs.invalid > 0 ? (
                          <button
                            type="button"
                            onClick={() => onInspectCohortInvalid(cs.cohort)}
                            className="text-red-600 hover:underline font-medium cursor-pointer"
                            title="Nhấn để xem các phiếu bị loại"
                          >
                            {cs.invalid}
                          </button>
                        ) : (
                          <span className="text-slate-400">0</span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700">
                        {cs.validRate.toFixed(1)}%
                      </td>
                      <td className="py-3 pl-3 text-right font-mono tabular-nums font-semibold text-slate-900">
                        {cs.overallMean.toFixed(2)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="border-t border-slate-200 bg-slate-50/60 text-sm font-semibold text-slate-900">
                  <td className="py-2.5 pr-4">Tổng cộng</td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums">{totalCount}</td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-emerald-700">
                    {validCount}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-red-600">
                    {invalidCount}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                    {validPct.toFixed(1)}%
                  </td>
                  <td className="py-2.5 pl-3 text-right font-mono tabular-nums">
                    {globalMean.toFixed(2)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>

          {/* Visual share bar */}
          <div className="mt-5 pt-4 border-t border-slate-100">
            <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
              <span>Tỷ trọng phiếu hợp lệ theo nhóm đối tượng</span>
              <span className="font-mono tabular-nums">n = {validCount}</span>
            </div>
            <div className="flex h-3 w-full overflow-hidden rounded bg-slate-100">
              {cohortSummaries.map((cs) => {
                const pct = validCount > 0 ? (cs.valid / validCount) * 100 : 0;
                return (
                  <div
                    key={cs.cohort}
                    style={{
                      width: `${pct}%`,
                      backgroundColor: getCohortColor(cs.cohort).hex,
                    }}
                    title={`${cs.cohort}: ${cs.valid} phiếu (${pct.toFixed(1)}%)`}
                  />
                );
              })}
            </div>
          </div>
        </div>

        {/* Invalid Reasons Audit */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-6 flex flex-col justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Chi tiết phiếu không hợp lệ bị loại
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Phân loại nguyên nhân làm sạch dữ liệu trước khi tính toán chỉ số
            </p>

            {invalidCount === 0 ? (
              <div className="mt-6 py-8 text-center text-sm text-slate-500 border border-dashed border-slate-200 rounded-lg">
                Không có bản ghi không hợp lệ trong tập dữ liệu hiện tại.
              </div>
            ) : (
              <div className="mt-5 space-y-3.5">
                {Object.entries(invalidReasons)
                  .sort((a, b) => b[1] - a[1])
                  .map(([code, count]) => {
                    const pct = (count / invalidCount) * 100;
                    return (
                      <div key={code}>
                        <div className="flex items-center justify-between text-xs mb-1">
                          <span className="font-medium text-slate-800">
                            {STATUS_LABELS[code] || code}{' '}
                            <span className="font-mono text-slate-400">({code})</span>
                          </span>
                          <span className="font-mono tabular-nums text-slate-700">
                            {count} phiếu · {pct.toFixed(1)}%
                          </span>
                        </div>
                        <div className="h-2 w-full bg-slate-100 rounded overflow-hidden">
                          <div
                            className="h-full bg-red-500"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
              </div>
            )}
          </div>

          {studentSummary && (
            <div className="mt-6 pt-4 border-t border-slate-100 text-xs text-slate-600 leading-relaxed">
              <strong className="text-slate-900 font-medium">Ghi nhận đặc điểm thang đo:</strong>{' '}
              Ở nhóm Học sinh, Câu 1–8 đạt điểm trung bình{' '}
              <span className="font-mono tabular-nums font-semibold text-slate-900">
                {studentCau1to8Avg.toFixed(2)}
              </span>
              , trong khi Câu 9–10 có mức trung bình{' '}
              <span className="font-mono tabular-nums font-semibold text-slate-900">
                {studentCau9to10Avg.toFixed(2)}
              </span>{' '}
              (biểu hiện câu hỏi đảo chiều so với nhóm Giáo viên và Phụ huynh).
            </div>
          )}
        </div>
      </section>

      {/* Multi-Cohort Profile Line Chart */}
      <section className="bg-white border border-slate-200 rounded-lg p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              So sánh hồ sơ điểm trung bình từ Câu 1 đến Câu 10
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Dựa trên {validCount} phiếu hợp lệ (HOP_LE) giữa ba nhóm đối tượng
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('likert')}
            className="text-xs font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Phân tích thang đo Likert →
          </button>
        </div>
        <CohortMeanProfileChart summaries={cohortSummaries} />
      </section>

      {/* Top Qualitative Highlights per Cohort */}
      <section>
        <div className="flex items-center justify-between mb-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Điểm nổi bật theo 4 chuyên mục khảo sát
            </h2>
            <p className="text-xs text-slate-500">
              Phương án được ghi nhận với tần suất cao nhất ở từng nhóm đối tượng (phiếu hợp lệ)
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('themes')}
            className="text-xs font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Xem toàn bộ chuyên mục →
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {topHighlights.map((item) => {
            const c = getCohortColor(item.cohort);
            return (
              <div
                key={item.cohort}
                className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                    <span className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                      <span
                        className="w-2.5 h-2.5 rounded-xs"
                        style={{ backgroundColor: c.hex }}
                      />
                      {item.cohort}
                    </span>
                    <span className="text-xs font-mono tabular-nums text-slate-500">
                      n = {item.n}
                    </span>
                  </div>

                  <dl className="mt-4 space-y-3.5 text-xs">
                    <div>
                      <dt className="text-slate-500">Biểu hiện phổ biến nhất</dt>
                      <dd className="mt-1 font-medium text-slate-900 leading-snug">
                        {item.topBehavior ? (
                          <>
                            {item.topBehavior.text}{' '}
                            <span className="font-mono tabular-nums text-slate-500 font-normal">
                              ({item.topBehavior.count} · {item.topBehavior.pctOfRecords.toFixed(1)}%)
                            </span>
                          </>
                        ) : (
                          '—'
                        )}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">Nguyên nhân hàng đầu</dt>
                      <dd className="mt-1 font-medium text-slate-900 leading-snug">
                        {item.topCause ? (
                          <>
                            {item.topCause.text}{' '}
                            <span className="font-mono tabular-nums text-slate-500 font-normal">
                              ({item.topCause.count} · {item.topCause.pctOfRecords.toFixed(1)}%)
                            </span>
                          </>
                        ) : (
                          '—'
                        )}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">Hệ quả / Ứng xử chính</dt>
                      <dd className="mt-1 font-medium text-slate-900 leading-snug">
                        {item.topOutcome ? (
                          <>
                            {item.topOutcome.text}{' '}
                            <span className="font-mono tabular-nums text-slate-500 font-normal">
                              ({item.topOutcome.count} · {item.topOutcome.pctOfRecords.toFixed(1)}%)
                            </span>
                          </>
                        ) : (
                          '—'
                        )}
                      </dd>
                    </div>
                  </dl>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
