export type CohortName = 'Giáo viên' | 'Học sinh' | 'Phụ huynh' | string;

export type ValidityStatus =
  | 'HOP_LE'
  | 'KHONG_HOP_LE_TRONG'
  | 'KHONG_HOP_LE_FULL_1'
  | 'KHONG_HOP_LE_FULL_5'
  | 'KHONG_HOP_LE_THIEU_CAU'
  | string;

export type QuestionKey =
  | 'Cau_1'
  | 'Cau_2'
  | 'Cau_3'
  | 'Cau_4'
  | 'Cau_5'
  | 'Cau_6'
  | 'Cau_7'
  | 'Cau_8'
  | 'Cau_9'
  | 'Cau_10';

export type ThemeColumnKey =
  | 'Muc_1_Thuc_trang'
  | 'Muc_2_Bieu_hien'
  | 'Muc_3_Nguyen_nhan'
  | 'Muc_4_He_qua_hoac_Ung_xu';

export interface SurveyRecord {
  id: string; // Ma_ban_ghi
  sourceFile: string;
  label: string; // Nhan_du_lieu
  cohort: CohortName; // Doi_tuong
  status: ValidityStatus; // Trang_thai
  isValid: boolean;
  scores: Record<QuestionKey, number | null>;
  themes: Record<ThemeColumnKey, string[]>;
  rawThemes: Record<ThemeColumnKey, string>;
}

export interface QuestionStats {
  key: QuestionKey;
  label: string;
  count: number;
  mean: number;
  sd: number;
  median: number;
  min: number;
  max: number;
  distribution: Record<1 | 2 | 3 | 4 | 5, number>;
  agreeRate: number; // % of 4 & 5
  disagreeRate: number; // % of 1 & 2
}

export interface ThemeFrequency {
  text: string;
  count: number;
  pctOfRecords: number;
  pctOfSelections: number;
}

export interface CohortSummary {
  cohort: CohortName;
  total: number;
  valid: number;
  invalid: number;
  validRate: number;
  invalidBreakdown: Record<string, number>;
  overallMean: number;
  overallSD: number;
  questionStats: QuestionStats[];
}

export type ActiveTab = 'overview' | 'likert' | 'themes' | 'records' | 'efficacy';

export interface EfficacyRecord {
  id: string; // Ma_phieu
  group: string; // Nhom_doi_tuong
  subGroup: string; // Phan_nhom
  indicator: string; // Chi_so_danh_gia
  preScore: number; // Diem_Truoc_Likert
  prePass: boolean; // Dat_Truoc_0_1 === 1
  postScore: number; // Diem_Sau_Likert
  postPass: boolean; // Dat_Sau_0_1 === 1
  delta: number; // Chenh_lech_diem
}

export interface EfficacySummaryRow {
  key: string;
  group: string;
  label: string;
  count: number;
  participantCount: number;
  preMean: number;
  preSD: number;
  postMean: number;
  postSD: number;
  meanDelta: number;
  prePassCount: number;
  prePassRate: number;
  postPassCount: number;
  postPassRate: number;
  passRateGain: number;
  improvedCount: number;
  unchangedCount: number;
  declinedCount: number;
  cohenD: number;
}

export interface EfficacyDeltaBucket {
  delta: number;
  count: number;
  pct: number;
}

export interface EfficacyTransitionStats {
  newlyPassed: number; // 0 -> 1
  retainedPass: number; // 1 -> 1
  remainedUnpassed: number; // 0 -> 0
  droppedPass: number; // 1 -> 0
}

