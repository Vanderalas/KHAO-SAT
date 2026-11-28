import React, { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Download,
  FileSpreadsheet,
  Layers,
  ListFilter,
  Menu,
  PieChart,
  TrendingUp,
  X,
} from 'lucide-react';
import { EfficacyView } from './components/EfficacyView';
import { LikertView } from './components/LikertView';
import { OverviewView } from './components/OverviewView';
import { RecordsView } from './components/RecordsView';
import { ThemesView } from './components/ThemesView';
import { ActiveTab, EfficacyRecord, SurveyRecord } from './types/survey';
import { exportEfficacyToCsv, parseEfficacyCsvText } from './utils/efficacyAnalytics';
import {
  computeCohortSummary,
  exportRecordsToCsv,
  getCohortColor,
  parseCsvText,
} from './utils/surveyAnalytics';

const DEFAULT_CSV_SOURCES = [
  { url: '/assets/aistudio/giao_vien_d463b8bb.csv', name: 'giao_vien_d463b8bb.csv' },
  { url: '/assets/aistudio/hoc_sinh_4a383d46.csv', name: 'hoc_sinh_4a383d46.csv' },
  { url: '/assets/aistudio/phu_huynh_f8a1ba14.csv', name: 'phu_huynh_f8a1ba14.csv' },
];

const EFFICACY_CSV_SOURCE = {
  url: '/assets/aistudio/so_lieu_khao_sat_21_ngay_fde78bc6.csv',
  name: 'so_lieu_khao_sat_21_ngay_fde78bc6.csv',
};

const NAV_ITEMS: { id: ActiveTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'overview', label: 'Tổng quan & Kiểm định', icon: PieChart },
  { id: 'likert', label: 'Thang đo Likert (C1–C10)', icon: BarChart3 },
  { id: 'themes', label: 'Phân tích 4 Chuyên mục', icon: Layers },
  { id: 'records', label: 'Dữ liệu gốc & Tra cứu', icon: ListFilter },
  { id: 'efficacy', label: 'Hiệu quả giải pháp (21 ngày)', icon: TrendingUp },
];

