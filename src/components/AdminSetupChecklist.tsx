import { useState } from 'react';
import type { AdminDataResponse } from '../lib/adminApi';
import type { AdminTab } from '../lib/adminNavigation';
import type { Tour } from '../lib/types';
import { normalizeTeeTime } from '../lib/display';

export type SetupStep = { tab: AdminTab; title: string; detail: string; done: boolean };

const forTour = <T extends { tourId?: string }>(rows: T[], tourId: string) => rows.filter((row) => !row.tourId || row.tourId === tourId);

// Everything a captain needs to get a tour ready, in the order it is done.
// Each step reads live admin data, so ticks appear as work is saved.
export function setupSteps(data: AdminDataResponse, tour: Tour): SetupStep[] {
  const attending = forTour(data.tourPlayers, tour.id).filter((player) => player.attending);
  const teams = forTour(data.tourTeams, tour.id);
  const members = forTour(data.tourTeamMembers, tour.id);
  const rounds = forTour(data.rounds, tour.id);
  const matches = forTour(data.matches, tour.id).filter((match) => match.status !== 'void');
  const markets = forTour(data.betMarkets, tour.id).filter((market) => market.status !== 'void');
  const roundsWithPool = rounds.filter((round) => markets.some((market) => market.roundId === round.id));
  const courses = forTour(data.tourCourses, tour.id);
  const itinerary = forTour(data.itineraryItems, tour.id);
  const captains = teams.filter((team) => team.captainPlayerId).length;
  const unassigned = attending.filter((player) => !members.some((member) => member.playerId === player.playerId)).length;
  const participants = data.matchParticipants.filter((participant) => matches.some((match) => match.id === participant.matchId));
  // A match only counts as paired once players are on both sides.
  const pairedMatches = matches.filter((match) => ['A', 'B'].every((side) => participants.some((participant) => participant.matchId === match.id && participant.side === side)));
  const roundsComplete = rounds.filter((round) => round.courseName && round.roundDate && normalizeTeeTime(round.teeTime));
  const published = teams.length > 0 && teams.every((team) => team.published) && rounds.length > 0 && rounds.every((round) => round.published) && matches.every((match) => match.published);
  const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
  return [
    { tab: 'Tour setup', title: 'Tour details', detail: [tour.location ?? 'Venue to add', tour.startDate && tour.endDate ? `${tour.startDate} to ${tour.endDate}` : 'dates to add'].join(' · '), done: Boolean(tour.location && tour.startDate && tour.endDate) },
    { tab: 'Squads & teams', title: 'Who’s coming & teams', detail: `${plural(attending.length, 'player')} attending · ${plural(teams.length, 'team')}, ${plural(captains, 'captain')}${unassigned ? ` · ${unassigned} not in a team yet` : ''}`, done: attending.length > 0 && teams.length >= 2 && captains >= 2 && unassigned === 0 },
    { tab: 'Courses', title: 'Courses', detail: courses.length ? `${plural(courses.length, 'course')} added` : 'Add the courses you are playing', done: courses.length > 0 },
    { tab: 'Rounds & tee times', title: 'Rounds', detail: rounds.length ? `${plural(rounds.length, 'round')}: ${rounds.map((round) => round.name ?? `Round ${round.roundNumber}`).join(', ')}${roundsComplete.length < rounds.length ? ` · ${rounds.length - roundsComplete.length} still need a course, date or first tee` : ''}` : 'Add each round, its course, date, format and first tee', done: rounds.length > 0 && roundsComplete.length === rounds.length },
    { tab: 'Matches & pairings', title: 'Pairings & tee times', detail: matches.length ? `${plural(pairedMatches.length, 'match')} paired${pairedMatches.length < matches.length ? ` · ${matches.length - pairedMatches.length} still need players` : ''}` : 'Pair players for each round', done: rounds.length > 0 && pairedMatches.length === matches.length && rounds.every((round) => pairedMatches.some((match) => match.roundId === round.id)) },
    { tab: 'Bet Punto', title: 'Bet Punto: one pool per round', detail: rounds.length ? `${roundsWithPool.length} of ${plural(rounds.length, 'round')} have a pool · each pool appears once its round has a first tee time` : 'Each round gets its own pool automatically once it has a first tee time', done: rounds.length > 0 && roundsWithPool.length === rounds.length },
    { tab: 'Tour itinerary', title: 'Itinerary', detail: itinerary.length ? `${plural(itinerary.length, 'item')} (flights, dinners, transfers)` : 'Flights, accommodation, dinners and transfers', done: itinerary.length > 0 },
    { tab: 'Setup checklist', title: 'Publish to the app', detail: published ? 'Teams, rounds and pairings are visible to everyone' : 'Teams, rounds and pairings stay hidden until you publish', done: published },
  ];
}

export function AdminSetupChecklist({ data, tour, onOpen, onPublish }: { data: AdminDataResponse; tour: Tour; onOpen: (tab: AdminTab) => void; onPublish: () => Promise<void> }) {
  const [publishing, setPublishing] = useState(false);
  const [message, setMessage] = useState('');
  const steps = setupSteps(data, tour);
  const doneCount = steps.filter((step) => step.done).length;
  const next = steps.find((step) => !step.done);
  const publish = async () => {
    if (publishing) return;
    setPublishing(true); setMessage('');
    try { await onPublish(); setMessage('Published. Teams, rounds and pairings are now visible in the app.'); }
    catch (error) { setMessage(error instanceof Error ? error.message : 'Publishing failed. Please try again.'); }
    finally { setPublishing(false); }
  };
  return <section className="card admin-panel admin-setup-checklist">
    <div className="section-heading"><div><p className="eyebrow">{tour.name}</p><h3>Tour setup checklist</h3></div><strong>{doneCount}/{steps.length}</strong></div>
    <p>{next ? <>Next: <strong>{next.title}</strong>.</> : 'Everything is ready for the tour.'} Steps can be done in any order and are ticked from what is saved.</p>
    <ol className="admin-setup-steps">{steps.map((step, index) => {
      const isPublish = index === steps.length - 1;
      return <li key={step.title} className={step.done ? 'is-done' : step === next ? 'is-next' : ''}>
        <span className="admin-setup-mark" aria-hidden="true">{step.done ? '✓' : index + 1}</span>
        <div><strong>{step.title}</strong><small>{step.detail}</small></div>
        {isPublish
          ? <button type="button" disabled={publishing} onClick={() => void publish()}>{publishing ? 'Publishing…' : step.done ? 'Publish again' : 'Publish'}</button>
          : <button type="button" onClick={() => onOpen(step.tab)}>{step.done ? 'Edit' : 'Start'}</button>}
      </li>;
    })}</ol>
    {message ? <p role="status">{message}</p> : null}
  </section>;
}
