import { getMessages } from '@/i18n/language';
import { dateTimeLocalSchema } from '@/lib/date';
import { PostApiV1CatCareCatsCatIdFeedingRecordsBodyFood } from '@/api/generated/model';
import { GRAMS_MAX } from '../../server/shared/feeding-limit';

export const FOODS = Object.values(
  PostApiV1CatCareCatsCatIdFeedingRecordsBodyFood,
) as PostApiV1CatCareCatsCatIdFeedingRecordsBodyFood[];

export interface FeedingAmount {
  food: PostApiV1CatCareCatsCatIdFeedingRecordsBodyFood;
  grams: number | null;
  portions: number | null;
}

export const FOOD_ICONS = { dry: '🥣', can: '🥫', pouch: '🐟', treat: '🍪', other: '❓' };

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
  if (draft.food === 'dry' && Number(draft.grams) > GRAMS_MAX) return 'gramsTooLarge';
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
