export const TIMELINE_TYPES = {
  bowel: { icon: '💩', path: '/bowel', color: '#b45309' },
  feeding: { icon: '🍽️', path: '/feeding', color: '#0d9488' },
  vomit: { icon: '🤮', path: '/vomit', color: '#16a34a' },
  fluid: { icon: '💉', path: '/fluid-injection', color: '#2563eb' },
  weight: { icon: '⚖️', path: '/weight', color: '#111827' },
  visit: { icon: '🏥', path: '/visit', color: '#db2777' },
  bloodwork: { icon: '🩸', path: '/bloodwork', color: '#9333ea' },
} as const;

export type TimelineType = keyof typeof TIMELINE_TYPES;
