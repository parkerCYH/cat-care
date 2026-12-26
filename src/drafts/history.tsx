import type { ReactElement } from 'react';
import type { TimelineType } from '@/lib/timeline';
import type { GetApiV1CatCareCatsCatIdTimeline200ItemsItem as TimelineItem } from '@/api/generated/model';

export interface HistoryDraft {
  matches: (item: TimelineItem) => boolean;
  emptyText: string | null;
}

const NO_DRAFT: HistoryDraft = { matches: () => true, emptyText: null };

export const useHistoryDraft: (filter: TimelineType | null) => HistoryDraft = () => NO_DRAFT;

export const HistoryDraftControl: (props: { filter: TimelineType | null }) => ReactElement | null =
  () => null;
