export interface NavItem {
  key: 'home' | 'history' | 'healthChecks' | 'fluid' | 'vomit' | 'chat' | 'cats';
  path: string;
}

export const navItems: NavItem[] = [
  { key: 'home', path: '/' },
  { key: 'history', path: '/history' },
  { key: 'healthChecks', path: '/health-checks' },
  { key: 'fluid', path: '/fluid-injection' },
  { key: 'vomit', path: '/vomit' },
  { key: 'chat', path: '/chat' },
  { key: 'cats', path: '/cats' },
];
