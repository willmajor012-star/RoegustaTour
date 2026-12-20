export type PublicNavigationItem = {
  path: string;
  label: string;
  icon: 'home' | 'golf' | 'tours' | 'calendar' | 'weather' | 'chart' | 'coin';
};

// Five destinations fit a phone without crowding. Each one owns a group of
// pages (see BottomNav) so every screen highlights the tab it belongs to.
export const navigationItems: PublicNavigationItem[] = [
  { path: '/', label: 'Home', icon: 'home' },
  { path: '/matches', label: 'Golf', icon: 'golf' },
  { path: '/info', label: 'Plan', icon: 'calendar' },
  { path: '/history', label: 'History', icon: 'tours' },
  { path: '/betting', label: 'Bet Punto', icon: 'coin' },
];

export const planPaths = ['/info', '/weather', '/courses'];
export const historyPaths = ['/history', '/tours', '/stats'];

export function navigationSection(path: string): string {
  if (path === '/' || path === '/score') return '/';
  if (path === '/matches' || path === '/competitions' || path === '/teams') return '/matches';
  if (planPaths.includes(path) || path.startsWith('/courses/')) return '/info';
  if (historyPaths.some((root) => path === root || path.startsWith(`${root}/`))) return '/history';
  if (path === '/betting') return '/betting';
  return path;
}
