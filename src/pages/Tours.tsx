import { useMemo, useState, type CSSProperties } from 'react';
import { MatchCard } from '../components/MatchCard';
import { Scoreboard } from '../components/Scoreboard';
import { PublicCompetitionPanel } from '../components/PublicCompetition';
import { TourLink } from '../components/TourLink';
import { LeaderboardTable } from '../components/LeaderboardTable';
import { PageHeader } from '../components/PageHeader';
import { HistoryTabs } from '../components/HistoryTabs';
import { TourMoney } from '../components/TourMoney';
import { TeamRosterCards } from '../components/PlayerProfileCards';
import { calculatePlayerAdvancedSummaries, type AdvancedStatsData } from '../lib/advancedStats';
import { formatDate, formatMatchFormat, formatPercent, formatPoints, formatShortDate } from '../lib/formatting';
import { formatRoundDisplayName, formatTourDisplayName, isPublicVisibleMatch, normalizeTeeTime } from '../lib/display';
import { fetchPublicAdvancedStats, type PublicAdvancedStatsResponse } from '../lib/publicApi';
import type { LeaderboardRow, Match, Player, Round, Tour, TourTeam } from '../lib/types';
import { usePublicData } from '../lib/usePublicData';
import { normalizeTeamColour } from '../lib/teamColours';
import { tourDisplayPlayer } from '../lib/playerDisplay';
import { tourLifecycle } from '../lib/tourState';

const emptyToursData: Omit<PublicAdvancedStatsResponse, 'source'> = { players: [], tours: [], tourTeams: [], tourPlayers: [], tourTeamMembers: [], tourTeamResults: [], rounds: [], matches: [], matchParticipants: [] };
type TourSection = 'overview' | 'results' | 'teams' | 'leaderboard' | 'money';

type TourScoreRow = { team: TourTeam; points: number; provisionalPoints?: number; resultStatus?: 'winner' | 'runner_up' | 'draw' | 'tbd' };



function currentTour(data: Omit<PublicAdvancedStatsResponse, 'source'>) {
  return data.currentTour ?? data.tours.find((tour) => tour.status === 'active') ?? [...data.tours].sort((a, b) => b.year - a.year)[0];
}

function statusLabel(tour: Tour) {
  const { live, complete } = tourLifecycle(tour);
  return complete ? 'Final' : live ? 'Live' : 'Upcoming';
}

function isCompletedTour(tour: Tour) {
  return tourLifecycle(tour).complete;
}

function tourLeaderboard(data: AdvancedStatsData, tourId: string): LeaderboardRow[] {
  return calculatePlayerAdvancedSummaries(data, tourId).map((summary) => ({
    playerId: summary.player.id,
    playerName: summary.player.displayName,
    matches: summary.currentTourRecord.matches,
    wins: summary.currentTourRecord.wins,
    draws: summary.currentTourRecord.draws,
    losses: summary.currentTourRecord.losses,
    points: summary.currentTourRecord.pointsWon,
    winPercent: summary.currentTourRecord.winPercent,
  })).filter((row) => row.matches > 0).sort((a, b) => b.points - a.points || b.winPercent - a.winPercent || a.playerName.localeCompare(b.playerName, undefined, { sensitivity: 'base' }));
}

function scoreForTour(data: Omit<PublicAdvancedStatsResponse, 'source'>, tour: Tour): TourScoreRow[] {
  const teams = data.tourTeams.filter((team) => team.tourId === tour.id).sort((a, b) => a.sortOrder - b.sortOrder);
  const resultRows = data.tourTeamResults.filter((result) => result.tourId === tour.id);
  const matchScores = new Map(teams.map((team) => [team.id, 0]));
  data.matches.filter((match) => match.tourId === tour.id && match.status === 'complete').forEach((match) => {
    matchScores.set(match.sideATeamId, (matchScores.get(match.sideATeamId) ?? 0) + (match.pointsSideA ?? 0));
    matchScores.set(match.sideBTeamId, (matchScores.get(match.sideBTeamId) ?? 0) + (match.pointsSideB ?? 0));
  });
  return teams.map((team) => {
    const result = resultRows.find((row) => row.teamId === team.id);
    const current = data.currentTour?.id === tour.id ? data.currentTourScores?.find((row) => row.teamId === team.id) : undefined;
    return { team, points: current?.points ?? result?.finalPoints ?? matchScores.get(team.id) ?? 0, provisionalPoints: current?.provisionalPoints, resultStatus: result?.resultStatus };
  });
}

