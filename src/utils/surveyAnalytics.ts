import {
  CohortName,
  CohortSummary,
  QuestionKey,
  QuestionStats,
  SurveyRecord,
  ThemeColumnKey,
  ThemeFrequency,
} from '../types/survey';

export const QUESTION_KEYS: QuestionKey[] = [
  'Cau_1',
  'Cau_2',
  'Cau_3',
  'Cau_4',
  'Cau_5',
  'Cau_6',
  'Cau_7',
  'Cau_8',
  'Cau_9',
  'Cau_10',
];

export const QUESTION_LABELS: Record<QuestionKey, string> = {
  Cau_1: 'Câu 1',
  Cau_2: 'Câu 2',
  Cau_3: 'Câu 3',
  Cau_4: 'Câu 4',
  Cau_5: 'Câu 5',
  Cau_6: 'Câu 6',
  Cau_7: 'Câu 7',
  Cau_8: 'Câu 8',
  Cau_9: 'Câu 9',
  Cau_10: 'Câu 10',
};

export const THEME_COLUMNS: { key: ThemeColumnKey; title: string; shortTitle: string; description: string }[] = [
  {
    key: 'Muc_1_Thuc_trang',
    title: 'Mục 1 · Thực trạng',
    shortTitle: 'Thực trạng',
    description: 'Mức độ đồng tình về thực trạng trì hoãn / né tránh nhiệm vụ học tập.',
  },
  {
    key: 'Muc_2_Bieu_hien',
    title: 'Mục 2 · Biểu hiện',
    shortTitle: 'Biểu hiện',
    description: 'Các hành vi biểu hiện cụ thể khi học sinh đối diện với nhiệm vụ học tập.',
  },
  {
    key: 'Muc_3_Nguyen_nhan',
    title: 'Mục 3 · Nguyên nhân',
    shortTitle: 'Nguyên nhân',
    description: 'Yếu tố tác động từ thói quen cá nhân, thiết bị điện tử và môi trường.',
  },
  {
    key: 'Muc_4_He_qua_hoac_Ung_xu',
    title: 'Mục 4 · Hệ quả / Ứng xử',
    shortTitle: 'Hệ quả & Ứng xử',
    description: 'Tác động đến kết quả học tập hoặc cách phản ứng, nhu cầu đồng hành.',
  },
];

export const STATUS_LABELS: Record<string, string> = {
  HOP_LE: 'Hợp lệ',
  KHONG_HOP_LE_TRONG: 'Trống toàn bộ',
  KHONG_HOP_LE_FULL_1: 'Chọn toàn mức 1',
  KHONG_HOP_LE_FULL_5: 'Chọn toàn mức 5',
  KHONG_HOP_LE_THIEU_CAU: 'Thiếu câu trả lời',
};

export const COHORT_COLORS: Record<string, { hex: string; bg: string; text: string; border: string; light: string }> = {
  'Giáo viên': {
    hex: '#2563EB',
    bg: 'bg-blue-600',
    text: 'text-blue-700',
    border: 'border-blue-200',
    light: 'bg-blue-50',
  },
  'Học sinh': {
    hex: '#0D9488',
    bg: 'bg-teal-600',
    text: 'text-teal-700',
    border: 'border-teal-200',
    light: 'bg-teal-50',
  },
  'Phụ huynh': {
    hex: '#D97706',
    bg: 'bg-amber-600',
    text: 'text-amber-700',
    border: 'border-amber-200',
    light: 'bg-amber-50',
  },
};

export function getCohortColor(cohort: string) {
  return (
    COHORT_COLORS[cohort] || {
      hex: '#475569',
      bg: 'bg-slate-600',
      text: 'text-slate-700',
      border: 'border-slate-200',
      light: 'bg-slate-50',
    }
  );
}

/**
 * RFC-4180 CSV parser supporting UTF-8 BOM, quoted commas, and escaped quotes.
 */
