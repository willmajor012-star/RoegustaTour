export type AdminTab =
  | 'Competitions & scoring'
  | 'Rooms'
  | 'Pool compliance'
  | 'Overview'
  | 'Tour setup'
  | 'Player library'
  | 'Squads & teams'
  | 'Courses'
  | 'Rounds & tee times'
  | 'Matches & pairings'
  | 'Result entry'
  | 'Tour itinerary'
  | 'Admin guide'
  | 'Settings'
  | 'Bet Punto'
  | 'Handbook'
  | 'Setup checklist';

// Three areas instead of six: get the next tour ready (Setup), run it on the
// day (On tour), and everything rarely needed (More). Setup steps are opened
// from the checklist, so they don't need a tab row of their own.
export type AdminWorkspaceId = 'setup' | 'live' | 'more';

export type AdminWorkspace = {
  id: AdminWorkspaceId;
  label: string;
  description: string;
  tabs: Array<{ id: AdminTab; label: string; legacy?: boolean; hidden?: boolean }>;
};

export const adminWorkspaces: AdminWorkspace[] = [
  {
    id: 'setup',
    label: 'Setup',
    description: 'Get the next tour ready, step by step',
    tabs: [
      { id: 'Setup checklist', label: 'Checklist' },
      { id: 'Tour setup', label: 'Tour details', hidden: true },
      { id: 'Squads & teams', label: 'Who’s coming & teams', hidden: true },
      { id: 'Courses', label: 'Courses', hidden: true },
      { id: 'Rounds & tee times', label: 'Rounds', hidden: true },
      { id: 'Matches & pairings', label: 'Pairings & tee times', hidden: true },
      { id: 'Bet Punto', label: 'Bet Punto pools', hidden: true },
      { id: 'Tour itinerary', label: 'Itinerary', hidden: true },
    ],
  },
  { id: 'live', label: 'On tour', description: 'Results, winners and payouts', tabs: [] },
  {
    id: 'more',
    label: 'More',
    description: 'Corrections, rooms, access and help',
    tabs: [
      { id: 'Result entry', label: 'Result corrections' },
      { id: 'Competitions & scoring', label: 'Competitions & scoring' },
      { id: 'Rooms', label: 'Rooms' },
      { id: 'Pool compliance', label: 'Pool compliance' },
      { id: 'Player library', label: 'Player library' },
      { id: 'Overview', label: 'Tour summary' },
      { id: 'Settings', label: 'Access & resets' },
      { id: 'Admin guide', label: 'Admin guide' },
      { id: 'Handbook', label: 'Legacy archive', legacy: true },
    ],
  },
];

export function visibleWorkspaceTabs(workspace: AdminWorkspace, showLegacy: boolean) {
  return workspace.tabs.filter((tab) => !tab.hidden && (showLegacy || !tab.legacy));
}

export function workspaceForTab(tab: AdminTab): AdminWorkspaceId {
  return adminWorkspaces.find((workspace) => workspace.tabs.some((candidate) => candidate.id === tab))?.id ?? 'more';
}

export function adminTabLabel(tab: AdminTab) {
  return adminWorkspaces.flatMap((workspace) => workspace.tabs).find((candidate) => candidate.id === tab)?.label ?? tab;
}

export function defaultAdminTab(workspaceId: AdminWorkspaceId, showLegacy = false): AdminTab | null {
  const workspace = adminWorkspaces.find((candidate) => candidate.id === workspaceId);
  return workspace ? visibleWorkspaceTabs(workspace, showLegacy)[0]?.id ?? null : null;
}
