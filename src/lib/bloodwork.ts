import { getMessages } from "@/i18n/language";
import type { BloodFieldKey } from "@/i18n/messages/blood";

export interface BloodworkField {
  key: string;
  label: string;
  unit: string;
}

/**
 * 34 項驗血欄位（parker-api 票 18 定案，見 docs/services/parker-api/cat-care.md「驗血紀錄」段落）。
 * key 對應後端 API 欄位名稱，兩區塊（生化／CBC）供表單分組與明細頁顯示共用。
 */
function field(key: BloodFieldKey, unit: string): BloodworkField {
  return {
    key,
    unit,
    get label() {
      return getMessages().blood.fields[key];
    },
  };
}

export const BIOCHEM_FIELDS: BloodworkField[] = [
  field("glu", "mg/dL"),
  field("crea", "mg/dL"),
  field("bun", "mg/dL"),
  field("bunCrea", ""),
  field("tp", "g/dL"),
  field("alb", "g/dL"),
  field("glob", "g/dL"),
  field("albGlob", ""),
  field("alt", "U/L"),
  field("alkp", "U/L"),
  field("fpl", "U/L"),
  field("na", "mmol/L"),
  field("k", "mmol/L"),
  field("naK", ""),
  field("cl", "mmol/L"),
  field("osmCalc", "mmol/kg"),
  field("tt4", "µg/dL"),
];

export const CBC_FIELDS: BloodworkField[] = [
  field("wbc", "10⁹/L"),
  field("lym", "10⁹/L"),
  field("mono", "10⁹/L"),
  field("gran", "10⁹/L"),
  field("lymPercent", "%"),
  field("monPercent", "%"),
  field("graPercent", "%"),
  field("hgb", "g/dL"),
  field("hct", "%"),
  field("rbc", "10¹²/L"),
  field("mcv", "fL"),
  field("mch", "pg"),
  field("mchc", "g/dL"),
  field("rdwPercent", "%"),
  field("rdwa", "fL"),
  field("plt", "10⁹/L"),
  field("mpv", "fL"),
];

export const BLOODWORK_FIELDS: BloodworkField[] = [
  ...BIOCHEM_FIELDS,
  ...CBC_FIELDS,
];

export function formatBloodworkValue(
  value: number | null | undefined,
  unit: string,
): string {
  if (value === null || value === undefined)
    return getMessages().common.notProvided;
  return unit ? `${value} ${unit}` : `${value}`;
}
