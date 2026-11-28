import {
  EfficacyDeltaBucket,
  EfficacyRecord,
  EfficacySummaryRow,
  EfficacyTransitionStats,
} from '../types/survey';

export const EFFICACY_GROUP_ORDER = ['Học sinh', 'Phụ huynh', 'Nhà trường', 'Cộng đồng'];

export const EFFICACY_GROUP_COLORS: Record<string, { hex: string; text: string; bg: string }> = {
  'Học sinh': { hex: '#0D9488', text: 'text-teal-700', bg: 'bg-teal-600' },
  'Phụ huynh': { hex: '#D97706', text: 'text-amber-700', bg: 'bg-amber-600' },
  'Nhà trường': { hex: '#2563EB', text: 'text-blue-700', bg: 'bg-blue-600' },
  'Cộng đồng': { hex: '#7C3AED', text: 'text-violet-700', bg: 'bg-violet-600' },
};

export function getEfficacyGroupColor(group: string) {
  return (
    EFFICACY_GROUP_COLORS[group] || {
      hex: '#475569',
      text: 'text-slate-700',
      bg: 'bg-slate-600',
    }
  );
}

export function sortEfficacyGroups(groups: string[]): string[] {
  return [...groups].sort((a, b) => {
    const ia = EFFICACY_GROUP_ORDER.indexOf(a);
    const ib = EFFICACY_GROUP_ORDER.indexOf(b);
    if (ia >= 0 && ib >= 0) return ia - ib;
    if (ia >= 0) return -1;
    if (ib >= 0) return 1;
    return a.localeCompare(b, 'vi');
  });
}

function parseCsvRows(csvText: string): string[][] {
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

  return rows;
}

export function parseEfficacyCsvText(csvText: string): EfficacyRecord[] {
  const rows = parseCsvRows(csvText);
  if (rows.length < 2) return [];

  const headers = rows[0].map((h) => h.trim());
  const colIdx = (name: string) => headers.indexOf(name);

  const records: EfficacyRecord[] = [];
  for (let r = 1; r < rows.length; r++) {
    const row = rows[r];
    if (row.length < 9 || row.every((c) => !c.trim())) continue;

    const getVal = (name: string) => {
      const idx = colIdx(name);
      return idx >= 0 && idx < row.length ? row[idx].trim() : '';
    };

    const preScore = Number(getVal('Diem_Truoc_Likert'));
    const postScore = Number(getVal('Diem_Sau_Likert'));
    const prePassRaw = Number(getVal('Dat_Truoc_0_1'));
    const postPassRaw = Number(getVal('Dat_Sau_0_1'));
    const deltaRaw = getVal('Chenh_lech_diem');
    const deltaParsed = deltaRaw !== '' ? Number(deltaRaw) : postScore - preScore;

    if (!Number.isFinite(preScore) || !Number.isFinite(postScore)) continue;

    records.push({
      id: getVal('Ma_phieu') || `ROW-${r}`,
      group: getVal('Nhom_doi_tuong') || 'Khác',
      subGroup: getVal('Phan_nhom') || 'Khác',
      indicator: getVal('Chi_so_danh_gia') || 'Chỉ số chung',
      preScore,
      prePass: prePassRaw === 1,
      postScore,
      postPass: postPassRaw === 1,
      delta: Number.isFinite(deltaParsed) ? deltaParsed : postScore - preScore,
    });
  }

  return records;
}

function calcMeanAndSD(values: number[]): { mean: number; sd: number } {
  const n = values.length;
  if (n === 0) return { mean: 0, sd: 0 };
  const mean = values.reduce((acc, v) => acc + v, 0) / n;
  const variance = values.reduce((acc, v) => acc + Math.pow(v - mean, 2), 0) / n;
  return { mean, sd: Math.sqrt(variance) };
}

