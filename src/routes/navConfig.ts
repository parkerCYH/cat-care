import { TIMELINE_TYPES } from '@/lib/timeline';
export interface NavItem {
  key: 'home' | 'history' | 'healthChecks' | 'fluid' | 'vomit' | 'chat' | 'cats';
  path: string;
}

export const navItems: NavItem[] = [
  { key: 'home', path: '/' },
  { key: 'history', path: '/history' },
  { key: 'healthChecks', path: '/health-checks' },
  { key: 'fluid', path: TIMELINE_TYPES.fluid.path },
  { key: 'vomit', path: TIMELINE_TYPES.vomit.path },
  { key: 'chat', path: '/chat' },
  { key: 'cats', path: '/cats' },
];
