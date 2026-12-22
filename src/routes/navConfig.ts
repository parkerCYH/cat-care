export interface NavItem {
  label: string;
  path: string;
}

export const navItems: NavItem[] = [
  { label: '首頁', path: '/' },
  { label: '歷史紀錄', path: '/history' },
  { label: '排便歷史', path: '/bowel/calendar' },
  { label: '體重歷史', path: '/weight/chart' },
  // 票 25 — 聊天(票 15 定案:獨立導覽入口,不掛在任何貓咪詳情頁底下)
  { label: '聊天', path: '/chat' },
  { label: '貓咪管理', path: '/cats' },
];
