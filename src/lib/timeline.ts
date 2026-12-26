import { getMessages } from '@/i18n/language';

export const TIMELINE_TYPES = {
  bowel: { get label() { return getMessages().timeline.bowel; }, icon: '💩', path: '/bowel', color: '#b45309' },
  vomit: { get label() { return getMessages().timeline.vomit; }, icon: '🤮', path: '/vomit', color: '#16a34a' },
  fluid: { get label() { return getMessages().timeline.fluid; }, icon: '💉', path: '/fluid-injection', color: '#2563eb' },
  weight: { get label() { return getMessages().timeline.weight; }, icon: '⚖️', path: '/weight', color: '#111827' },
  bloodwork: { get label() { return getMessages().timeline.bloodwork; }, icon: '🩸', path: '/bloodwork', color: '#9333ea' },
} as const;

export type TimelineType = keyof typeof TIMELINE_TYPES;
