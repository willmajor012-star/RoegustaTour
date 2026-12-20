import type { CSSProperties } from 'react';
import { fetchPublicAdvancedStats } from '../lib/publicApi';
import { formatPoints } from '../lib/formatting';
import { formatTourDisplayName } from '../lib/display';
import { normalizeTeamColour } from '../lib/teamColours';
import { usePublicData } from '../lib/usePublicData';

// Off-season home card: who won the most recent finished tour, with a
// one-tap route into its full results.
export function LastTourCard() {
  const { data } = usePublicData(fetchPublicAdvancedStats);
  if (!data) return null;
  const finished = data.tours
    .filter((tour) => tour.id !== data.currentTour?.id && (tour.status === 'complete' || tour.status === 'archived'))
    .sort((a, b) => b.year - a.year);
  const tour = finished[0];
  if (!tour) return null;
  const teams = data.tourTeams.filter((team) => team.tourId === tour.id).sort((a, b) => a.sortOrder - b.sortOrder);
  const results = data.tourTeamResults.filter((result) => result.tourId === tour.id);
  const winnerResult = results.find((result) => result.resultStatus === 'winner');
  const winner = teams.find((team) => team.id === winnerResult?.teamId);
  const winnerIndex = winner ? teams.indexOf(winner) : 0;
  const score = teams.map((team) => formatPoints(results.find((result) => result.teamId === team.id)?.finalPoints ?? 0)).join('–');
  const captain = winner?.captainPlayerId ? data.players.find((player) => player.id === winner.captainPlayerId)?.displayName : undefined;
  const titles = finished.length;
  return <a className="card tappable-card last-tour-card" href={`/history/${tour.year}`} style={{ '--team-colour': normalizeTeamColour(winner?.colour, winnerIndex) } as CSSProperties}>
    <div className="section-heading"><div><p className="eyebrow">Defending champions · {formatTourDisplayName(tour)}</p><h2>{winner ? winner.name : 'Result TBC'}</h2></div><span className="card-chevron" aria-hidden="true">›</span></div>
    <p>{score ? `Won ${score}` : ''}{captain ? ` · Captain ${captain}` : ''}{tour.location ? ` · ${tour.location}` : ''}</p>
    <small>Full results, prizes and Bet Punto · {titles} tour{titles === 1 ? '' : 's'} in the history books</small>
  </a>;
}
