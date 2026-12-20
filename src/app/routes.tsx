import { lazy, Suspense, type ComponentProps, type ComponentType, type ReactNode } from 'react';
import { Dashboard } from '../pages/Dashboard';

// Home loads with the app. Every other screen is its own small download,
// fetched in the background once Home is showing so tab switches stay instant.
const pageLoaders = {
  Admin: () => import('../pages/Admin').then((module) => ({ default: module.Admin })),
  Betting: () => import('../pages/Betting').then((module) => ({ default: module.Betting })),
  CourseGuidePage: () => import('../pages/CourseGuidePage').then((module) => ({ default: module.CourseGuidePage })),
  Matches: () => import('../pages/Matches').then((module) => ({ default: module.Matches })),
  PublicCompetitions: () => import('../components/TourOperations').then((module) => ({ default: module.PublicCompetitions })),
  Stats: () => import('../pages/Stats').then((module) => ({ default: module.Stats })),
  Teams: () => import('../pages/Teams').then((module) => ({ default: module.Teams })),
  TourInfo: () => import('../pages/TourInfo').then((module) => ({ default: module.TourInfo })),
  Tours: () => import('../pages/Tours').then((module) => ({ default: module.Tours })),
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function page<C extends ComponentType<any>>(load: () => Promise<{ default: C }>, fallback = 'Loading…') {
  const Page = lazy(load) as unknown as ComponentType<ComponentProps<C>>;
  return (props: ComponentProps<C>) => <Suspense fallback={<p className="card" role="status">{fallback}</p>}><Page {...props} /></Suspense>;
}

const Admin = page(pageLoaders.Admin, 'Loading admin…');
const Betting = page(pageLoaders.Betting);
const CourseGuidePage = page(pageLoaders.CourseGuidePage);
const Matches = page(pageLoaders.Matches);
const PublicCompetitions = page(pageLoaders.PublicCompetitions);
const Stats = page(pageLoaders.Stats);
const Teams = page(pageLoaders.Teams);
const TourInfo = page(pageLoaders.TourInfo);
const Tours = page(pageLoaders.Tours);

export function preloadPublicPages() {
  const { Admin: _admin, ...publicPages } = pageLoaders;
  Object.values(publicPages).forEach((load) => { void load().catch(() => undefined); });
}

export type AppRoute = {
  path: string;
  element: ReactNode;
  matches?: (pathname: string) => boolean;
};

export const routes: AppRoute[] = [
  { path: '/', element: <Dashboard /> },
  { path: '/competitions', element: <PublicCompetitions /> },
  { path: '/matches', element: <Matches /> },
  { path: '/teams', element: <Teams /> },
  { path: '/history', element: <Tours /> },
  { path: '/history/:year', matches: (pathname) => /^\/history\/\d{4}$/.test(pathname), element: <Tours /> },
  { path: '/tours', element: <Tours /> },
  { path: '/tours/current', element: <Tours openCurrent /> },
  { path: '/tours/current/leaderboard', element: <Tours openCurrent initialSection="leaderboard" /> },
  { path: '/weather', element: <TourInfo initialTab="weather" /> },
  { path: '/info', element: <TourInfo /> },
  { path: '/courses', element: <TourInfo initialTab="courses" /> },
  { path: '/courses/:slug', matches: (pathname) => /^\/courses\/[^/]+$/.test(pathname), element: <CourseGuidePage /> },
  { path: '/betting', element: <Betting /> },
  { path: '/score', element: <Tours openCurrent /> },
  { path: '/stats', element: <Stats /> },
  { path: '/admin', element: <Admin /> },
];

export function routeForPath(pathname: string) {
  const route = routes.find((route) => route.path === pathname || route.matches?.(pathname)) ?? routes[0];
  if (route.path === '/courses/:slug') return { ...route, element: <CourseGuidePage slug={decodeURIComponent(pathname.split('/')[2])} /> };
  if (route.path === '/history/:year') return { ...route, element: <Tours tourYear={Number(pathname.split('/')[2])} /> };
  return route;
}

export function isRoutePath(pathname: string) {
  return routes.some((route) => route.path === pathname || route.matches?.(pathname));
}