export default function App() {
  const [records, setRecords] = useState<SurveyRecord[]>([]);
  const [efficacyRecords, setEfficacyRecords] = useState<EfficacyRecord[]>([]);
  const [loadedFiles, setLoadedFiles] = useState<{ name: string; count: number }[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<ActiveTab>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);

  // Cross-view filter drilldown state
  const [recordsInitCohort, setRecordsInitCohort] = useState<string>('ALL');
  const [recordsInitStatus, setRecordsInitStatus] = useState<string>('ALL');
  const [recordsInitSearch, setRecordsInitSearch] = useState<string>('');

  const loadDefaultDatasets = async () => {
    setLoading(true);
    setError(null);
    try {
      const [baselineResults, efficacyRes] = await Promise.all([
        Promise.all(
          DEFAULT_CSV_SOURCES.map(async (src) => {
            const res = await fetch(src.url);
            if (!res.ok) {
              throw new Error(`Không thể tải tệp ${src.name} (HTTP ${res.status})`);
            }
            const text = await res.text();
            const parsed = parseCsvText(text, src.name);
            return { name: src.name, records: parsed };
          })
        ),
        fetch(EFFICACY_CSV_SOURCE.url),
      ]);

      if (!efficacyRes.ok) {
        throw new Error(
          `Không thể tải tệp ${EFFICACY_CSV_SOURCE.name} (HTTP ${efficacyRes.status})`
        );
      }
      const efficacyText = await efficacyRes.text();
      const parsedEfficacy = parseEfficacyCsvText(efficacyText);

      setRecords(baselineResults.flatMap((r) => r.records));
      setEfficacyRecords(parsedEfficacy);
      setLoadedFiles([
        ...baselineResults.map((r) => ({ name: r.name, count: r.records.length })),
        { name: EFFICACY_CSV_SOURCE.name, count: parsedEfficacy.length },
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Lỗi tải dữ liệu khảo sát.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDefaultDatasets();
  }, []);

  const validRecords = useMemo(() => records.filter((r) => r.isValid), [records]);

  const cohorts = useMemo(() => {
    const preferredOrder = ['Giáo viên', 'Học sinh', 'Phụ huynh'];
    const found = Array.from(new Set(records.map((r) => r.cohort)));
    return found.sort((a, b) => {
      const ia = preferredOrder.indexOf(a);
      const ib = preferredOrder.indexOf(b);
      if (ia >= 0 && ib >= 0) return ia - ib;
      if (ia >= 0) return -1;
      if (ib >= 0) return 1;
      return a.localeCompare(b, 'vi');
    });
  }, [records]);

  const cohortSummaries = useMemo(() => {
    return cohorts.map((cohort) =>
      computeCohortSummary(
        cohort,
        records.filter((r) => r.cohort === cohort),
        true
      )
    );
  }, [cohorts, records]);

  const activeNavItem = NAV_ITEMS.find((n) => n.id === activeTab) || NAV_ITEMS[0];

  const handleInspectInvalid = (cohort: string) => {
    setRecordsInitCohort(cohort);
    setRecordsInitStatus('INVALID_ONLY');
    setRecordsInitSearch('');
    setActiveTab('records');
  };

  const handleFilterByTheme = (cohort: string, keyword: string) => {
    setRecordsInitCohort(cohort);
    setRecordsInitStatus('HOP_LE');
    setRecordsInitSearch(keyword);
    setActiveTab('records');
  };

  const handleSwitchTab = (tab: ActiveTab) => {
    if (tab === 'records' && activeTab !== 'records') {
      setRecordsInitCohort('ALL');
      setRecordsInitStatus('ALL');
      setRecordsInitSearch('');
    }
    setActiveTab(tab);
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-white border-r border-slate-200 z-30">
        <div className="h-14 px-5 flex items-center border-b border-slate-200">
          <span className="font-display font-bold text-base tracking-tight text-slate-900 whitespace-nowrap">
            Khảo Sát Analytics
          </span>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1" aria-label="Điều hướng chính">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSwitchTab(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  isActive
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Loaded CSV Sources Inventory */}
        <div className="p-4 border-t border-slate-200 text-xs">
          <div className="flex items-center justify-between text-slate-500 font-medium mb-2.5">
            <span>Nguồn dữ liệu ({loadedFiles.length})</span>
          </div>
          <ul className="space-y-2">
            {loadedFiles.map((f, idx) => (
              <li
                key={`${f.name}-${idx}`}
                className="flex items-center justify-between gap-2 text-slate-700"
              >
                <span className="inline-flex items-center gap-1.5 truncate">
                  <FileSpreadsheet className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span className="truncate" title={f.name}>
                    {f.name}
                  </span>
                </span>
                <span className="font-mono tabular-nums text-slate-500 shrink-0">
                  {f.count}
                </span>
              </li>
            ))}
          </ul>

          <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
            <span>Đối tượng</span>
            <div className="flex items-center gap-2">
              {cohorts.map((c) => (
                <span
                  key={c}
                  className="inline-block w-2 h-2 rounded-xs"
                  style={{ backgroundColor: getCohortColor(c).hex }}
                  title={c}
                />
              ))}
            </div>
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        >
          <aside
            className="w-72 max-w-[85vw] h-full bg-white border-r border-slate-200 flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="h-14 px-4 flex items-center justify-between border-b border-slate-200">
              <span className="font-display font-bold text-base text-slate-900">
                Khảo Sát Analytics
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Đóng menu"
                className="p-2 text-slate-500 hover:text-slate-900"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <nav className="flex-1 px-3 py-4 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSwitchTab(item.id)}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-md transition-colors ${
                      isActive
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Top Bar Contract: Breadcrumb on Left, Primary Actions on Right */}
        <header className="h-14 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4 sticky top-0 z-20">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Mở menu"
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-2 text-sm min-w-0 truncate">
              <span className="text-slate-400 hidden sm:inline">Thống kê dữ liệu</span>
              <span className="text-slate-300 hidden sm:inline" aria-hidden="true">
                /
              </span>
              <h1 className="font-semibold text-slate-900 truncate">{activeNavItem.label}</h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                if (activeTab === 'efficacy') {
                  exportEfficacyToCsv(efficacyRecords, 'du_lieu_hieu_qua_21_ngay.csv');
                } else {
                  exportRecordsToCsv(validRecords, 'du_lieu_khao_sat_hop_le.csv');
                }
              }}
              disabled={
                activeTab === 'efficacy' ? efficacyRecords.length === 0 : validRecords.length === 0
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">
                {activeTab === 'efficacy' ? 'Xuất dữ liệu 21 ngày' : 'Xuất dữ liệu hợp lệ'}
              </span>
              <span className="sm:hidden">Xuất CSV</span>
            </button>
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 p-4 sm:p-6 max-w-[1320px] w-full mx-auto">
          {loading ? (
            <div className="space-y-6 animate-pulse">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="h-28 bg-white border border-slate-200 rounded-lg" />
                ))}
              </div>
              <div className="h-72 bg-white border border-slate-200 rounded-lg" />
            </div>
          ) : error ? (
            <div className="bg-white border border-red-200 rounded-lg p-6 text-center max-w-lg mx-auto mt-10">
              <h2 className="text-base font-semibold text-red-700">Không thể nạp dữ liệu</h2>
              <p className="mt-2 text-sm text-slate-600">{error}</p>
              <button
                type="button"
                onClick={loadDefaultDatasets}
                className="mt-4 px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 cursor-pointer"
              >
                Thử tải lại
              </button>
            </div>
          ) : (
            <>
              {activeTab === 'overview' && (
                <OverviewView
                  allRecords={records}
                  validRecords={validRecords}
                  cohortSummaries={cohortSummaries}
                  onNavigate={handleSwitchTab}
                  onInspectCohortInvalid={handleInspectInvalid}
                />
              )}

              {activeTab === 'likert' && (
                <LikertView
                  allRecords={records}
                  cohorts={cohorts}
                  cohortSummaries={cohortSummaries}
                />
              )}

              {activeTab === 'themes' && (
                <ThemesView
                  validRecords={validRecords}
                  cohorts={cohorts}
                  onFilterRecordsByTheme={handleFilterByTheme}
                />
              )}

              {activeTab === 'records' && (
                <RecordsView
                  allRecords={records}
                  cohorts={cohorts}
                  initialCohortFilter={recordsInitCohort}
                  initialStatusFilter={recordsInitStatus}
                  initialSearch={recordsInitSearch}
                />
              )}

              {activeTab === 'efficacy' && <EfficacyView records={efficacyRecords} />}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
