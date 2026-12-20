import { TourPayouts } from '../components/TourPayouts';
import { poolCommitment } from '../lib/tourOperations';
import { useEffect, useMemo, useState } from 'react';
import { BetMarketCard } from '../components/BetMarketCard';
import { PageHeader } from '../components/PageHeader';
import { BetLeaderboard } from '../components/BetLeaderboard';
import { fetchPublicBetMarkets, savePublicBet, type PublicBetMarketsResponse } from '../lib/publicApi';
import { usePublicData } from '../lib/usePublicData';
import { buildBetPuntoBettorSummaries, formatPenceCurrency, formatStakeCurrency, isMarketPubliclyEditable } from '../lib/betting';
import type { Bet } from '../lib/types';

function normalizeBettorInput(value: string) {
  return value.trim().toLowerCase().replace(/\s+/g, ' ');
}

function marketStatusLabel(status?: string) {
  if (status === 'draft') return 'Draft';
  if (status === 'open') return 'Open';
  if (status === 'closed') return 'Closed / awaiting result';
  if (status === 'settled') return 'Settled';
  if (status === 'void') return 'Void';
  return 'Unavailable';
}

const poolOrder = ['friday', 'par3', 'saturday', 'sunday', 'monday', 'combined'];

function timeZoneCity(timeZone?: string) {
  return timeZone?.split('/').pop()?.replace(/_/g, ' ') ?? 'local';
}

const emptyBettingData: Omit<PublicBetMarketsResponse, 'source'> = { tour: undefined, rounds: [], players: [], tourPlayers: [], betMarkets: [], betOptions: [], bets: [] };
const betEditTokenStorageKey = 'rt-bet-edit-tokens';

function readBetEditTokens() {
  try {
    return JSON.parse(localStorage.getItem(betEditTokenStorageKey) ?? '{}') as Record<string, string>;
  } catch {
    return {};
  }
}

function saveBetEditToken(betId: string, editToken?: string) {
  if (!editToken) return;
  const tokens = readBetEditTokens();
  tokens[betId] = editToken;
  localStorage.setItem(betEditTokenStorageKey, JSON.stringify(tokens));
}

function betEditToken(betId: string) {
  return readBetEditTokens()[betId];
}


