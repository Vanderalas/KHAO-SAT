import React, { useEffect, useMemo, useState } from 'react';
import { Download, Search, X } from 'lucide-react';
import { CohortName, SurveyRecord } from '../types/survey';
import {
  exportRecordsToCsv,
  getCohortColor,
  QUESTION_KEYS,
  STATUS_LABELS,
  THEME_COLUMNS,
} from '../utils/surveyAnalytics';

interface RecordsViewProps {
  allRecords: SurveyRecord[];
  cohorts: CohortName[];
  initialCohortFilter?: string;
  initialStatusFilter?: string;
  initialSearch?: string;
}

const PAGE_SIZE = 25;

export const RecordsView: React.FC<RecordsViewProps> = ({
  allRecords,
  cohorts,
  initialCohortFilter = 'ALL',
  initialStatusFilter = 'ALL',
  initialSearch = '',
}) => {
  const [cohortFilter, setCohortFilter] = useState<string>(initialCohortFilter);
  const [statusFilter, setStatusFilter] = useState<string>(initialStatusFilter);
  const [searchQuery, setSearchQuery] = useState<string>(initialSearch);
  const [page, setPage] = useState<number>(1);
  const [selectedRecord, setSelectedRecord] = useState<SurveyRecord | null>(null);

  useEffect(() => {
    setCohortFilter(initialCohortFilter);
    setPage(1);
  }, [initialCohortFilter]);

  useEffect(() => {
    setStatusFilter(initialStatusFilter);
    setPage(1);
  }, [initialStatusFilter]);

  useEffect(() => {
    setSearchQuery(initialSearch);
    setPage(1);
  }, [initialSearch]);

  const distinctStatuses = useMemo(() => {
    return Array.from(new Set(allRecords.map((r) => r.status))).sort();
  }, [allRecords]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allRecords.filter((r) => {
      if (cohortFilter !== 'ALL' && r.cohort !== cohortFilter) return false;
      if (statusFilter === 'INVALID_ONLY' && r.isValid) return false;
      if (statusFilter !== 'ALL' && statusFilter !== 'INVALID_ONLY' && r.status !== statusFilter) {
        return false;
      }
      if (q) {
        const haystack = [
          r.id,
          r.cohort,
          r.status,
          r.rawThemes.Muc_1_Thuc_trang,
          r.rawThemes.Muc_2_Bieu_hien,
          r.rawThemes.Muc_3_Nguyen_nhan,
          r.rawThemes.Muc_4_He_qua_hoac_Ung_xu,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [allRecords, cohortFilter, statusFilter, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageRows = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  return (
    <div className="space-y-4">
      {/* Filter Bar */}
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
              placeholder="Tìm mã bản ghi (GV_OK_001) hoặc nội dung..."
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
            value={cohortFilter}
            onChange={(e) => {
              setCohortFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Lọc theo đối tượng"
            className="text-xs border border-slate-200 rounded-md px-2.5 py-1.5 bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="ALL">Tất cả đối tượng</option>
            {cohorts.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Lọc theo trạng thái hợp lệ"
            className="text-xs border border-slate-200 rounded-md px-2.5 py-1.5 bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="ALL">Tất cả trạng thái</option>
            <option value="INVALID_ONLY">Chỉ phiếu không hợp lệ</option>
            {distinctStatuses.map((s) => (
              <option key={s} value={s}>
                {STATUS_LABELS[s] || s} ({s})
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-3">
          <span className="text-xs font-mono tabular-nums text-slate-500">
            {filtered.length} / {allRecords.length} bản ghi
          </span>
          <button
            type="button"
            onClick={() => exportRecordsToCsv(filtered)}
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Xuất CSV đang lọc
          </button>
        </div>
      </div>

      {/* Data Grid */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-medium text-slate-500">
                <th className="py-2.5 pl-4 pr-3 whitespace-nowrap">Mã bản ghi</th>
                <th className="py-2.5 px-3 whitespace-nowrap">Đối tượng</th>
                <th className="py-2.5 px-3 whitespace-nowrap">Trạng thái</th>
                {QUESTION_KEYS.map((qk, idx) => (
                  <th key={qk} className="py-2.5 px-2 text-right font-mono whitespace-nowrap">
                    C{idx + 1}
                  </th>
                ))}
                <th className="py-2.5 pl-3 pr-4 whitespace-nowrap">Mục 1 · Thực trạng</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {pageRows.map((rec) => {
                const c = getCohortColor(rec.cohort);
                return (
                  <tr
                    key={`${rec.sourceFile}-${rec.id}`}
                    onClick={() => setSelectedRecord(rec)}
                    className="hover:bg-slate-50 transition-colors cursor-pointer"
                  >
                    <td className="py-2.5 pl-4 pr-3 font-mono font-medium text-slate-900 whitespace-nowrap">
                      {rec.id}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap text-slate-700">
                      <span className="inline-flex items-center gap-1.5">
                        <span
                          className="w-2 h-2 rounded-xs shrink-0"
                          style={{ backgroundColor: c.hex }}
                        />
                        {rec.cohort}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <span
                        className={`font-medium ${
                          rec.isValid ? 'text-emerald-700' : 'text-red-600'
                        }`}
                      >
                        {STATUS_LABELS[rec.status] || rec.status}
                      </span>
                    </td>
                    {QUESTION_KEYS.map((qk) => (
                      <td
                        key={qk}
                        className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-700"
                      >
                        {rec.scores[qk] !== null ? rec.scores[qk] : '—'}
                      </td>
                    ))}
                    <td className="py-2.5 pl-3 pr-4 text-slate-600 max-w-[220px] truncate">
                      {rec.rawThemes.Muc_1_Thuc_trang || '—'}
                    </td>
                  </tr>
                );
              })}

              {pageRows.length === 0 && (
                <tr>
                  <td colSpan={14} className="py-12 text-center text-sm text-slate-500">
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

      {/* Detail Modal Inspector */}
      {selectedRecord && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4"
          onClick={() => setSelectedRecord(null)}
        >
          <div
            className="bg-white border border-slate-200 rounded-lg max-w-2xl w-full max-h-[85vh] overflow-y-auto p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-100">
              <div>
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <span>{selectedRecord.cohort}</span>
                  <span aria-hidden="true">·</span>
                  <span>{selectedRecord.sourceFile}</span>
                </div>
                <h3 className="mt-1 text-lg font-semibold text-slate-900 font-mono">
                  {selectedRecord.id}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedRecord(null)}
                aria-label="Đóng chi tiết"
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="mt-4 flex items-center gap-3 text-xs">
              <span className="text-slate-500">Trạng thái kiểm định:</span>
              <span
                className={`font-semibold ${
                  selectedRecord.isValid ? 'text-emerald-700' : 'text-red-600'
                }`}
              >
                {STATUS_LABELS[selectedRecord.status] || selectedRecord.status} (
                <span className="font-mono">{selectedRecord.status}</span>)
              </span>
            </div>

            <div className="mt-5">
              <h4 className="text-xs font-semibold text-slate-700 mb-2">
                Điểm đánh giá thang Likert (Câu 1 – Câu 10)
              </h4>
              <div className="grid grid-cols-5 sm:grid-cols-10 gap-2">
                {QUESTION_KEYS.map((qk, idx) => (
                  <div
                    key={qk}
                    className="border border-slate-200 rounded p-2 text-center bg-slate-50/50"
                  >
                    <div className="text-[11px] text-slate-500">C{idx + 1}</div>
                    <div className="mt-0.5 text-sm font-mono tabular-nums font-semibold text-slate-900">
                      {selectedRecord.scores[qk] !== null ? selectedRecord.scores[qk] : '—'}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-5 space-y-3 border-t border-slate-100 pt-4">
              {THEME_COLUMNS.map((col) => (
                <div key={col.key}>
                  <div className="text-xs font-medium text-slate-500">{col.title}</div>
                  <div className="mt-1 text-sm text-slate-900">
                    {selectedRecord.themes[col.key].length > 0 ? (
                      <ul className="list-disc list-inside space-y-0.5">
                        {selectedRecord.themes[col.key].map((item, i) => (
                          <li key={i}>{item}</li>
                        ))}
                      </ul>
                    ) : (
                      <span className="text-slate-400">Không có dữ liệu</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
