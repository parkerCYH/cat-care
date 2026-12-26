export interface NavItem {
  key: 'home' | 'history' | 'chat' | 'cats';
  path: string;
}

export const navItems: NavItem[] = [
  { key: 'home', path: '/' },
  { key: 'history', path: '/history' },
  { key: 'chat', path: '/chat' },
  { key: 'cats', path: '/cats' },
];