function winnerForTour(tour: Tour, scores: TourScoreRow[]) {
  const explicitWinner = scores.find((row) => row.resultStatus === 'winner');
  if (explicitWinner) return explicitWinner;
  if (!isCompletedTour(tour)) return undefined;
  const sorted = [...scores].sort((a, b) => b.points - a.points);
  if (sorted.length < 2 || sorted[0].points <= 0 || sorted[0].points === sorted[1].points) return undefined;
  return sorted[0];
}

function scoreLine(scores: TourScoreRow[]) {
  return scores.length > 0 ? scores.map((row) => `${row.team.name} ${formatPoints(row.points + (row.provisionalPoints ?? 0))}${row.provisionalPoints ? ' provisional' : ''}`).join(' · ') : 'Score TBC';
}

function cardOutcome(tour: Tour, scores: TourScoreRow[]) {
  const winner = winnerForTour(tour, scores);
  if (isCompletedTour(tour)) return winner ? `${winner.team.name} won` : 'Winner TBC';
  const leader = [...scores].sort((a, b) => b.points - a.points)[0];
  return leader && leader.points > 0 ? `${leader.team.name} leading` : 'Score TBC';
}

function roundTeamScore(roundMatches: Match[]) {
  const complete = roundMatches.filter((match) => match.status === 'complete');
  if (complete.length === 0) return undefined;
  return `${formatPoints(complete.reduce((sum, match) => sum + (match.pointsSideA ?? 0), 0))}–${formatPoints(complete.reduce((sum, match) => sum + (match.pointsSideB ?? 0), 0))}`;
}

