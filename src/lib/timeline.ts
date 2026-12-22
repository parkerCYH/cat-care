export const TIMELINE_TYPES = {
  bowel: { label: '排便', icon: '💩', path: '/bowel' },
  vomit: { label: '嘔吐', icon: '🤮', path: '/vomit' },
  fluid: { label: '點滴', icon: '💉', path: '/fluid-injection' },
  weight: { label: '體重', icon: '⚖️', path: '/weight' },
  bloodwork: { label: '驗血', icon: '🩸', path: '/bloodwork' },
} as const;

export type TimelineType = keyof typeof TIMELINE_TYPES;
