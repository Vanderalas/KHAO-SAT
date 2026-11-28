import React, { useMemo, useState } from 'react';
import { CohortName, CohortSummary, SurveyRecord } from '../types/survey';
import { computeQuestionStats, getCohortColor } from '../utils/surveyAnalytics';
import { LikertStackedBar } from './Charts';

interface LikertViewProps {
  allRecords: SurveyRecord[];
  cohorts: CohortName[];
  cohortSummaries: CohortSummary[];
}

export const LikertView: React.FC<LikertViewProps> = ({
  allRecords,
  cohorts,
  cohortSummaries,
}) => {
  const [selectedCohort, setSelectedCohort] = useState<string>('ALL');
  const [onlyValid, setOnlyValid] = useState<boolean>(true);
  const [sortBy, setSortBy] = useState<'order' | 'meanDesc' | 'meanAsc' | 'sdDesc'>('order');

  const filteredRecords = useMemo(() => {
    return allRecords.filter((r) => {
      if (onlyValid && !r.isValid) return false;
      if (selectedCohort !== 'ALL' && r.cohort !== selectedCohort) return false;
      return true;
    });
  }, [allRecords, selectedCohort, onlyValid]);

  const questionStats = useMemo(() => {
    const base = computeQuestionStats(filteredRecords);
    if (sortBy === 'meanDesc') return [...base].sort((a, b) => b.mean - a.mean);
    if (sortBy === 'meanAsc') return [...base].sort((a, b) => a.mean - b.mean);
    if (sortBy === 'sdDesc') return [...base].sort((a, b) => b.sd - a.sd);
    return base;
  }, [filteredRecords, sortBy]);

  return (
    <div className="space-y-6">
      {/* Control Toolbar */}
      <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setSelectedCohort('ALL')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                selectedCohort === 'ALL'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Tất cả đối tượng
            </button>
            {cohorts.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setSelectedCohort(c)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  selectedCohort === c
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {c}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={onlyValid}
              onChange={(e) => setOnlyValid(e.target.checked)}
              className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
            />
            <span>Chỉ tính phiếu hợp lệ (HOP_LE)</span>
          </label>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            aria-label="Sắp xếp câu hỏi"
            className="text-xs border border-slate-200 rounded-md px-2.5 py-1.5 bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="order">Thứ tự Câu 1 → Câu 10</option>
            <option value="meanDesc">Điểm TB cao → thấp</option>
            <option value="meanAsc">Điểm TB thấp → cao</option>
            <option value="sdDesc">Độ lệch chuẩn lớn nhất</option>
          </select>
        </div>
      </div>

      {/* Legend + Sample Size */}
      <div className="bg-white border border-slate-200 rounded-lg p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-5 pb-4 border-b border-slate-100">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Phân bố tỷ lệ các mức đánh giá (Câu 1 – Câu 10)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Mẫu phân tích hiện tại:{' '}
              <span className="font-mono tabular-nums font-medium text-slate-800">
                n = {filteredRecords.length}
              </span>{' '}
              phiếu · {selectedCohort === 'ALL' ? 'Gộp 3 nhóm đối tượng' : `Nhóm ${selectedCohort}`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-red-600" />
              1 · Rất KĐÝ
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-orange-500" />
              2 · Không ĐÝ
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-slate-400" />
              3 · Phân vân
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-sky-500" />
              4 · Đồng ý
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-emerald-600" />
              5 · Rất ĐÝ
            </span>
          </div>
        </div>

        <div className="space-y-4">
          {questionStats.map((qs) => (
            <div
              key={qs.key}
              className="grid grid-cols-1 md:grid-cols-12 gap-3 md:gap-4 items-center py-2 border-b border-slate-100 last:border-b-0"
            >
              <div className="md:col-span-2 flex items-center justify-between md:justify-start gap-3">
                <span className="text-sm font-semibold text-slate-900">{qs.label}</span>
                <span className="text-xs font-mono tabular-nums text-slate-500">
                  n={qs.count}
                </span>
              </div>

              <div className="md:col-span-7">
                <LikertStackedBar stat={qs} />
              </div>

              <div className="md:col-span-3 flex items-center justify-between md:justify-end gap-4 text-xs font-mono tabular-nums">
                <div className="text-right">
                  <span className="text-slate-400 mr-1">TB</span>
                  <span className="font-semibold text-slate-900">{qs.mean.toFixed(2)}</span>
                </div>
                <div className="text-right">
                  <span className="text-slate-400 mr-1">ĐLC</span>
                  <span className="text-slate-700">{qs.sd.toFixed(2)}</span>
                </div>
                <div className="text-right">
                  <span className="text-slate-400 mr-1">4–5</span>
                  <span className="font-medium text-emerald-700">{qs.agreeRate.toFixed(1)}%</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Detailed Numeric Matrix Table */}
      <div className="bg-white border border-slate-200 rounded-lg p-6">
        <div className="mb-4">
          <h2 className="text-base font-semibold text-slate-900">
            Bảng thông số mô tả chi tiết & So sánh chéo giữa các nhóm
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Giá trị trung bình (TB), độ lệch chuẩn (ĐLC), trung vị (TV) và tỷ lệ đồng thuận (mức 4–5)
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                <th className="py-2.5 pr-4">Câu hỏi</th>
                <th className="py-2.5 px-2 text-right">n</th>
                <th className="py-2.5 px-2 text-right">TB</th>
                <th className="py-2.5 px-2 text-right">ĐLC</th>
                <th className="py-2.5 px-2 text-right">Trung vị</th>
                <th className="py-2.5 px-2 text-right">Mức 1–2</th>
                <th className="py-2.5 px-2 text-right">Mức 4–5</th>
                {cohortSummaries.map((cs) => (
                  <th key={cs.cohort} className="py-2.5 pl-3 text-right whitespace-nowrap">
                    <span className="inline-flex items-center gap-1.5">
                      <span
                        className="w-2 h-2 rounded-xs"
                        style={{ backgroundColor: getCohortColor(cs.cohort).hex }}
                      />
                      TB {cs.cohort}
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {questionStats.map((qs) => (
                <tr key={qs.key} className="hover:bg-slate-50/70 transition-colors">
                  <td className="py-2.5 pr-4 font-medium text-slate-900 whitespace-nowrap">
                    {qs.label}
                  </td>
                  <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-600">
                    {qs.count}
                  </td>
                  <td className="py-2.5 px-2 text-right font-mono tabular-nums font-semibold text-slate-900">
                    {qs.mean.toFixed(2)}
                  </td>
                  <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-600">
                    {qs.sd.toFixed(2)}
                  </td>
                  <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-600">
                    {qs.median.toFixed(1)}
                  </td>
                  <td className="py-2.5 px-2 text-right font-mono tabular-nums text-red-600">
                    {qs.disagreeRate.toFixed(1)}%
                  </td>
                  <td className="py-2.5 px-2 text-right font-mono tabular-nums text-emerald-700 font-medium">
                    {qs.agreeRate.toFixed(1)}%
                  </td>
                  {cohortSummaries.map((cs) => {
                    const match = cs.questionStats.find((item) => item.key === qs.key);
                    return (
                      <td
                        key={cs.cohort}
                        className="py-2.5 pl-3 text-right font-mono tabular-nums text-slate-700"
                      >
                        {match ? match.mean.toFixed(2) : '—'}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
