import type {
  GetApiV1CatCareCats200Item,
  GetApiV1CatCareCatsCatIdTimeline200,
  GetApiV1CatCareCatsCatIdTimeline200ItemsItem as TimelineItem,
  TimelineBowelItem,
} from '@/api/generated/model';
import type { SessionUser } from '@/lib/session';
import { toTaipeiDateParam } from '@/lib/date';

function daysAgo(days: number) {
  return new Date(Date.now() - days * 86_400_000).toISOString();
}

export const session: { user: SessionUser } = {
  user: { id: 'mockup-user', name: 'Mockup 使用者', email: 'mockup@example.com', image: null },
};

export const cats: GetApiV1CatCareCats200Item[] = [
  { id: 'mockup-cat', name: '麻糬', createdAt: daysAgo(400) },
];

function bowel(
  id: string,
  days: number,
  stoolType: TimelineBowelItem['stoolType'],
  isAbnormal: boolean,
): TimelineBowelItem {
  return { id, type: 'bowel', occurredAt: daysAgo(days), stoolType, isAbnormal };
}

export const bowelItems: TimelineBowelItem[] = [
  bowel('bowel-1', 0, 'normal', false),
  bowel('bowel-2', 1, 'watery', true),
  bowel('bowel-3', 3, 'normal', false),
  bowel('bowel-4', 6, 'bloody', true),
  bowel('bowel-5', 40, 'soft', true),
];

export const normalItems: TimelineItem[] = [
  { id: 'weight-1', type: 'weight', occurredAt: daysAgo(2), weightGrams: 4200, method: 'catScale' },
  {
    id: 'vomit-1',
    type: 'vomit',
    occurredAt: daysAgo(4),
    vomitType: 'hairball',
    vomitTypeOther: null,
  },
  {
    id: 'fluid-1',
    type: 'fluid',
    occurredAt: daysAgo(5),
    site: 'nape',
    siteOther: null,
    volumeMl: 100,
  },
];

export function timelineOf(
  items: TimelineItem[],
  from: string,
  to: string,
): GetApiV1CatCareCatsCatIdTimeline200 {
  const sorted = [...items].sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));
  const dateOf = (item: TimelineItem) => toTaipeiDateParam(item.occurredAt);
  const older = sorted.find((item) => dateOf(item) < from);
  return {
    items: sorted.filter((item) => dateOf(item) >= from && dateOf(item) <= to),
    previousDate: older ? dateOf(older) : null,
  };
}