export function parseCsvText(csvText: string, sourceFile: string): SurveyRecord[] {
  const clean = csvText.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentValue = '';
  let inQuotes = false;

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    const next = clean[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        currentValue += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        currentValue += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        currentRow.push(currentValue);
        currentValue = '';
      } else if (ch === '\r' && next === '\n') {
        currentRow.push(currentValue);
        rows.push(currentRow);
        currentRow = [];
        currentValue = '';
        i++;
      } else if (ch === '\n' || ch === '\r') {
        currentRow.push(currentValue);
        rows.push(currentRow);
        currentRow = [];
        currentValue = '';
      } else {
        currentValue += ch;
      }
    }
  }

  if (currentValue.length > 0 || currentRow.length > 0) {
    currentRow.push(currentValue);
    rows.push(currentRow);
  }

  if (rows.length < 2) return [];

  const headers = rows[0].map((h) => h.trim());
  const idx = (name: string) => headers.indexOf(name);

  const records: SurveyRecord[] = [];
  for (let r = 1; r < rows.length; r++) {
    const row = rows[r];
    if (row.length < 4 || row.every((cell) => !cell.trim())) continue;

    const getVal = (name: string) => {
      const i = idx(name);
      return i >= 0 && i < row.length ? row[i].trim() : '';
    };

    const scores = {} as Record<QuestionKey, number | null>;
    for (const qk of QUESTION_KEYS) {
      const raw = getVal(qk);
      if (!raw) {
        scores[qk] = null;
      } else {
        const parsed = Number(raw);
        scores[qk] = Number.isFinite(parsed) && parsed >= 1 && parsed <= 5 ? parsed : null;
      }
    }

    const splitMulti = (raw: string) =>
      raw
        .split(';')
        .map((s) => s.trim())
        .filter(Boolean);

    const rawThemes: Record<ThemeColumnKey, string> = {
      Muc_1_Thuc_trang: getVal('Muc_1_Thuc_trang'),
      Muc_2_Bieu_hien: getVal('Muc_2_Bieu_hien'),
      Muc_3_Nguyen_nhan: getVal('Muc_3_Nguyen_nhan'),
      Muc_4_He_qua_hoac_Ung_xu: getVal('Muc_4_He_qua_hoac_Ung_xu'),
    };

    const themes: Record<ThemeColumnKey, string[]> = {
      Muc_1_Thuc_trang: splitMulti(rawThemes.Muc_1_Thuc_trang),
      Muc_2_Bieu_hien: splitMulti(rawThemes.Muc_2_Bieu_hien),
      Muc_3_Nguyen_nhan: splitMulti(rawThemes.Muc_3_Nguyen_nhan),
      Muc_4_He_qua_hoac_Ung_xu: splitMulti(rawThemes.Muc_4_He_qua_hoac_Ung_xu),
    };

    const status = getVal('Trang_thai') || 'HOP_LE';
    const id = getVal('Ma_ban_ghi') || `${sourceFile}-${r}`;

    records.push({
      id,
      sourceFile,
      label: getVal('Nhan_du_lieu') || 'Dữ liệu khảo sát',
      cohort: getVal('Doi_tuong') || 'Khác',
      status,
      isValid: status === 'HOP_LE',
      scores,
      themes,
      rawThemes,
    });
  }

  return records;
}

export function computeQuestionStats(records: SurveyRecord[]): QuestionStats[] {
  return QUESTION_KEYS.map((key) => {
    const values = records
      .map((r) => r.scores[key])
      .filter((v): v is number => v !== null);

    const count = values.length;
    const dist: Record<1 | 2 | 3 | 4 | 5, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };

    if (count === 0) {
      return {
        key,
        label: QUESTION_LABELS[key],
        count: 0,
        mean: 0,
        sd: 0,
        median: 0,
        min: 0,
        max: 0,
        distribution: dist,
        agreeRate: 0,
        disagreeRate: 0,
      };
    }

    let sum = 0;
    for (const v of values) {
      sum += v;
      const bucket = Math.min(5, Math.max(1, Math.round(v))) as 1 | 2 | 3 | 4 | 5;
      dist[bucket]++;
    }

    const mean = sum / count;
    const variance = values.reduce((acc, v) => acc + Math.pow(v - mean, 2), 0) / count;
    const sd = Math.sqrt(variance);
    const sorted = [...values].sort((a, b) => a - b);
    const mid = Math.floor(count / 2);
    const median = count % 2 !== 0 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;

    const agreeCount = dist[4] + dist[5];
    const disagreeCount = dist[1] + dist[2];

    return {
      key,
      label: QUESTION_LABELS[key],
      count,
      mean,
      sd,
      median,
      min: sorted[0],
      max: sorted[count - 1],
      distribution: dist,
      agreeRate: (agreeCount / count) * 100,
      disagreeRate: (disagreeCount / count) * 100,
    };
  });
}