export function Betting() {
  const [bettorName, setBettorName] = useState('');
  const { data, loading, error } = usePublicData(fetchPublicBetMarkets, { refreshMs: 30000 });
  const activeData = data ?? emptyBettingData;
  const [savedBets, setSavedBets] = useState<Bet[]>([]);
  const [submitMessages, setSubmitMessages] = useState<Record<string, string>>({});
  const [editingBetId, setEditingBetId] = useState<string | null>(null);
  const [betChangeError, setBetChangeError] = useState('');
  const [changingBet, setChangingBet] = useState(false);
  const [editDraft, setEditDraft] = useState({ optionId: '', stake: '', comment: '' });
  const bets = [...savedBets, ...activeData.bets.filter((bet) => !savedBets.some((savedBet) => savedBet.id === bet.id))];
  const scopedPools = activeData.betMarkets.filter((m) => m.poolKey);
  const poolSchedule = activeData.poolSchedule ?? scopedPools.map((m) => ({ poolKey: m.poolKey!, title: m.title, minimumStakePence: m.minimumStakePence ?? 0, closesAt: m.closesAt!, status: m.status, open: m.status === 'open', awaitingDraw: false }));
  const tourMinimumPence = poolSchedule.reduce((sum, m) => sum + m.minimumStakePence, 0);
  const activeBets = bets.filter((bet) => bet.status === 'active');
  const attendingPlayerIds = new Set(activeData.tourPlayers.filter((tourPlayer) => tourPlayer.attending).map((tourPlayer) => tourPlayer.playerId));
  const bettorOptions = activeData.players.filter((player) => player.active && attendingPlayerIds.has(player.id));
  const mandatoryBettorNames = bettorOptions.map((player) => player.displayName);
  const selectedBettorPlayer = useMemo(() => {
    const normalizedInput = normalizeBettorInput(bettorName);
    if (!normalizedInput) return undefined;
    return bettorOptions.find((player) => normalizeBettorInput(player.displayName) === normalizedInput || (player.nickname && normalizeBettorInput(player.nickname) === normalizedInput));
  }, [bettorName, bettorOptions]);
  const bettorSummaries = useMemo(() => buildBetPuntoBettorSummaries(activeData.betMarkets, activeData.betOptions, bets, mandatoryBettorNames, activeData.rounds), [activeData.betMarkets, activeData.betOptions, activeData.rounds, bets, mandatoryBettorNames]);
  const tourTimeZone = activeData.tour?.timezone ?? 'Europe/Lisbon';
  const myBets = useMemo(() => {
    const normalizedInput = normalizeBettorInput(bettorName);
    const normalizedDisplayName = normalizeBettorInput(selectedBettorPlayer?.displayName ?? bettorName);
    if (!normalizedInput) return [];
    return activeBets.filter((bet) => {
      if (selectedBettorPlayer && bet.bettorPlayerId) return bet.bettorPlayerId === selectedBettorPlayer.id;
      if (bet.bettorPlayerId) return false;
      const normalizedBetName = normalizeBettorInput(bet.bettorName);
      return normalizedBetName === normalizedDisplayName || normalizedBetName === normalizedInput;
    }).sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  }, [activeBets, bettorName, selectedBettorPlayer]);
  const mainMarkets = activeData.betMarkets.filter((market) => {
    if (market.poolKey) return true;
    const round = activeData.rounds.find((candidate) => candidate.id === market.roundId);
    if (market.marketType === 'team_result') return round?.format === 'scramble';
    if (market.marketType === 'player_performance') return round?.format !== 'scramble';
    return false;
  });
  const openMarkets = mainMarkets.filter((market) => isMarketPubliclyEditable(market));
  const awaitingMarkets = mainMarkets.filter((market) => market.status === 'closed' || market.status === 'open' && !isMarketPubliclyEditable(market));
  const settledMarkets = mainMarkets.filter((market) => market.status === 'settled');

  useEffect(() => setBettorName(localStorage.getItem('rt-bettor-name') ?? ''), []);
  useEffect(() => setSavedBets([]), [data]);

  const saveName = (name: string) => {
    setBettorName(name);
    localStorage.setItem('rt-bettor-name', name);
  };

  const upsertLocalBet = (bet: Bet) => setSavedBets((current) => [bet, ...current.filter((candidate) => candidate.id !== bet.id)]);

  const submit = async (marketId: string, optionId: string, _stakeAmount: number, stakeAmountPence: number, comment: string) => {
    const name = bettorName.trim();
    if (!name) return;
    saveName(name);
    setSubmitMessages((current) => ({ ...current, [marketId]: 'Saving your Bet Punto pick…' }));
    try {
      const response = await savePublicBet({ marketId, optionId, bettorName: name, stakeAmountPence, comment: comment || undefined });
      saveBetEditToken(response.bet.id, response.editToken);
      saveName(response.bet.bettorName);
      upsertLocalBet(response.bet);
      setSubmitMessages((current) => ({ ...current, [marketId]: 'Pick saved to the tour Bet Punto log.' }));
    } catch (saveError) {
      setSubmitMessages((current) => ({ ...current, [marketId]: saveError instanceof Error ? saveError.message : 'Pick could not be saved.' }));
      throw saveError;
    }
  };


  const editBet = async (bet: Bet) => {
    const market = activeData.betMarkets.find((candidate) => candidate.id === bet.marketId);
    if (!market || !isMarketPubliclyEditable(market)) return;
    const stakeAmountPence = Math.round(Number(editDraft.stake) * 100);
    if (!editDraft.optionId || !Number.isInteger(stakeAmountPence) || stakeAmountPence <= 0) return;
    const editToken = betEditToken(bet.id);
    if (!editToken) return;
    const response = await savePublicBet({ action: 'edit', betId: bet.id, bettorName: bettorName.trim(), optionId: editDraft.optionId, stakeAmountPence, comment: editDraft.comment || undefined, editToken });
    upsertLocalBet(response.bet);
    setEditingBetId(null);
  };

  const voidBet = async (bet: Bet) => {
    const market = activeData.betMarkets.find((candidate) => candidate.id === bet.marketId);
    if (!market || !isMarketPubliclyEditable(market)) return;
    const editToken = betEditToken(bet.id);
    if (!editToken) return;
    const response = await savePublicBet({ action: 'void', betId: bet.id, bettorName: bettorName.trim(), optionId: bet.optionId, stakeAmountPence: bet.stakeAmountPence ?? 1, comment: 'Cancelled by bettor', editToken });
    upsertLocalBet(response.bet);
  };

  const beginEditBet = (bet: Bet) => {
    setEditingBetId(bet.id);
    setEditDraft({ optionId: bet.optionId, stake: String(((bet.stakeAmountPence ?? 0) / 100).toFixed(2)), comment: bet.comment ?? '' });
  };

  const changeBet = async (operation: () => Promise<void>) => {
    if (changingBet) return;
    setChangingBet(true);
    setBetChangeError('');
    try {
      await operation();
    } catch (error) {
      setBetChangeError(error instanceof Error ? error.message : 'Your pick could not be changed. Please try again.');
    } finally {
      setChangingBet(false);
    }
  };

  const noMarketsYet = !loading && !error && data && activeData.betMarkets.length === 0;
  const myCommitments = selectedBettorPlayer ? scopedPools.map((m) => ({ market: m, ...poolCommitment(m, selectedBettorPlayer.id, bets) })) : [];
  const myShortfallPence = myCommitments.reduce((sum, c) => sum + c.shortfall, 0);

  return (
    <div className="page-stack betting-page">
      <PageHeader className="bet-punto-header" eyebrow="Friendly tour betting" title="Bet Punto" />
      {loading && <p className="card">Loading Bet Punto markets…</p>}
      {error && <p className="card form-error">{error}</p>}
      {noMarketsYet ? <section className="card bet-off-season">
        <p className="eyebrow">{activeData.tour ? `${activeData.tour.year} · ${activeData.tour.location ?? ''}` : 'Next tour'}</p>
        <h2>Bet Punto opens nearer the tour</h2>
        <p>Pools appear here once the organisers publish the draw and open betting.</p>
        <a className="app-action app-action-secondary" href="/history">See past winners and payouts</a>
      </section> : null}
      {!noMarketsYet && <section className="card bettor-identity-card">
        <div><p className="eyebrow">Your Bet Punto</p><h3>{selectedBettorPlayer ? selectedBettorPlayer.displayName : 'Who are you?'}</h3><p>{selectedBettorPlayer ? (myCommitments.length ? (myShortfallPence > 0 ? `${formatPenceCurrency(myShortfallPence)} still to place to meet the minimums.` : 'All minimum bets placed.') : 'Remembered on this device.') : 'Choose your name once. It is remembered on this device.'}</p></div>
        <label className="name-picker">
          Your name
          <select value={selectedBettorPlayer?.displayName ?? ''} onChange={(event) => saveName(event.target.value)}>
            <option value="">Choose your name</option>
            {bettorOptions.map((player) => <option key={player.id} value={player.displayName}>{player.displayName}{player.nickname ? ` · ${player.nickname}` : ''}</option>)}
          </select>
        </label>
        {myCommitments.length ? <ul className="bet-commitment-list">{myCommitments.map(({ market, staked, complete, shortfall }) => <li key={market.id} className={complete ? 'is-complete' : ''}><span>{market.title}</span><b>{complete ? '✓ ' + formatPenceCurrency(staked) : formatPenceCurrency(shortfall) + ' to go'}</b></li>)}</ul> : null}
      </section>}
      {!loading && !error && !noMarketsYet && <>
        <section className="market-section active-market-section">
          <div className="section-heading"><div><p className="eyebrow">Open now</p><h2>Place a bet</h2></div><strong>{openMarkets.length} market{openMarkets.length === 1 ? '' : 's'}</strong></div>
          {openMarkets.length === 0 ? <p className="card">Nothing is open right now. Selections appear here when each pool opens.</p> : openMarkets.map((market) => {
            const round = activeData.rounds.find((candidate) => candidate.id === market.roundId);
            return <BetMarketCard key={market.id} market={market} round={round} timeZone={activeData.tour?.timezone} options={activeData.betOptions.filter((option) => option.marketId === market.id)} bets={bets} bettorName={selectedBettorPlayer?.displayName ?? ''} onSubmit={submit} submitMessage={submitMessages[market.id]} />;
          })}
        </section>

        <section className="card bet-tracker-card">
          <div className="section-heading"><div><p className="eyebrow">Your bets</p><h3>{selectedBettorPlayer?.displayName ?? 'Choose your name'}</h3></div><strong>{myBets.length}</strong></div>
          {betChangeError ? <p role="alert" className="form-error">{betChangeError}</p> : null}
          {!selectedBettorPlayer ? <p>Choose your name to see and manage your bets.</p> : myBets.length === 0 ? <p>You have not placed a bet yet.</p> : <div className="bet-tracker-list">{myBets.map((bet) => {
          const market = activeData.betMarkets.find((candidate) => candidate.id === bet.marketId);
          const option = activeData.betOptions.find((candidate) => candidate.id === bet.optionId);
          const round = market?.roundId ? activeData.rounds.find((candidate) => candidate.id === market.roundId) : undefined;
          const editable = Boolean(market && isMarketPubliclyEditable(market) && betEditToken(bet.id));
          return <article key={bet.id}><strong>{market?.title ?? 'Bet Punto market'}</strong><span>{option?.label ?? 'Option'} · {formatStakeCurrency(bet)} · {marketStatusLabel(market?.status)}{round ? ` · Round ${round.roundNumber}` : ''}</span>{bet.entrySource === 'automatic_default' ? <small>Automatic cutoff bet</small> : bet.comment ? <small>{bet.comment}</small> : null}{editable && editingBetId !== bet.id ? <div className="chip-list"><button className="pill" type="button" onClick={() => beginEditBet(bet)}>Edit pick</button><button className="pill" type="button" disabled={changingBet} onClick={() => void changeBet(() => voidBet(bet))}>Cancel pick</button></div> : null}{editable && editingBetId === bet.id ? <div className="bet-form"><select value={editDraft.optionId} onChange={(event) => setEditDraft({ ...editDraft, optionId: event.target.value })}>{activeData.betOptions.filter((candidate) => candidate.marketId === bet.marketId && candidate.active !== false).map((candidate) => <option key={candidate.id} value={candidate.id}>{candidate.label}</option>)}</select><input inputMode="decimal" value={editDraft.stake} onChange={(event) => setEditDraft({ ...editDraft, stake: event.target.value })} /><input value={editDraft.comment} onChange={(event) => setEditDraft({ ...editDraft, comment: event.target.value })} /><button type="button" disabled={changingBet} onClick={() => void changeBet(() => editBet(bet))}>Save edit</button><button type="button" onClick={() => setEditingBetId(null)}>Cancel edit</button></div> : null}</article>;
          })}</div>}
        </section>

        <BetLeaderboard summaries={bettorSummaries} />
        <TourPayouts data={activeData} />

        {poolSchedule.length > 0 ? <details className="card public-pool-schedule">
          <summary><strong>Rules, minimums and cutoffs</strong></summary>
          <p>{formatPenceCurrency(tourMinimumPence)} minimum each across {poolSchedule.length} pools, in £5 steps. You are free to bet more. Any shortfall goes on your own selection at cutoff. Times are {timeZoneCity(tourTimeZone)} local time.</p>
          <div>{[...poolSchedule].sort((a, b) => poolOrder.indexOf(a.poolKey) - poolOrder.indexOf(b.poolKey)).map((m) => <article key={m.poolKey}><div><strong>{m.title}</strong><small>{m.open ? 'Open' : m.status === 'settled' ? 'Settled' : m.status === 'closed' || Date.parse(m.closesAt) <= Date.now() ? 'Closed' : m.awaitingDraw ? 'Opens after the draw' : 'Not open yet'}</small></div><b>{formatPenceCurrency(m.minimumStakePence)}</b><time>{new Date(m.closesAt).toLocaleString('en-GB', { timeZone: tourTimeZone, weekday: 'short', hour: '2-digit', minute: '2-digit' })}</time></article>)}</div>
        </details> : <p className="card bet-rules-note"><small>£10 minimum across the required markets on each playing day, in £5 steps. Extra bets are allowed before each market closes.</small></p>}

        {awaitingMarkets.length > 0 && <section className="market-section awaiting-market-section">
          <div className="section-heading"><div><p className="eyebrow">Closed</p><h2>Awaiting results</h2></div></div>
          {awaitingMarkets.map((market) => {
            const round = activeData.rounds.find((candidate) => candidate.id === market.roundId);
            return <BetMarketCard key={market.id} market={market} round={round} timeZone={activeData.tour?.timezone} options={activeData.betOptions.filter((option) => option.marketId === market.id)} bets={bets} bettorName={selectedBettorPlayer?.displayName ?? ''} />;
          })}
        </section>}

        {settledMarkets.length > 0 && <details className="card betting-history-details">
          <summary><span><small>Results</small><strong>Settled markets</strong></span><b>{settledMarkets.length}</b></summary>
          <div className="settled-market-list">{settledMarkets.map((market) => {
            const round = activeData.rounds.find((candidate) => candidate.id === market.roundId);
            return <BetMarketCard key={market.id} market={market} round={round} timeZone={activeData.tour?.timezone} options={activeData.betOptions.filter((option) => option.marketId === market.id)} bets={bets} bettorName={selectedBettorPlayer?.displayName ?? ''} />;
          })}</div>
        </details>}

      </>}
    </div>
  );
}
