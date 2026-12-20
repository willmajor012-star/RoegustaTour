import { useCallback, useMemo } from 'react';
import { BetLeaderboard } from './BetLeaderboard';
import { TourPayouts } from './TourPayouts';
import { fetchPublicBetMarketsForTour } from '../lib/publicApi';
import { buildBetPuntoBettorSummaries } from '../lib/betting';
import { usePublicData } from '../lib/usePublicData';

// Final prizes and Bet Punto standings for a finished tour.
export function TourMoney({ tourId }: { tourId: string }) {
  const loader = useCallback(() => fetchPublicBetMarketsForTour(tourId), [tourId]);
  const { data, loading, error } = usePublicData(loader);
  const summaries = useMemo(() => {
    if (!data) return [];
    const attending = new Set(data.tourPlayers.filter((tourPlayer) => tourPlayer.attending).map((tourPlayer) => tourPlayer.playerId));
    const names = data.players.filter((player) => attending.has(player.id)).map((player) => player.displayName);
    return buildBetPuntoBettorSummaries(data.betMarkets, data.betOptions, data.bets, names, data.rounds);
  }, [data]);
  if (loading && !data) return <p className="card">Loading prizes and Bet Punto…</p>;
  if (error || !data) return <p className="card form-error">Prizes and Bet Punto could not be loaded. Please refresh.</p>;
  const hasBets = data.bets.length > 0;
  return <div className="page-stack tour-money">
    <TourPayouts data={data} open />
    {hasBets ? <BetLeaderboard summaries={summaries} eyebrow="Final tally" note="Final position: stakes against settled payouts." /> : <p className="card">No Bet Punto bets were recorded for this tour.</p>}
  </div>;
}
