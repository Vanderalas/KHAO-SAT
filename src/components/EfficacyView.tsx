import React, { useMemo, useState } from 'react';
import { Download, Search, X } from 'lucide-react';
import { EfficacyRecord, EfficacySummaryRow } from '../types/survey';
import {
  computeDeltaDistribution,
  computeEfficacySummary,
  computeIndicatorSummaries,
  computeSubGroupSummaries,
  computeTransitionStats,
  exportEfficacyToCsv,
  getEfficacyGroupColor,
  sortEfficacyGroups,
} from '../utils/efficacyAnalytics';

interface EfficacyViewProps {
  records: EfficacyRecord[];
}

const PAGE_SIZE = 25;

export const EfficacyView: React.FC<EfficacyViewProps> = ({ records }) => {
  const [groupFilter, setGroupFilter] = useState<string>('ALL');
  const [chartMetric, setChartMetric] = useState<'mean' | 'pass'>('mean');
  const [hoveredRowKey, setHoveredRowKey] = useState<string | null>(null);
  const [breakdownMode, setBreakdownMode] = useState<'indicator' | 'subgroup'>('indicator');

  // Raw table filters
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [directionFilter, setDirectionFilter] = useState<'ALL' | 'IMPROVED' | 'UNCHANGED' | 'DECLINED'>('ALL');
  const [subGroupFilter, setSubGroupFilter] = useState<string>('ALL');
  const [page, setPage] = useState<number>(1);

  const groups = useMemo(
    () => sortEfficacyGroups(Array.from(new Set(records.map((r) => r.group)))),
    [records]
  );

  const scopedRecords = useMemo(() => {
    if (groupFilter === 'ALL') return records;
    return records.filter((r) => r.group === groupFilter);
  }, [records, groupFilter]);

  const overallSummary = useMemo(
    () => computeEfficacySummary(scopedRecords, 'OVERALL', groupFilter, 'Tổng hợp'),
    [scopedRecords, groupFilter]
  );

  const indicatorSummaries = useMemo(
    () => computeIndicatorSummaries(scopedRecords),
    [scopedRecords]
  );

  const subGroupSummaries = useMemo(
    () => computeSubGroupSummaries(scopedRecords),
    [scopedRecords]
  );

  const deltaBuckets = useMemo(
    () => computeDeltaDistribution(scopedRecords),
    [scopedRecords]
  );

  const transitions = useMemo(
    () => computeTransitionStats(scopedRecords),
    [scopedRecords]
  );

  const availableSubGroups = useMemo(() => {
    return Array.from(new Set(scopedRecords.map((r) => r.subGroup))).sort((a, b) =>
      a.localeCompare(b, 'vi')
    );
  }, [scopedRecords]);

  // Reset subgroup filter cleanly when group changes if current subgroup isn't in scope
  const activeSubGroupFilter =
    subGroupFilter !== 'ALL' && !availableSubGroups.includes(subGroupFilter)
      ? 'ALL'
      : subGroupFilter;

  const filteredRawRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return scopedRecords.filter((r) => {
      if (activeSubGroupFilter !== 'ALL' && r.subGroup !== activeSubGroupFilter) return false;
      if (directionFilter === 'IMPROVED' && r.delta <= 0) return false;
      if (directionFilter === 'UNCHANGED' && r.delta !== 0) return false;
      if (directionFilter === 'DECLINED' && r.delta >= 0) return false;
      if (q) {
        const hay = `${r.id} ${r.group} ${r.subGroup} ${r.indicator}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [scopedRecords, activeSubGroupFilter, directionFilter, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredRawRows.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageRows = filteredRawRows.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const tableRows: EfficacySummaryRow[] =
    breakdownMode === 'indicator' ? indicatorSummaries : subGroupSummaries;

  const totalScoped = overallSummary.count || 1;
  const maxDeltaCount = Math.max(1, ...deltaBuckets.map((b) => b.count));

  const hoveredChartRow =
    indicatorSummaries.find((r) => r.key === hoveredRowKey) || null;

  return (
    <div className="space-y-6">
      {/* Group Scope Filter Bar */}
      <section className="bg-white border border-slate-200 rounded-lg p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-slate-500 mr-1">Nhóm đối tượng:</span>
          <button
            type="button"
            onClick={() => {
              setGroupFilter('ALL');
              setSubGroupFilter('ALL');
              setPage(1);
            }}
            className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
              groupFilter === 'ALL'
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
            }`}
          >
            Tất cả nhóm ({records.length})
          </button>
          {groups.map((g) => {
            const count = records.filter((r) => r.group === g).length;
            const c = getEfficacyGroupColor(g);
            const isSelected = groupFilter === g;
            return (
              <button
                key={g}
                type="button"
                onClick={() => {
                  setGroupFilter(g);
                  setSubGroupFilter('ALL');
                  setPage(1);
                }}
                className={`inline-flex items-center gap-2 px-3 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                <span
                  className="w-2 h-2 rounded-xs shrink-0"
                  style={{ backgroundColor: c.hex }}
                />
                <span>{g}</span>
                <span
                  className={`font-mono tabular-nums ${
                    isSelected ? 'text-slate-300' : 'text-slate-400'
                  }`}
                >
                  ({count})
                </span>
              </button>
            );
          })}
        </div>

        <div className="text-xs text-slate-500 font-mono tabular-nums">
          Chuẩn đạt: Mức 4–5 (Likert) · Chu kỳ: 21 ngày
        </div>
      </section>

      {/* 4-Column KPI Strip */}
      <section aria-label="Chỉ số hiệu quả giải pháp 21 ngày">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-slate-200 rounded-lg p-5">
            <p className="text-xs font-medium text-slate-500">Tổng lượt đánh giá ghép cặp</p>
            <div className="mt-2 flex items-baseline gap-2.5">
              <span className="text-3xl font-semibold text-slate-900 font-mono tabular-nums">
                {overallSummary.count.toLocaleString('vi-VN')}
              </span>
              <span className="text-xs text-slate-500 font-mono tabular-nums">
                lượt
              </span>
            </div>
            <p className="mt-1.5 text-xs text-slate-500">
              Trên{' '}
              <span className="font-mono tabular-nums font-medium text-slate-700">
                {overallSummary.participantCount.toLocaleString('vi-VN')}
              </span>{' '}
              người tham gia (Trước – Sau)
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg p-5">
            <p className="text-xs font-medium text-slate-500">Điểm TB Trước → Sau (Likert)</p>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-xl font-semibold text-slate-500 font-mono tabular-nums">
                {overallSummary.preMean.toFixed(2)}
              </span>
              <span className="text-slate-400 text-sm">→</span>
              <span className="text-3xl font-semibold text-slate-900 font-mono tabular-nums">
                {overallSummary.postMean.toFixed(2)}
              </span>
              <span
                className={`text-sm font-semibold font-mono tabular-nums ${
                  overallSummary.meanDelta >= 0 ? 'text-emerald-700' : 'text-red-600'
                }`}
              >
                {overallSummary.meanDelta >= 0 ? '+' : ''}
                {overallSummary.meanDelta.toFixed(2)}
              </span>
            </div>
            <p className="mt-1.5 text-xs text-slate-500">
              Hệ số tác động Cohen&apos;s d ={' '}
              <span className="font-mono tabular-nums font-medium text-slate-700">
                {overallSummary.cohenD.toFixed(2)}
              </span>
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg p-5">
            <p className="text-xs font-medium text-slate-500">Tỷ lệ đạt chuẩn Trước → Sau</p>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-xl font-semibold text-slate-500 font-mono tabular-nums">
                {overallSummary.prePassRate.toFixed(1)}%
              </span>
              <span className="text-slate-400 text-sm">→</span>
              <span className="text-3xl font-semibold text-emerald-700 font-mono tabular-nums">
                {overallSummary.postPassRate.toFixed(1)}%
              </span>
            </div>
            <p className="mt-1.5 text-xs text-slate-500">
              Tăng{' '}
              <span className="font-mono tabular-nums font-semibold text-emerald-700">
                +{overallSummary.passRateGain.toFixed(1)} điểm %
              </span>{' '}
              ({overallSummary.prePassCount} → {overallSummary.postPassCount} lượt đạt)
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg p-5">
            <p className="text-xs font-medium text-slate-500">Tỷ lệ tiến bộ sau 21 ngày</p>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-3xl font-semibold text-blue-700 font-mono tabular-nums">
                {((overallSummary.improvedCount / totalScoped) * 100).toFixed(1)}%
              </span>
              <span className="text-xs text-slate-500 font-mono tabular-nums">
                ({overallSummary.improvedCount}/{overallSummary.count})
              </span>
            </div>
            <p className="mt-1.5 text-xs text-slate-500 font-mono tabular-nums">
              Giữ nguyên: {overallSummary.unchangedCount} · Giảm: {overallSummary.declinedCount}
            </p>
          </div>
        </div>
      </section>

      {/* Pre vs Post Paired Comparison Chart */}
      <section className="bg-white border border-slate-200 rounded-lg p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              So sánh Trước và Sau 21 ngày theo từng chỉ số đánh giá
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Biểu đồ đối chiếu mức điểm trung bình Likert và tỷ lệ đạt chuẩn giữa hai thời điểm
            </p>
          </div>

          <div className="inline-flex rounded-md border border-slate-200 bg-slate-50 p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setChartMetric('mean')}
              className={`px-3 py-1.5 rounded font-medium transition-colors cursor-pointer ${
                chartMetric === 'mean'
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Điểm TB Likert (1–5)
            </button>
            <button
              type="button"
              onClick={() => setChartMetric('pass')}
              className={`px-3 py-1.5 rounded font-medium transition-colors cursor-pointer ${
                chartMetric === 'pass'
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Tỷ lệ đạt (%)
            </button>
          </div>
        </div>

        {/* Legend */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4 text-xs text-slate-600">
          <div className="flex items-center gap-5">
            <span className="inline-flex items-center gap-2">
              <span className="w-3 h-3 rounded-xs bg-slate-300 inline-block" />
              <span>Trước giải pháp (Pre)</span>
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="w-3 h-3 rounded-xs bg-emerald-600 inline-block" />
              <span>Sau 21 ngày (Post)</span>
            </span>
          </div>
          <span className="font-mono tabular-nums text-slate-500">
            {chartMetric === 'mean' ? 'Thang đo 1.00 – 5.00' : 'Tỷ lệ đạt mức 4–5 (0% – 100%)'}
          </span>
        </div>

        {/* Clean Horizontal Paired Bar Chart */}
        <div className="space-y-4">
          {indicatorSummaries.map((row) => {
            const c = getEfficacyGroupColor(row.group);
            const preVal = chartMetric === 'mean' ? row.preMean : row.prePassRate;
            const postVal = chartMetric === 'mean' ? row.postMean : row.postPassRate;
            const prePct = chartMetric === 'mean' ? (row.preMean / 5) * 100 : row.prePassRate;
            const postPct = chartMetric === 'mean' ? (row.postMean / 5) * 100 : row.postPassRate;
            const diffText =
              chartMetric === 'mean'
                ? `${row.meanDelta >= 0 ? '+' : ''}${row.meanDelta.toFixed(2)}`
                : `${row.passRateGain >= 0 ? '+' : ''}${row.passRateGain.toFixed(1)}%`;

            return (
              <div
                key={row.key}
                onMouseEnter={() => setHoveredRowKey(row.key)}
                onMouseLeave={() => setHoveredRowKey(null)}
                className={`p-3 rounded-md border transition-colors ${
                  hoveredRowKey === row.key
                    ? 'border-slate-300 bg-slate-50/80'
                    : 'border-slate-100 bg-white'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-xs shrink-0"
                      style={{ backgroundColor: c.hex }}
                    />
                    <span className="text-xs font-semibold text-slate-700 shrink-0">
                      {row.group}
                    </span>
                    <span className="text-slate-300 text-xs" aria-hidden="true">
                      ·
                    </span>
                    <span className="text-xs font-medium text-slate-900 truncate">
                      {row.label}
                    </span>
                    <span className="text-[11px] font-mono tabular-nums text-slate-400 shrink-0">
                      (n={row.count})
                    </span>
                  </div>

                  <div className="flex items-center gap-3 text-xs font-mono tabular-nums shrink-0">
                    <span className="text-slate-500">
                      Trước:{' '}
                      <strong className="text-slate-700">
                        {chartMetric === 'mean' ? preVal.toFixed(2) : `${preVal.toFixed(1)}%`}
                      </strong>
                    </span>
                    <span className="text-slate-400">→</span>
                    <span className="text-slate-500">
                      Sau:{' '}
                      <strong className="text-slate-900">
                        {chartMetric === 'mean' ? postVal.toFixed(2) : `${postVal.toFixed(1)}%`}
                      </strong>
                    </span>
                    <span
                      className={`font-semibold ${
                        (chartMetric === 'mean' ? row.meanDelta : row.passRateGain) >= 0
                          ? 'text-emerald-700'
                          : 'text-red-600'
                      }`}
                    >
                      ({diffText})
                    </span>
                  </div>
                </div>

                {/* Paired bars */}
                <div className="space-y-1.5">
                  <div className="h-2.5 w-full bg-slate-100 rounded overflow-hidden">
                    <div
                      className="h-full bg-slate-300 transition-all duration-300"
                      style={{ width: `${Math.min(100, Math.max(0, prePct))}%` }}
                    />
                  </div>
                  <div className="h-2.5 w-full bg-slate-100 rounded overflow-hidden">
                    <div
                      className="h-full transition-all duration-300"
                      style={{
                        width: `${Math.min(100, Math.max(0, postPct))}%`,
                        backgroundColor: c.hex,
                      }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Live hover summary line */}
        <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 min-h-[28px]">
          {hoveredChartRow ? (
            <>
              <span className="font-medium text-slate-800">
                {hoveredChartRow.group} · {hoveredChartRow.label}:
              </span>
              <span className="font-mono tabular-nums text-slate-700">
                Tiến bộ: <strong className="text-emerald-700">{hoveredChartRow.improvedCount}</strong> · Giữ nguyên:{' '}
                <strong>{hoveredChartRow.unchangedCount}</strong> · Giảm:{' '}
                <strong className="text-red-600">{hoveredChartRow.declinedCount}</strong> · Cohen&apos;s d ={' '}
                <strong>{hoveredChartRow.cohenD.toFixed(2)}</strong>
              </span>
            </>
          ) : (
            <span>Di chuột vào từng chỉ số để xem phân bố cá nhân tiến bộ, giữ nguyên hoặc giảm điểm.</span>
          )}
        </div>
      </section>

      {/* Detailed Statistical Breakdown Table */}
      <section className="bg-white border border-slate-200 rounded-lg p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Bảng tổng hợp chỉ số kiểm chứng Trước – Sau
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Chuyển đổi giữa góc nhìn theo Chỉ số đánh giá và Phân nhóm chi tiết (lớp / khối / vai trò)
            </p>
          </div>

          <div className="inline-flex rounded-md border border-slate-200 bg-slate-50 p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setBreakdownMode('indicator')}
              className={`px-3 py-1.5 rounded font-medium transition-colors cursor-pointer ${
                breakdownMode === 'indicator'
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Theo chỉ số ({indicatorSummaries.length})
            </button>
            <button
              type="button"
              onClick={() => setBreakdownMode('subgroup')}
              className={`px-3 py-1.5 rounded font-medium transition-colors cursor-pointer ${
                breakdownMode === 'subgroup'
                  ? 'bg-white text-slate-900 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Theo phân nhóm ({subGroupSummaries.length})
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                <th className="py-2.5 pr-4 whitespace-nowrap">Đối tượng</th>
                <th className="py-2.5 px-3 whitespace-nowrap">
                  {breakdownMode === 'indicator' ? 'Chỉ số đánh giá' : 'Phân nhóm'}
                </th>
                <th className="py-2.5 px-3 text-right whitespace-nowrap">n</th>
                <th className="py-2.5 px-3 text-right whitespace-nowrap">TB Trước ± ĐLC</th>
                <th className="py-2.5 px-3 text-right whitespace-nowrap">TB Sau ± ĐLC</th>
                <th className="py-2.5 px-3 text-right whitespace-nowrap">Chênh lệch Δ</th>
                <th className="py-2.5 px-3 text-right whitespace-nowrap">Đạt Trước</th>
                <th className="py-2.5 px-3 text-right whitespace-nowrap">Đạt Sau</th>
                <th className="py-2.5 px-3 text-right whitespace-nowrap">Tăng % đạt</th>
                <th className="py-2.5 pl-3 text-right whitespace-nowrap">Tăng / Giữ / Giảm</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {tableRows.map((row) => {
                const c = getEfficacyGroupColor(row.group);
                return (
                  <tr key={row.key} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 pr-4 whitespace-nowrap font-medium text-slate-900">
                      <span className="inline-flex items-center gap-2">
                        <span
                          className="w-2 h-2 rounded-xs shrink-0"
                          style={{ backgroundColor: c.hex }}
                        />
                        {row.group}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-slate-800 font-medium">{row.label}</td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-600">
                      {row.count}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-600 whitespace-nowrap">
                      {row.preMean.toFixed(2)}{' '}
                      <span className="text-slate-400">± {row.preSD.toFixed(2)}</span>
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                      {row.postMean.toFixed(2)}{' '}
                      <span className="text-slate-400 font-normal">± {row.postSD.toFixed(2)}</span>
                    </td>
                    <td
                      className={`py-3 px-3 text-right font-mono tabular-nums font-semibold whitespace-nowrap ${
                        row.meanDelta >= 0 ? 'text-emerald-700' : 'text-red-600'
                      }`}
                    >
                      {row.meanDelta >= 0 ? '+' : ''}
                      {row.meanDelta.toFixed(2)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-600">
                      {row.prePassRate.toFixed(1)}%
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums font-semibold text-slate-900">
                      {row.postPassRate.toFixed(1)}%
                    </td>
                    <td
                      className={`py-3 px-3 text-right font-mono tabular-nums font-semibold ${
                        row.passRateGain >= 0 ? 'text-emerald-700' : 'text-red-600'
                      }`}
                    >
                      {row.passRateGain >= 0 ? '+' : ''}
                      {row.passRateGain.toFixed(1)}%
                    </td>
                    <td className="py-3 pl-3 text-right font-mono tabular-nums whitespace-nowrap">
                      <span className="text-emerald-700 font-medium">{row.improvedCount}</span>
                      <span className="text-slate-300"> / </span>
                      <span className="text-slate-600">{row.unchangedCount}</span>
                      <span className="text-slate-300"> / </span>
                      <span className="text-red-600">{row.declinedCount}</span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="border-t border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-900">
                <td className="py-3 pr-4" colSpan={2}>
                  Tổng cộng phạm vi đang lọc
                </td>
                <td className="py-3 px-3 text-right font-mono tabular-nums">
                  {overallSummary.count}
                </td>
                <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700">
                  {overallSummary.preMean.toFixed(2)}
                </td>
                <td className="py-3 px-3 text-right font-mono tabular-nums">
                  {overallSummary.postMean.toFixed(2)}
                </td>
                <td className="py-3 px-3 text-right font-mono tabular-nums text-emerald-700">
                  {overallSummary.meanDelta >= 0 ? '+' : ''}
                  {overallSummary.meanDelta.toFixed(2)}
                </td>
                <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700">
                  {overallSummary.prePassRate.toFixed(1)}%
                </td>
                <td className="py-3 px-3 text-right font-mono tabular-nums">
                  {overallSummary.postPassRate.toFixed(1)}%
                </td>
                <td className="py-3 px-3 text-right font-mono tabular-nums text-emerald-700">
                  {overallSummary.passRateGain >= 0 ? '+' : ''}
                  {overallSummary.passRateGain.toFixed(1)}%
                </td>
                <td className="py-3 pl-3 text-right font-mono tabular-nums">
                  <span className="text-emerald-700">{overallSummary.improvedCount}</span>
                  <span className="text-slate-300"> / </span>
                  <span className="text-slate-700">{overallSummary.unchangedCount}</span>
                  <span className="text-slate-300"> / </span>
                  <span className="text-red-600">{overallSummary.declinedCount}</span>
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </section>

      {/* Delta Distribution & Pass Transition Breakdown */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Delta Histogram */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-6">
          <h2 className="text-base font-semibold text-slate-900">
            Phân bố mức độ chênh lệch điểm (Sau − Trước)
          </h2>
          <p className="text-xs text-slate-500 mt-0.5 mb-5">
            Phản ánh biên độ dịch chuyển điểm số trên thang Likert 5 bậc ở từng lượt đánh giá
          </p>

          <div className="space-y-3">
            {deltaBuckets.map((bucket) => {
              const barColor =
                bucket.delta > 0
                  ? 'bg-emerald-600'
                  : bucket.delta < 0
                    ? 'bg-red-500'
                    : 'bg-slate-400';
              const labelColor =
                bucket.delta > 0
                  ? 'text-emerald-700'
                  : bucket.delta < 0
                    ? 'text-red-600'
                    : 'text-slate-700';

              return (
                <div key={bucket.delta} className="grid grid-cols-12 items-center gap-3 text-xs">
                  <div className={`col-span-3 sm:col-span-2 font-mono tabular-nums font-semibold ${labelColor}`}>
                    {bucket.delta > 0 ? `+${bucket.delta}` : bucket.delta} điểm
                  </div>
                  <div className="col-span-6 sm:col-span-7 h-2.5 bg-slate-100 rounded overflow-hidden">
                    <div
                      className={`h-full ${barColor}`}
                      style={{ width: `${(bucket.count / maxDeltaCount) * 100}%` }}
                    />
                  </div>
                  <div className="col-span-3 text-right font-mono tabular-nums text-slate-700">
                    {bucket.count}{' '}
                    <span className="text-slate-400">({bucket.pct.toFixed(1)}%)</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Pass Threshold Transition Matrix */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-6 flex flex-col justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Ma trận chuyển dịch trạng thái Đạt chuẩn
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 mb-5">
              Theo dõi số lượt vượt ngưỡng Đạt (Likert ≥ 4) sau 21 ngày áp dụng giải pháp
            </p>

            <div className="grid grid-cols-2 gap-3">
              <div className="border border-emerald-200 bg-emerald-50/40 rounded-lg p-4">
                <div className="text-xs font-medium text-emerald-800">Chưa đạt → Đạt</div>
                <div className="mt-1.5 text-2xl font-semibold text-emerald-700 font-mono tabular-nums">
                  {transitions.newlyPassed}
                </div>
                <div className="mt-1 text-[11px] font-mono tabular-nums text-emerald-700/80">
                  {((transitions.newlyPassed / totalScoped) * 100).toFixed(1)}% tổng lượt
                </div>
              </div>

              <div className="border border-blue-200 bg-blue-50/40 rounded-lg p-4">
                <div className="text-xs font-medium text-blue-800">Giữ vững Đạt</div>
                <div className="mt-1.5 text-2xl font-semibold text-blue-700 font-mono tabular-nums">
                  {transitions.retainedPass}
                </div>
                <div className="mt-1 text-[11px] font-mono tabular-nums text-blue-700/80">
                  {((transitions.retainedPass / totalScoped) * 100).toFixed(1)}% tổng lượt
                </div>
              </div>

              <div className="border border-slate-200 bg-slate-50/60 rounded-lg p-4">
                <div className="text-xs font-medium text-slate-700">Vẫn chưa đạt</div>
                <div className="mt-1.5 text-2xl font-semibold text-slate-700 font-mono tabular-nums">
                  {transitions.remainedUnpassed}
                </div>
                <div className="mt-1 text-[11px] font-mono tabular-nums text-slate-500">
                  {((transitions.remainedUnpassed / totalScoped) * 100).toFixed(1)}% tổng lượt
                </div>
              </div>

              <div className="border border-red-200 bg-red-50/40 rounded-lg p-4">
                <div className="text-xs font-medium text-red-700">Đạt → Chưa đạt</div>
                <div className="mt-1.5 text-2xl font-semibold text-red-600 font-mono tabular-nums">
                  {transitions.droppedPass}
                </div>
                <div className="mt-1 text-[11px] font-mono tabular-nums text-red-600/80">
                  {((transitions.droppedPass / totalScoped) * 100).toFixed(1)}% tổng lượt
                </div>
              </div>
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-slate-100 text-xs text-slate-600 leading-relaxed">
            Trong số{' '}
            <span className="font-mono tabular-nums font-semibold text-slate-900">
              {transitions.newlyPassed + transitions.remainedUnpassed}
            </span>{' '}
            lượt chưa đạt ở đầu vào, có{' '}
            <span className="font-mono tabular-nums font-semibold text-emerald-700">
              {transitions.newlyPassed}
            </span>{' '}
            lượt (
            <span className="font-mono tabular-nums font-semibold text-emerald-700">
              {transitions.newlyPassed + transitions.remainedUnpassed > 0
                ? (
                    (transitions.newlyPassed /
                      (transitions.newlyPassed + transitions.remainedUnpassed)) *
                    100
                  ).toFixed(1)
                : '0.0'}
              %
            </span>
            ) đã chuyển sang mức Đạt sau 21 ngày.
          </div>
        </div>
      </section>

      {/* Searchable Raw Efficacy Table */}
      <section className="space-y-4">
        <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[260px]">
            <div className="relative flex-1 max-w-sm">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setPage(1);
                }}
                placeholder="Tìm mã phiếu (HS-001), phân nhóm hoặc chỉ số..."
                className="w-full pl-9 pr-8 py-1.5 text-xs border border-slate-200 rounded-md bg-white text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setPage(1);
                  }}
                  aria-label="Xóa tìm kiếm"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <select
              value={activeSubGroupFilter}
              onChange={(e) => {
                setSubGroupFilter(e.target.value);
                setPage(1);
              }}
              aria-label="Lọc theo phân nhóm"
              className="text-xs border border-slate-200 rounded-md px-2.5 py-1.5 bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="ALL">Tất cả phân nhóm</option>
              {availableSubGroups.map((sg) => (
                <option key={sg} value={sg}>
                  {sg}
                </option>
              ))}
            </select>

            <select
              value={directionFilter}
              onChange={(e) => {
                setDirectionFilter(
                  e.target.value as 'ALL' | 'IMPROVED' | 'UNCHANGED' | 'DECLINED'
                );
                setPage(1);
              }}
              aria-label="Lọc theo chiều hướng thay đổi"
              className="text-xs border border-slate-200 rounded-md px-2.5 py-1.5 bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="ALL">Mọi xu hướng</option>
              <option value="IMPROVED">Tiến bộ (Δ &gt; 0)</option>
              <option value="UNCHANGED">Giữ nguyên (Δ = 0)</option>
              <option value="DECLINED">Giảm điểm (Δ &lt; 0)</option>
            </select>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-xs font-mono tabular-nums text-slate-500">
              {filteredRawRows.length} / {scopedRecords.length} lượt
            </span>
            <button
              type="button"
              onClick={() => exportEfficacyToCsv(filteredRawRows, 'du_lieu_hieu_qua_21_ngay_loc.csv')}
              disabled={filteredRawRows.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Xuất CSV đang lọc
            </button>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-medium text-slate-500">
                  <th className="py-2.5 pl-4 pr-3 whitespace-nowrap">Mã phiếu</th>
                  <th className="py-2.5 px-3 whitespace-nowrap">Nhóm đối tượng</th>
                  <th className="py-2.5 px-3 whitespace-nowrap">Phân nhóm</th>
                  <th className="py-2.5 px-3 whitespace-nowrap">Chỉ số đánh giá</th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">Trước</th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">Sau</th>
                  <th className="py-2.5 px-3 text-right whitespace-nowrap">Chênh lệch</th>
                  <th className="py-2.5 pl-3 pr-4 whitespace-nowrap">Trạng thái đạt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {pageRows.map((row, idx) => {
                  const c = getEfficacyGroupColor(row.group);
                  return (
                    <tr
                      key={`${row.id}-${row.indicator}-${idx}`}
                      className="hover:bg-slate-50 transition-colors"
                    >
                      <td className="py-2.5 pl-4 pr-3 font-mono font-medium text-slate-900 whitespace-nowrap">
                        {row.id}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap text-slate-700">
                        <span className="inline-flex items-center gap-1.5">
                          <span
                            className="w-2 h-2 rounded-xs shrink-0"
                            style={{ backgroundColor: c.hex }}
                          />
                          {row.group}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap text-slate-700">
                        {row.subGroup}
                      </td>
                      <td className="py-2.5 px-3 text-slate-800">{row.indicator}</td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600">
                        {row.preScore}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-slate-900">
                        {row.postScore}
                      </td>
                      <td
                        className={`py-2.5 px-3 text-right font-mono tabular-nums font-semibold ${
                          row.delta > 0
                            ? 'text-emerald-700'
                            : row.delta < 0
                              ? 'text-red-600'
                              : 'text-slate-500'
                        }`}
                      >
                        {row.delta > 0 ? `+${row.delta}` : row.delta}
                      </td>
                      <td className="py-2.5 pl-3 pr-4 whitespace-nowrap font-medium">
                        {!row.prePass && row.postPass ? (
                          <span className="text-emerald-700">Chưa đạt → Đạt</span>
                        ) : row.prePass && row.postPass ? (
                          <span className="text-blue-700">Giữ vững Đạt</span>
                        ) : row.prePass && !row.postPass ? (
                          <span className="text-red-600">Đạt → Chưa đạt</span>
                        ) : (
                          <span className="text-slate-400">Chưa đạt</span>
                        )}
                      </td>
                    </tr>
                  );
                })}

                {pageRows.length === 0 && (
                  <tr>
                    <td colSpan={8} className="py-12 text-center text-sm text-slate-500">
                      Không tìm thấy bản ghi nào khớp với bộ lọc hiện tại.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          <div className="px-4 py-3 border-t border-slate-200 bg-slate-50/50 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
            <span className="font-mono tabular-nums">
              Trang {currentPage} / {totalPages}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={currentPage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-3 py-1 border border-slate-200 rounded bg-white hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
              >
                Trước
              </button>
              <button
                type="button"
                disabled={currentPage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="px-3 py-1 border border-slate-200 rounded bg-white hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
              >
                Sau
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
