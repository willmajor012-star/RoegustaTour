// Shared tab row for the History section: tours (results by year) and the
// player record book. Plain links so the phone's back button works.
export function HistoryTabs({ current }: { current: 'tours' | 'stats' }) {
  return <nav className="public-tabs history-tabs" aria-label="History">
    <a href="/history" aria-current={current === 'tours' ? 'page' : undefined} className={current === 'tours' ? 'is-active' : ''}>Tours &amp; results</a>
    <a href="/stats" aria-current={current === 'stats' ? 'page' : undefined} className={current === 'stats' ? 'is-active' : ''}>Player stats</a>
  </nav>;
}
