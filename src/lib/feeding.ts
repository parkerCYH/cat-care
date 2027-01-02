import { getLanguage } from '@/i18n/language';

export const FOODS = ['dry', 'can', 'pouch', 'treat', 'other'] as const;

export interface FeedingAmount {
  food: (typeof FOODS)[number];
  grams: number | null;
  portions: number | null;
}

export interface FeedingRecord extends FeedingAmount {
  id: string;
  recordedAt: string;
  foodOther: string | null;
  notes: string | null;
}

export interface TimelineFeedingItem extends FeedingAmount {
  id: string;
  occurredAt: string;
  type: 'feeding';
  foodOther: string | null;
}

const TEXTS = {
  zh: {
    newTitle: '新增餵食',
    detailTitle: '餵食紀錄',
    food: '給什麼',
    foodOther: '是什麼',
    amount: '給了多少',
    grams: '給了多少(公克)',
    portions: '給了多少(份)',
    portionHint: '一份是一罐或一包',
    less: '減半份',
    more: '加半份',
    requiredFood: '請選給什麼',
    requiredGrams: '請填公克數',
    requiredOther: '請寫是什麼',
    foods: { dry: '乾糧', can: '罐頭', pouch: '副食餐包', treat: '零食', other: '其他' },
    portionCount: (count: number) => `${count} 份`,
  },
  en: {
    newTitle: 'New feeding',
    detailTitle: 'Feeding record',
    food: 'Food',
    foodOther: 'What was it',
    amount: 'Amount given',
    grams: 'Amount given (grams)',
    portions: 'Amount given (servings)',
    portionHint: 'One serving is one can or one pouch',
    less: 'Half a serving less',
    more: 'Half a serving more',
    requiredFood: 'Choose the food',
    requiredGrams: 'Enter the grams',
    requiredOther: 'Enter what it was',
    foods: { dry: 'Dry food', can: 'Canned food', pouch: 'Food pouch', treat: 'Treat', other: 'Other' },
    portionCount: (count: number) => `${count} ${count > 1 ? 'servings' : 'serving'}`,
  },
};

export function feedingTexts() {
  return TEXTS[getLanguage() === 'en' ? 'en' : 'zh'];
}

export function formatFeedingAmount({ food, grams, portions }: FeedingAmount) {
  return food === 'dry' ? `${grams} g` : feedingTexts().portionCount(portions ?? 1);
}
