export interface NavItem {
  key: 'home' | 'history' | 'healthChecks' | 'chat' | 'cats';
  path: string;
}

export const navItems: NavItem[] = [
  { key: 'home', path: '/' },
  { key: 'history', path: '/history' },
  { key: 'healthChecks', path: '/health-checks' },
  { key: 'chat', path: '/chat' },
  { key: 'cats', path: '/cats' },
];
