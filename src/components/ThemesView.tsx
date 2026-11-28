import React, { useMemo, useState } from 'react';
import { CohortName, SurveyRecord, ThemeColumnKey } from '../types/survey';
import {
  computeThemeFrequencies,
  getCohortColor,
  THEME_COLUMNS,
} from '../utils/surveyAnalytics';

interface ThemesViewProps {
  validRecords: SurveyRecord[];
  cohorts: CohortName[];
  onFilterRecordsByTheme: (cohort: string, keyword: string) => void;
}

export const ThemesView: React.FC<ThemesViewProps> = ({
  validRecords,
  cohorts,
  onFilterRecordsByTheme,
}) => {
  const [selectedCohort, setSelectedCohort] = useState<string>(cohorts[0] || 'Giáo viên');
  const [selectedThemeCol, setSelectedThemeCol] = useState<ThemeColumnKey>('Muc_1_Thuc_trang');

  const cohortRecords = useMemo(() => {
    if (selectedCohort === 'ALL') return validRecords;
    return validRecords.filter((r) => r.cohort === selectedCohort);
  }, [validRecords, selectedCohort]);

  const themeDataByCol = useMemo(() => {
    return THEME_COLUMNS.map((col) => ({
      ...col,
      stats: computeThemeFrequencies(cohortRecords, col.key),
    }));
  }, [cohortRecords]);

  const activeColData =
    themeDataByCol.find((t) => t.key === selectedThemeCol) || themeDataByCol[0];

  const cohortColor =
    selectedCohort === 'ALL' ? '#334155' : getCohortColor(selectedCohort).hex;

  return (
    <div className="space-y-6">
      {/* Cohort Switcher */}
      <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-slate-500 mr-1">Nhóm đối tượng:</span>
          <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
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
            <button
              type="button"
              onClick={() => setSelectedCohort('ALL')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                selectedCohort === 'ALL'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Gộp tất cả
            </button>
          </div>
        </div>

        <div className="text-xs text-slate-500 font-mono tabular-nums">
          n = {cohortRecords.length} phiếu hợp lệ · Hỗ trợ câu hỏi chọn nhiều đáp án (;)
        </div>
      </div>

      {/* 4 Theme Column Selector Tabs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {themeDataByCol.map((col) => {
          const isActive = col.key === selectedThemeCol;
          const topItem = col.stats.items[0];
          return (
            <button
              key={col.key}
              type="button"
              onClick={() => setSelectedThemeCol(col.key)}
              className={`text-left p-4 rounded-lg border transition-colors cursor-pointer ${
                isActive
                  ? 'bg-white border-slate-900 ring-1 ring-slate-900'
                  : 'bg-white border-slate-200 hover:border-slate-300'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-900">{col.title}</span>
                <span className="text-[11px] font-mono tabular-nums text-slate-500">
                  {col.stats.items.length} nhóm
                </span>
              </div>
              <p className="mt-2 text-xs text-slate-600 line-clamp-2 min-h-[32px]">
                {topItem ? `${topItem.text}` : 'Chưa có dữ liệu'}
              </p>
              <div className="mt-2 pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-500">
                <span>Tổng lượt chọn:</span>
                <span className="font-semibold text-slate-800">{col.stats.totalSelections}</span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Focused Frequency Chart & Table */}
      <div className="bg-white border border-slate-200 rounded-lg p-6">
        <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-100">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              {activeColData.title} — {selectedCohort === 'ALL' ? 'Toàn bộ đối tượng' : selectedCohort}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">{activeColData.description}</p>
          </div>
          <div className="text-xs text-slate-500 font-mono tabular-nums text-right">
            <div>
              Số phiếu có ghi nhận: <strong className="text-slate-900">{activeColData.stats.totalRecordsWithTheme}</strong> / {cohortRecords.length}
            </div>
            <div>
              Tổng số lượt lựa chọn: <strong className="text-slate-900">{activeColData.stats.totalSelections}</strong>
            </div>
          </div>
        </div>

        <div className="mt-5 space-y-4">
          {activeColData.stats.items.map((item, idx) => (
            <div key={item.text} className="group">
              <div className="flex flex-wrap items-baseline justify-between gap-2 mb-1.5">
                <div className="flex items-baseline gap-2.5 max-w-2xl">
                  <span className="text-xs font-mono tabular-nums text-slate-400 w-5 shrink-0">
                    {String(idx + 1).padStart(2, '0')}.
                  </span>
                  <button
                    type="button"
                    onClick={() => onFilterRecordsByTheme(selectedCohort, item.text)}
                    className="text-sm font-medium text-slate-900 hover:text-blue-700 text-left cursor-pointer transition-colors"
                    title="Nhấn để xem các bản ghi chứa lựa chọn này"
                  >
                    {item.text}
                  </button>
                </div>
                <div className="flex items-center gap-4 text-xs font-mono tabular-nums shrink-0">
                  <span className="font-semibold text-slate-900">{item.count} lượt</span>
                  <span className="text-slate-600 w-24 text-right">
                    {item.pctOfRecords.toFixed(1)}% số phiếu
                  </span>
                  <span className="text-slate-400 w-24 text-right">
                    {item.pctOfSelections.toFixed(1)}% lượt chọn
                  </span>
                </div>
              </div>
              <div className="h-2.5 w-full bg-slate-100 rounded overflow-hidden">
                <div
                  className="h-full transition-all duration-300"
                  style={{
                    width: `${Math.min(100, item.pctOfRecords)}%`,
                    backgroundColor: cohortColor,
                  }}
                />
              </div>
            </div>
          ))}

          {activeColData.stats.items.length === 0 && (
            <div className="py-10 text-center text-sm text-slate-500 border border-dashed border-slate-200 rounded-lg">
              Không có dữ liệu định tính cho chuyên mục này.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
