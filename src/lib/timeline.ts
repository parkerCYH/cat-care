export const TIMELINE_TYPES = {
  bowel: { label: '排便', icon: '💩', path: '/bowel', color: '#b45309' },
  vomit: { label: '嘔吐', icon: '🤮', path: '/vomit', color: '#16a34a' },
  fluid: { label: '點滴', icon: '💉', path: '/fluid-injection', color: '#2563eb' },
  weight: { label: '體重', icon: '⚖️', path: '/weight', color: '#111827' },
  bloodwork: { label: '驗血', icon: '🩸', path: '/bloodwork', color: '#9333ea' },
} as const;

export type TimelineType = keyof typeof TIMELINE_TYPES;