export function computeCohortSummary(
  cohort: CohortName,
  allCohortRecords: SurveyRecord[],
  onlyValid = true
): CohortSummary {
  const total = allCohortRecords.length;
  const validRecords = allCohortRecords.filter((r) => r.isValid);
  const invalidRecords = allCohortRecords.filter((r) => !r.isValid);

  const invalidBreakdown: Record<string, number> = {};
  for (const r of invalidRecords) {
    invalidBreakdown[r.status] = (invalidBreakdown[r.status] || 0) + 1;
  }

  const targetRecords = onlyValid ? validRecords : allCohortRecords;
  const questionStats = computeQuestionStats(targetRecords);

  const allScores: number[] = [];
  for (const r of targetRecords) {
    for (const qk of QUESTION_KEYS) {
      const val = r.scores[qk];
      if (val !== null) allScores.push(val);
    }
  }

  const overallMean =
    allScores.length > 0 ? allScores.reduce((a, b) => a + b, 0) / allScores.length : 0;
  const overallSD =
    allScores.length > 0
      ? Math.sqrt(
          allScores.reduce((acc, v) => acc + Math.pow(v - overallMean, 2), 0) / allScores.length
        )
      : 0;

  return {
    cohort,
    total,
    valid: validRecords.length,
    invalid: invalidRecords.length,
    validRate: total > 0 ? (validRecords.length / total) * 100 : 0,
    invalidBreakdown,
    overallMean,
    overallSD,
    questionStats,
  };
}

export function computeThemeFrequencies(
  records: SurveyRecord[],
  column: ThemeColumnKey
): { items: ThemeFrequency[]; totalRecordsWithTheme: number; totalSelections: number } {
  const counts = new Map<string, number>();
  let totalRecordsWithTheme = 0;
  let totalSelections = 0;

  for (const rec of records) {
    const items = rec.themes[column];
    if (items.length > 0) totalRecordsWithTheme++;
    const uniqueInRecord = new Set(items);
    for (const item of uniqueInRecord) {
      counts.set(item, (counts.get(item) || 0) + 1);
      totalSelections++;
    }
  }

  const denomRecords = records.length || 1;
  const denomSelections = totalSelections || 1;

  const list: ThemeFrequency[] = Array.from(counts.entries())
    .map(([text, count]) => ({
      text,
      count,
      pctOfRecords: (count / denomRecords) * 100,
      pctOfSelections: (count / denomSelections) * 100,
    }))
    .sort((a, b) => b.count - a.count || a.text.localeCompare(b.text, 'vi'));

  return {
    items: list,
    totalRecordsWithTheme,
    totalSelections,
  };
}

export function exportRecordsToCsv(records: SurveyRecord[], filename = 'thong_ke_khao_sat.csv') {
  const headers = [
    'Nhan_du_lieu',
    'Ma_ban_ghi',
    'Doi_tuong',
    'Trang_thai',
    ...QUESTION_KEYS,
    'Muc_1_Thuc_trang',
    'Muc_2_Bieu_hien',
    'Muc_3_Nguyen_nhan',
    'Muc_4_He_qua_hoac_Ung_xu',
  ];

  const escapeCell = (val: string | number | null) => {
    if (val === null || val === undefined) return '';
    const str = String(val);
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const lines = [
    headers.join(','),
    ...records.map((r) =>
      [
        r.label,
        r.id,
        r.cohort,
        r.status,
        ...QUESTION_KEYS.map((k) => r.scores[k]),
        r.rawThemes.Muc_1_Thuc_trang,
        r.rawThemes.Muc_2_Bieu_hien,
        r.rawThemes.Muc_3_Nguyen_nhan,
        r.rawThemes.Muc_4_He_qua_hoac_Ung_xu,
      ]
        .map(escapeCell)
        .join(',')
    ),
  ];

  const blob = new Blob(['\uFEFF' + lines.join('\r\n')], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
