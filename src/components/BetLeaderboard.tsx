import { formatPenceCurrency, type buildBetPuntoBettorSummaries } from '../lib/betting';

type Summary = ReturnType<typeof buildBetPuntoBettorSummaries>[number];

function netPositionLabel(netPence: number) {
  if (netPence > 0) return `Up ${formatPenceCurrency(netPence)}`;
  if (netPence < 0) return `Down ${formatPenceCurrency(Math.abs(netPence))}`;
  return 'Even';
}

// The Bet Punto standings table, shared by the live Bet Punto page and the
// finished-tour history page.
export function BetLeaderboard({ summaries, eyebrow = 'Live tour tally', note = 'Running tour position includes all stakes and settled payouts. Any payment is handled offline after the tour.' }: { summaries: Summary[]; eyebrow?: string; note?: string }) {
  const leaderboard = [...summaries].sort((a, b) => b.netPence - a.netPence || b.settledPayoutPence - a.settledPayoutPence || a.bettorName.localeCompare(b.bettorName));
  const settledDuePence = summaries.reduce((total, summary) => total + summary.settledPayoutPence, 0);
  const totalStakePence = summaries.reduce((total, summary) => total + summary.totalStakePence, 0);
  const pendingStakePence = summaries.reduce((total, summary) => total + summary.pendingStakePence, 0);
  return <section className="card bet-tour-ledger">
    <div className="section-heading">
      <div><p className="eyebrow">{eyebrow}</p><h2>Bet Punto leaderboard</h2></div>
      <strong>{leaderboard.length} player{leaderboard.length === 1 ? '' : 's'}</strong>
    </div>
    <div className="bet-ledger-totals">
      <div><span>Total staked</span><strong>{formatPenceCurrency(totalStakePence)}</strong></div>
      <div><span>Payouts</span><strong>{formatPenceCurrency(settledDuePence)}</strong></div>
      <div><span>Still live</span><strong>{formatPenceCurrency(pendingStakePence)}</strong></div>
    </div>
    <div className="bet-ledger-list">
      {leaderboard.length === 0 ? <p>No bets have been staked yet.</p> : leaderboard.map((summary, index) => <article className="bet-ledger-row" key={summary.bettorName}>
        <span className="bet-ledger-rank">{index + 1}</span>
        <div className="bet-ledger-player">
          <strong>{summary.bettorName}</strong>
          <small>{summary.totalBets} bet{summary.totalBets === 1 ? '' : 's'}{summary.automaticDefaultStakePence > 0 ? ` · ${formatPenceCurrency(summary.automaticDefaultStakePence)} automatic` : ''}</small>
        </div>
        <dl>
          <div><dt>Staked</dt><dd>{formatPenceCurrency(summary.totalStakePence)}</dd></div>
          <div><dt>Payout</dt><dd>{formatPenceCurrency(summary.settledPayoutPence)}</dd></div>
          <div className={`bet-ledger-net ${summary.netPence > 0 ? 'positive' : summary.netPence < 0 ? 'negative' : 'neutral'}`}><dt>Net</dt><dd>{netPositionLabel(summary.netPence)}</dd></div>
        </dl>
      </article>)}
    </div>
    <small>{note}</small>
  </section>;
}
