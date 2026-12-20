import { PublicCompetitions } from '../components/TourOperations';
import { lazy, Suspense, type ReactNode } from 'react';
const Admin = lazy(() => import('../pages/Admin').then((module) => ({ default: module.Admin })));
import { Betting } from '../pages/Betting';
import { CourseGuidePage } from '../pages/CourseGuidePage';
import { Dashboard } from '../pages/Dashboard';
import { Matches } from '../pages/Matches';
import { Stats } from '../pages/Stats';
import { Teams } from '../pages/Teams';
import { TourInfo } from '../pages/TourInfo';
import { Tours } from '../pages/Tours';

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
  { path: '/admin', element: <Suspense fallback={<p className="card">Loading admin…</p>}><Admin /></Suspense> },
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
