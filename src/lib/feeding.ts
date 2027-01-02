import { getLanguage } from '@/i18n/language';

export const FOODS = ['dry', 'wet', 'treat', 'other'] as const;
export const AMOUNTS = ['all', 'half', 'little', 'none'] as const;

export interface FeedingRecord {
  id: string;
  recordedAt: string;
  food: (typeof FOODS)[number];
  foodOther: string | null;
  amount: (typeof AMOUNTS)[number];
  grams: number | null;
  notes: string | null;
}

export interface TimelineFeedingItem {
  id: string;
  occurredAt: string;
  type: 'feeding';
  food: FeedingRecord['food'];
  foodOther: string | null;
  amount: FeedingRecord['amount'];
}

const TEXTS = {
  zh: {
    newTitle: '新增餵食',
    detailTitle: '餵食紀錄',
    food: '吃什麼',
    foodOther: '是什麼',
    amount: '吃了多少',
    grams: '公克數(選填)',
    more: '公克數、備註(選填)',
    required: '請選吃什麼和吃了多少',
    foods: { dry: '乾糧', wet: '濕食', treat: '零食', other: '其他' },
    amounts: { all: '吃完', half: '一半', little: '一點', none: '沒吃' },
  },
  en: {
    newTitle: 'New feeding',
    detailTitle: 'Feeding record',
    food: 'Food',
    foodOther: 'What was it',
    amount: 'How much was eaten',
    grams: 'Grams (optional)',
    more: 'Grams and notes (optional)',
    required: 'Choose the food and how much was eaten',
    foods: { dry: 'Dry food', wet: 'Wet food', treat: 'Treat', other: 'Other' },
    amounts: { all: 'All', half: 'Half', little: 'A little', none: 'None' },
  },
};

export function feedingTexts() {
  return TEXTS[getLanguage() === 'en' ? 'en' : 'zh'];
}