export function computeEfficacySummary(
  records: EfficacyRecord[],
  key: string,
  group: string,
  label: string
): EfficacySummaryRow {
  const count = records.length;
  const participantCount = new Set(records.map((r) => r.id)).size;

  if (count === 0) {
    return {
      key,
      group,
      label,
      count: 0,
      participantCount: 0,
      preMean: 0,
      preSD: 0,
      postMean: 0,
      postSD: 0,
      meanDelta: 0,
      prePassCount: 0,
      prePassRate: 0,
      postPassCount: 0,
      postPassRate: 0,
      passRateGain: 0,
      improvedCount: 0,
      unchangedCount: 0,
      declinedCount: 0,
      cohenD: 0,
    };
  }

  const preStats = calcMeanAndSD(records.map((r) => r.preScore));
  const postStats = calcMeanAndSD(records.map((r) => r.postScore));
  const deltaStats = calcMeanAndSD(records.map((r) => r.delta));

  const prePassCount = records.filter((r) => r.prePass).length;
  const postPassCount = records.filter((r) => r.postPass).length;
  const prePassRate = (prePassCount / count) * 100;
  const postPassRate = (postPassCount / count) * 100;

  const improvedCount = records.filter((r) => r.delta > 0).length;
  const unchangedCount = records.filter((r) => r.delta === 0).length;
  const declinedCount = records.filter((r) => r.delta < 0).length;

  return {
    key,
    group,
    label,
    count,
    participantCount,
    preMean: preStats.mean,
    preSD: preStats.sd,
    postMean: postStats.mean,
    postSD: postStats.sd,
    meanDelta: deltaStats.mean,
    prePassCount,
    prePassRate,
    postPassCount,
    postPassRate,
    passRateGain: postPassRate - prePassRate,
    improvedCount,
    unchangedCount,
    declinedCount,
    cohenD: deltaStats.sd > 0 ? deltaStats.mean / deltaStats.sd : 0,
  };
}

export function computeIndicatorSummaries(records: EfficacyRecord[]): EfficacySummaryRow[] {
  const map = new Map<string, { group: string; indicator: string; rows: EfficacyRecord[] }>();
  for (const r of records) {
    const k = `${r.group}|||${r.indicator}`;
    if (!map.has(k)) {
      map.set(k, { group: r.group, indicator: r.indicator, rows: [] });
    }
    map.get(k)!.rows.push(r);
  }

  const orderedGroups = sortEfficacyGroups(Array.from(new Set(records.map((r) => r.group))));
  const entries = Array.from(map.entries()).sort((a, b) => {
    const ga = orderedGroups.indexOf(a[1].group);
    const gb = orderedGroups.indexOf(b[1].group);
    if (ga !== gb) return ga - gb;
    return 0; // preserve appearance order within each group
  });

  return entries.map(([k, val]) =>
    computeEfficacySummary(val.rows, k, val.group, val.indicator)
  );
}

export function computeSubGroupSummaries(records: EfficacyRecord[]): EfficacySummaryRow[] {
  const map = new Map<string, { group: string; subGroup: string; rows: EfficacyRecord[] }>();
  for (const r of records) {
    const k = `${r.group}|||${r.subGroup}`;
    if (!map.has(k)) {
      map.set(k, { group: r.group, subGroup: r.subGroup, rows: [] });
    }
    map.get(k)!.rows.push(r);
  }

  const orderedGroups = sortEfficacyGroups(Array.from(new Set(records.map((r) => r.group))));
  const entries = Array.from(map.entries()).sort((a, b) => {
    const ga = orderedGroups.indexOf(a[1].group);
    const gb = orderedGroups.indexOf(b[1].group);
    if (ga !== gb) return ga - gb;
    return a[1].subGroup.localeCompare(b[1].subGroup, 'vi');
  });

  return entries.map(([k, val]) =>
    computeEfficacySummary(val.rows, k, val.group, val.subGroup)
  );
}

export function computeDeltaDistribution(records: EfficacyRecord[]): EfficacyDeltaBucket[] {
  const counts = new Map<number, number>();
  for (const r of records) {
    counts.set(r.delta, (counts.get(r.delta) || 0) + 1);
  }
  const total = records.length || 1;
  return Array.from(counts.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([delta, count]) => ({
      delta,
      count,
      pct: (count / total) * 100,
    }));
}

export function computeTransitionStats(records: EfficacyRecord[]): EfficacyTransitionStats {
  let newlyPassed = 0;
  let retainedPass = 0;
  let remainedUnpassed = 0;
  let droppedPass = 0;

  for (const r of records) {
    if (!r.prePass && r.postPass) newlyPassed++;
    else if (r.prePass && r.postPass) retainedPass++;
    else if (!r.prePass && !r.postPass) remainedUnpassed++;
    else droppedPass++;
  }

  return { newlyPassed, retainedPass, remainedUnpassed, droppedPass };
}

export function exportEfficacyToCsv(
  records: EfficacyRecord[],
  filename = 'du_lieu_hieu_qua_21_ngay.csv'
) {
  const headers = [
    'Ma_phieu',
    'Nhom_doi_tuong',
    'Phan_nhom',
    'Chi_so_danh_gia',
    'Diem_Truoc_Likert',
    'Dat_Truoc_0_1',
    'Diem_Sau_Likert',
    'Dat_Sau_0_1',
    'Chenh_lech_diem',
  ];

  const escapeCell = (val: string | number) => {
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
        r.id,
        r.group,
        r.subGroup,
        r.indicator,
        r.preScore,
        r.prePass ? 1 : 0,
        r.postScore,
        r.postPass ? 1 : 0,
        r.delta,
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
