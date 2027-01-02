import { getMessages } from '@/i18n/language';
import { dateTimeLocalSchema } from '@/lib/date';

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

export const FOOD_ICONS = { dry: '🥣', can: '🥫', pouch: '🐟', treat: '🍪', other: '❓' };

export const PORTION_STEP = 0.5;

export const PORTIONS_MAX = 100;

export function hasPortionHint(food: FeedingAmount['food']) {
  return food === 'can' || food === 'pouch';
}

export function findFeedingIssue(draft: {
  food: FeedingAmount['food'] | undefined;
  foodOther: string;
  grams: string;
  recordedAt: string;
}) {
  if (!draft.food) return 'requiredFood';
  if (draft.food === 'dry' && !(Number(draft.grams) > 0)) return 'requiredGrams';
  if (draft.food === 'other' && !draft.foodOther.trim()) return 'requiredOther';
  const time = dateTimeLocalSchema('timeRequired').safeParse(draft.recordedAt);
  if (time.success) return null;
  return time.error.issues[0].message === 'timeInFuture' ? 'timeInFuture' : 'timeRequired';
}

export function formatFoodName(food: FeedingAmount['food'], foodOther: string | null) {
  const { foods } = getMessages().feeding;
  return food === 'other' ? foodOther || foods.other : foods[food];
}

export function formatFeedingAmount({ food, grams, portions }: FeedingAmount) {
  return food === 'dry' ? `${grams} g` : getMessages().feeding.portionCount(portions ?? 1);
}
