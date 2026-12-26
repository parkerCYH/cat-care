import { getMessages } from '@/i18n/language';
import type { BloodFieldKey } from '@/i18n/messages/blood';

export interface BloodworkField {
  key: BloodFieldKey;
  unit: string;
}

/**
 * 34 項驗血欄位（parker-api 票 18 定案，見 docs/services/parker-api/cat-care.md「驗血紀錄」段落）。
 * key 對應後端 API 欄位名稱，兩區塊（生化／CBC）供表單分組與明細頁顯示共用。
 */
export const BIOCHEM_FIELDS: BloodworkField[] = [
  { key: 'glu', unit: 'mg/dL' },
  { key: 'crea', unit: 'mg/dL' },
  { key: 'bun', unit: 'mg/dL' },
  { key: 'bunCrea', unit: '' },
  { key: 'tp', unit: 'g/dL' },
  { key: 'alb', unit: 'g/dL' },
  { key: 'glob', unit: 'g/dL' },
  { key: 'albGlob', unit: '' },
  { key: 'alt', unit: 'U/L' },
  { key: 'alkp', unit: 'U/L' },
  { key: 'fpl', unit: 'U/L' },
  { key: 'na', unit: 'mmol/L' },
  { key: 'k', unit: 'mmol/L' },
  { key: 'naK', unit: '' },
  { key: 'cl', unit: 'mmol/L' },
  { key: 'osmCalc', unit: 'mmol/kg' },
  { key: 'tt4', unit: 'µg/dL' },
];

export const CBC_FIELDS: BloodworkField[] = [
  { key: 'wbc', unit: '10⁹/L' },
  { key: 'lym', unit: '10⁹/L' },
  { key: 'mono', unit: '10⁹/L' },
  { key: 'gran', unit: '10⁹/L' },
  { key: 'lymPercent', unit: '%' },
  { key: 'monPercent', unit: '%' },
  { key: 'graPercent', unit: '%' },
  { key: 'hgb', unit: 'g/dL' },
  { key: 'hct', unit: '%' },
  { key: 'rbc', unit: '10¹²/L' },
  { key: 'mcv', unit: 'fL' },
  { key: 'mch', unit: 'pg' },
  { key: 'mchc', unit: 'g/dL' },
  { key: 'rdwPercent', unit: '%' },
  { key: 'rdwa', unit: 'fL' },
  { key: 'plt', unit: '10⁹/L' },
  { key: 'mpv', unit: 'fL' },
];

export const BLOODWORK_FIELDS: BloodworkField[] = [...BIOCHEM_FIELDS, ...CBC_FIELDS];

export function formatBloodworkValue(value: number | null | undefined, unit: string): string {
  if (value === null || value === undefined) return getMessages().common.notProvided;
  return unit ? `${value} ${unit}` : `${value}`;
}
