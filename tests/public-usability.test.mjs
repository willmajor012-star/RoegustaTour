import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { loadTs } from './helpers/load-ts.mjs';

const navigationSource = readFileSync('src/app/navigation.ts', 'utf8');
const routesSource = readFileSync('src/app/routes.tsx', 'utf8');
const bottomNavSource = readFileSync('src/components/BottomNav.tsx', 'utf8');
const dashboardSource = readFileSync('src/pages/Dashboard.tsx', 'utf8');
const golfSource = readFileSync('src/pages/Matches.tsx', 'utf8');
const teamsSource = readFileSync('src/pages/Teams.tsx', 'utf8');
const usabilityCss = readFileSync('src/styles/usability.css', 'utf8');
const experienceCss = readFileSync('src/styles/experience.css', 'utf8');

test('primary mobile navigation is five grouped destinations without a More drawer', () => {
  const primaryBlock = navigationSource.slice(navigationSource.indexOf('export const navigationItems'), navigationSource.indexOf('export const planPaths'));
  assert.equal((primaryBlock.match(/\{ path:/g) ?? []).length, 5);
  for (const label of ['Home', 'Golf', 'Plan', 'History', 'Bet Punto']) assert.match(primaryBlock, new RegExp(`label: '${label}'`));
  for (const label of ['Score', 'More', 'Admin', 'Weather', 'Stats']) assert.doesNotMatch(primaryBlock, new RegExp(`label: '${label}'`));
  assert.doesNotMatch(bottomNavSource, /more-menu-sheet|aria-modal="true"|moreNavigationItems/);
  assert.match(bottomNavSource, /navigationSection\(currentPath\)/);
});

test('every public page belongs to exactly one bottom-nav section', () => {
  const { navigationSection } = loadTs('src/app/navigation.ts');
  const cases = { '/': '/', '/matches': '/matches', '/teams': '/matches', '/competitions': '/matches', '/info': '/info', '/weather': '/info', '/courses': '/info', '/courses/faldo': '/info', '/history': '/history', '/history/2026': '/history', '/tours': '/history', '/tours/current': '/history', '/stats': '/history', '/betting': '/betting' };
  for (const [path, section] of Object.entries(cases)) assert.equal(navigationSection(path), section, path);
});

test('the old Players route is removed and canonicalised to Teams & Players', () => {
  assert.doesNotMatch(routesSource, /path: '\/players'|from '\.\.\/pages\/Players'/);
  assert.match(readFileSync('src/app/AppShell.tsx', 'utf8'), /window\.location\.pathname === '\/players'[\s\S]*'\/teams'/);
});

test('home keeps the intelligent target inside the score card before on-course content', () => {
  assert.match(dashboardSource, /home-up-next/);
  assert.match(dashboardSource, /<CourseRail/);
  assert.match(dashboardSource, /href="\/tours\/current"/);
  assert.match(dashboardSource, /offSeason/);
  assert.match(dashboardSource, /<LastTourCard/);
  assert.match(dashboardSource, /Teams, players, course guides and itinerary/);
  assert.match(dashboardSource, /tourLive/);
  assert.match(dashboardSource, /tourComplete/);
  assert.match(dashboardSource, /projectedTourPoints/);
  assert.doesNotMatch(dashboardSource, /overview-highlight-grid|victory-card/);

  const score = dashboardSource.indexOf('score-feature card');
  const target = dashboardSource.indexOf('score-target');
  const scoreboard = dashboardSource.indexOf('<Scoreboard');
  const onCourse = dashboardSource.indexOf('home-up-next');
  const courses = dashboardSource.indexOf('<CourseRail');
  const results = dashboardSource.indexOf('{latestResultCard}');
  const thisTour = dashboardSource.indexOf('home-this-tour-card');
  assert.ok(score < target && target < scoreboard && scoreboard < onCourse && onCourse < courses && courses < results && results < thisTour);
});

test('Golf is round-led and separates tee sheet, results and prizes', () => {
  assert.match(golfSource, /round-card-strip/);
  assert.doesNotMatch(golfSource, /golf-round-selector|<select value=\{selectedRound/);
  for (const section of ['tee-sheet', 'results', 'prizes']) assert.match(golfSource, new RegExp(`value: '${section}'`));
  assert.match(golfSource, /selected-round-facts/);
});

test('Teams & Players opens a focused player profile and links to detailed stats', () => {
  assert.match(teamsSource, /title="Teams & players"/);
  assert.match(teamsSource, /PlayerProfileDrawer/);
  assert.match(teamsSource, /role="dialog"/);
  assert.match(teamsSource, /href="\/stats"/);
});

test('new interactive surfaces meet mobile touch-target and fixed-nav spacing requirements', () => {
  assert.match(usabilityCss, /min-height: 44px/);
  assert.match(experienceCss, /\.bottom-nav\s*\{[\s\S]*grid-template-columns: repeat\(5/);
  assert.match(usabilityCss, /\.app-shell[\s\S]*padding-bottom: 104px/);
  assert.match(experienceCss, /@media \(max-width: 460px\)/);
});