function LeaderboardCards({ rows }: { rows: LeaderboardRow[] }) {
  return <div className="leaderboard-cards tour-leaderboard-cards">{rows.map((row, index) => <article className="leaderboard-card card" key={row.playerId}><span className="rank">#{index + 1}</span><span className="leaderboard-name">{row.playerName}</span><strong>{formatPoints(row.points)} pts</strong><span>{row.wins}-{row.draws}-{row.losses} · {formatPercent(row.winPercent)}</span></article>)}</div>;
}

export function Tours({ openCurrent = false, initialSection, tourYear }: { openCurrent?: boolean; initialSection?: TourSection; tourYear?: number }) {
  const { data, loading, error } = usePublicData(fetchPublicAdvancedStats);
  const activeData = data ?? emptyToursData;
  const dataForStats: AdvancedStatsData = useMemo(() => ({
    players: activeData.players,
    tours: activeData.tours,
    tourTeams: activeData.tourTeams,
    tourPlayers: activeData.tourPlayers ?? [],
    tourTeamMembers: activeData.tourTeamMembers,
    tourTeamResults: activeData.tourTeamResults,
    rounds: activeData.rounds,
    matches: activeData.matches,
    matchParticipants: activeData.matchParticipants,
    playerMatchResults: activeData.playerMatchResults ?? [],
  }), [activeData]);
  const activeTour = currentTour(activeData);
  const sortedTours = [...activeData.tours].sort((a, b) => {
    if (a.id === activeTour?.id) return -1;
    if (b.id === activeTour?.id) return 1;
    return b.year - a.year || formatTourDisplayName(b).localeCompare(formatTourDisplayName(a));
  });
  // A finished current tour belongs in history straight away, before next season is promoted.
  const previousTours = sortedTours.filter((tour) => tour.id !== activeTour?.id || isCompletedTour(tour));
  const sectionFromUrl = new URLSearchParams(window.location.search).get('section') as TourSection | null;
  const selectedTour = tourYear !== undefined ? sortedTours.find((tour) => tour.year === tourYear) : openCurrent ? activeTour : undefined;

  if (selectedTour) return <TourDetail key={selectedTour.id} initialSection={initialSection ?? sectionFromUrl ?? 'overview'} tour={selectedTour} data={activeData} dataForStats={dataForStats} />;
  // Finished tours live in the roll of honour; only unusual, unfinished
  // archive entries still need a card of their own.
  const unfinishedTours = previousTours.filter((tour) => !isCompletedTour(tour));
  if (tourYear !== undefined && !loading) return <div className="page-stack tours-page"><a className="back-to-tours" href="/history">‹ All tours</a><p className="card">{error ? 'Tours could not be loaded. Please refresh.' : `No tour found for ${tourYear}.`}</p></div>;

  return <div className="page-stack tours-page tour-archive-landing">
    <PageHeader title="History" eyebrow="Every Roegusta Tour" />
    <HistoryTabs current="tours" />
    {loading && <p className="card">Loading tours…</p>}
    {error && <p className="card form-error">Tours could not be loaded. Please refresh.</p>}
    {!loading && !error && sortedTours.length === 0 && <p className="card">Tours will appear once published.</p>}

    {previousTours.length > 0 && <RollOfHonour tours={previousTours} data={activeData} />}
    {activeTour && !isCompletedTour(activeTour) && <CurrentTourHub tour={activeTour} data={activeData} />}
    {unfinishedTours.length > 0 && <section className="tour-archive-section previous-tour-section"><div className="stats-section-title"><div><p className="eyebrow">Awaiting a final result</p><h3>Other tours</h3></div><span>{unfinishedTours.length}</span></div><div className="tour-card-list">{unfinishedTours.map((tour) => <TourCard key={tour.id} tour={tour} data={activeData} />)}</div></section>}
  </div>;
}

function captainsLine(data: Omit<PublicAdvancedStatsResponse, 'source'>, tour: Tour) {
  const names = data.tourTeams.filter((team) => team.tourId === tour.id && team.captainPlayerId).sort((a, b) => a.sortOrder - b.sortOrder)
    .map((team) => data.players.find((player) => player.id === team.captainPlayerId)?.displayName).filter(Boolean);
  return names.length ? names.join(' v ') : undefined;
}

function RollOfHonour({ tours, data }: { tours: Tour[]; data: Omit<PublicAdvancedStatsResponse, 'source'> }) {
  const completed = tours.filter(isCompletedTour);
  if (completed.length === 0) return null;
  return <section className="card roll-of-honour">
    <div className="section-heading"><div><p className="eyebrow">Roll of honour · tap a year for full results</p><h2>Past winners</h2></div></div>
    <ol className="roll-of-honour-list">{completed.map((tour) => {
      const scores = scoreForTour(data, tour);
      const winner = winnerForTour(tour, scores);
      const captains = captainsLine(data, tour);
      return <li key={tour.id}><a href={`/history/${tour.year}`}>
        <b className="roll-year">{tour.year}</b>
        <span><strong>{winner ? winner.team.name : 'Shared / TBC'}</strong><small>{tour.location ?? 'Location TBC'}{captains ? ` · Captains ${captains}` : ''}</small></span>
        <em>{scores.map((row) => formatPoints(row.points)).join('–')}</em>
        <i aria-hidden="true">›</i>
      </a></li>;
    })}</ol>
  </section>;
}

function CurrentTourHub({ tour, data }: { tour: Tour; data: Omit<PublicAdvancedStatsResponse, 'source'> }) {
  const scores = scoreForTour(data, tour);
  return <section className="current-tour-hub">
    <a className="current-tour-feature" href="/tours/current">
      <span className="tour-status-badge">{statusLabel(tour)}</span>
      <span className="current-tour-copy">
        <strong>{formatTourDisplayName(tour)}</strong>
        <span>{tour.location ?? 'Location TBC'} · {formatDate(tour.startDate)} — {formatDate(tour.endDate)}</span>
        <b>{scoreLine(scores)}</b>
      </span>
      <i aria-hidden="true">›</i>
    </a>
    <div className="tour-hub-links">
      <a href="/teams"><span>Squads</span><strong>Teams & players</strong><small>Captains, handicaps and profiles</small><b aria-hidden="true">›</b></a>
      <a href="/courses"><span>Prepare</span><strong>Course guides</strong><small>Holes, tips and local knowledge</small><b aria-hidden="true">›</b></a>
      <a href="/info"><span>Plan</span><strong>Tour itinerary</strong><small>Flights, stay, dinners, golf and shirts</small><b aria-hidden="true">›</b></a>
    </div>
  </section>;
}

function TourCard({ tour, data }: { tour: Tour; data: Omit<PublicAdvancedStatsResponse, 'source'> }) {
  const scores = scoreForTour(data, tour);
  return <a className="tour-archive-card tour-year-card" href={`/history/${tour.year}`}>
    <span className="tour-status-badge">{statusLabel(tour)}</span>
    <strong>{formatTourDisplayName(tour)}</strong>
    <span>{tour.location ?? 'Location TBC'}</span>
    <span>{formatDate(tour.startDate)} — {formatDate(tour.endDate)}</span>
    <small>{cardOutcome(tour, scores)} · {scoreLine(scores)}</small>
  </a>;
}

function TourDetail({ tour, data, dataForStats, initialSection = 'overview' }: { tour: Tour; data: Omit<PublicAdvancedStatsResponse, 'source'>; dataForStats: AdvancedStatsData; initialSection?: TourSection }) {
  const isCurrent = tour.id === data.currentTour?.id;
  // Competition (Stableford) results live outside matchplay for rules-based tours.
  const hasCompetitions = Boolean(tour.rulesVersion);
  const hasMoney = Boolean(tour.prizeFund?.rounds?.length) || hasCompetitions;
  const sections: Array<[TourSection, string]> = [['overview', 'Overview'], ['results', 'Results'], ['teams', 'Teams'], ['leaderboard', 'Players'], ...(hasMoney ? [['money', 'Prizes'] as [TourSection, string]] : [])];
  const [section, setSectionState] = useState<TourSection>(sections.some(([value]) => value === initialSection) ? initialSection : 'overview');
  const setSection = (value: TourSection) => {
    setSectionState(value);
    const url = new URL(window.location.href);
    if (value === 'overview') url.searchParams.delete('section'); else url.searchParams.set('section', value);
    window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}`);
  };
  const competitionTourId = isCurrent ? undefined : tour.id;
  const teams = data.tourTeams.filter((team) => team.tourId === tour.id).sort((a, b) => a.sortOrder - b.sortOrder);
  const rounds = data.rounds.filter((round) => round.tourId === tour.id).sort((a, b) => a.roundNumber - b.roundNumber);
  const matches = data.matches.filter((match) => match.tourId === tour.id && isPublicVisibleMatch(match));
  const leaderboard = tourLeaderboard(dataForStats, tour.id);
  const scores = scoreForTour(data, tour);
  const winner = winnerForTour(tour, scores);

  return <div className="page-stack tours-page selected-tour-page">
    <section className="selected-tour-hero card">
      <div><span className="tour-status-badge">{statusLabel(tour)}</span><h2>{formatTourDisplayName(tour)}</h2><p>{tour.location ?? 'Location TBC'} · {formatDate(tour.startDate)} — {formatDate(tour.endDate)}</p>{winner && <strong>{winner.team.name} won</strong>}</div>
      <Scoreboard scores={scores.map((row) => ({ teamId: row.team.id, teamName: row.team.name, colour: row.team.colour, points: row.points, provisionalPoints: row.provisionalPoints, pointsByRound: {} }))} />
    </section>
    <div className="segmented tour-detail-switch" role="tablist" aria-label="Tour detail sections">{sections.map(([value, label]) => <button key={value} className={section === value ? 'active' : ''} onClick={() => setSection(value as TourSection)}>{label}</button>)}</div>
    {section === 'overview' && <TourOverview tour={tour} data={data} scores={scores} rounds={rounds} matches={matches} winner={winner} />}
    {section === 'results' && <>{hasCompetitions ? <PublicCompetitionPanel tourId={competitionTourId} /> : null}<TourResults rounds={rounds} matches={matches} data={data} teams={teams} /></>}
    {section === 'teams' && <TourTeams teams={teams} data={data} />}
    {section === 'leaderboard' && <>{hasCompetitions ? <><PublicCompetitionPanel tourId={competitionTourId} />{isCurrent ? <TourLink href="/competitions" title="All tee sheets" /> : null}{leaderboard.length ? <h3>Matchplay leaderboard</h3> : null}</> : null}{(!tour.rulesVersion || leaderboard.length > 0) ? <TourLeaderboard rows={leaderboard} hasMatches={matches.length > 0} /> : null}</>}
    {section === 'money' && (isCurrent ? <TourLink href="/betting" title="Bet Punto" detail="Live pools, prizes and net payouts" /> : <TourMoney tourId={tour.id} />)}
  </div>;
}

function TourOverview({ tour, data, scores, rounds, matches, winner }: { tour: Tour; data: Omit<PublicAdvancedStatsResponse, 'source'>; scores: TourScoreRow[]; rounds: Round[]; matches: Match[]; winner?: TourScoreRow }) {
  const teamIds = new Set(data.tourTeams.filter((team) => team.tourId === tour.id).map((team) => team.id));
  const playerIds = new Set(data.tourTeamMembers.filter((member) => teamIds.has(member.teamId)).map((member) => member.playerId));
  const courses = new Set(rounds.map((round) => round.courseName).filter(Boolean));
  const completeMatches = matches.filter((match) => match.status === 'complete').length;
  return <section className="tour-detail-section card"><h3>Overview</h3><div className="tour-overview-grid"><Stat label="Team score" value={scoreLine(scores)} /><Stat label="Winner" value={winner ? `${winner.team.name} won` : isCompletedTour(tour) ? 'Winner TBC' : 'TBC'} /><Stat label="Players" value={(data.currentTour?.id === tour.id ? data.attendingPlayerCount : undefined) || playerIds.size || 'TBC'} /><Stat label="Rounds" value={rounds.length || 'TBC'} /><Stat label="Courses" value={courses.size || 'TBC'} /><Stat label="Results" value={matches.length > 0 ? `${completeMatches}/${matches.length}` : 'TBC'} /></div></section>;
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return <article><span>{label}</span><strong>{value}</strong></article>;
}

function TourResults({ rounds, matches, data, teams }: { rounds: Round[]; matches: Match[]; data: Omit<PublicAdvancedStatsResponse, 'source'>; teams: TourTeam[] }) {
  if (matches.length === 0) return <section className="tour-detail-section card"><h3>Results</h3><p>Matches will appear once pairings/results are available.</p></section>;
  return <section className="tour-detail-section card"><h3>Results</h3>{rounds.length === 0 ? <p>No results yet.</p> : rounds.map((round, index) => {
    const roundMatches = matches.filter((match) => match.roundId === round.id);
    const score = roundTeamScore(roundMatches);
    const roundFormats = [...new Set(roundMatches.map((match) => formatMatchFormat(match.format)))].join(' / ');
    return <div className="tour-round-block" key={round.id}><div className="tour-round-header"><div><strong>{formatRoundDisplayName(round, index)}</strong><span>{round.courseName ?? 'Course TBC'} · {formatShortDate(round.roundDate)}{roundFormats ? ` · ${roundFormats}` : ''}{normalizeTeeTime(round.teeTime) ? ` · ${normalizeTeeTime(round.teeTime)}` : ''}</span></div>{score && <b>{score}</b>}</div>{roundMatches.length === 0 ? <p>No results yet.</p> : roundMatches.map((match) => <MatchCard key={match.id} match={match} participants={data.matchParticipants.filter((p) => p.matchId === match.id)} players={data.players} teams={teams} />)}</div>;
  })}</section>;
}

function TourTeams({ teams, data }: { teams: TourTeam[]; data: Omit<PublicAdvancedStatsResponse, 'source'> }) {
  const tourPlayerByKey = new Map((data.tourPlayers ?? []).map((tourPlayer) => [`${tourPlayer.tourId}:${tourPlayer.playerId}`, tourPlayer]));
  const playerById = new Map(data.players.map((player) => [player.id, player]));
  return <section className="tour-detail-section"><h3>Teams</h3>{teams.length === 0 ? <p className="card">Teams TBC</p> : <div className="team-card-grid">{teams.map((team, index) => {
    const captain = team.captainPlayerId ? playerById.get(team.captainPlayerId) : undefined;
    const members = data.tourTeamMembers.filter((member) => member.teamId === team.id).map((member) => { const player = playerById.get(member.playerId); return player ? tourDisplayPlayer(player, tourPlayerByKey.get(`${team.tourId}:${member.playerId}`)) : undefined; }).filter(Boolean);
    return <article className="team-display-card card" key={team.id} style={{ '--team-colour': normalizeTeamColour(team.colour, index) } as CSSProperties}><div className="team-card-topline"><span className="team-dot" /><p className="eyebrow">Team</p></div><h3>{team.name}</h3>{captain && <div className="captain-strip"><span>Captain</span><strong>{captain.displayName}</strong></div>}<div className="team-member-list">{members.length === 0 ? <p>Players TBC</p> : <TeamRosterCards entries={members.filter((player): player is Player => Boolean(player)).map((player) => ({ player, team, isCaptain: team.captainPlayerId === player.id }))} />}</div></article>;
  })}</div>}</section>;
}

function TourLeaderboard({ rows, hasMatches }: { rows: LeaderboardRow[]; hasMatches: boolean }) {
  if (!hasMatches || rows.length === 0) return <section className="tour-detail-section"><h3>Leaderboard</h3><p className="card">Leaderboard will appear once results are available.</p></section>;
  return <section className="tour-detail-section"><h3>Leaderboard</h3><LeaderboardCards rows={rows} /><LeaderboardTable rows={rows} /></section>;
}
