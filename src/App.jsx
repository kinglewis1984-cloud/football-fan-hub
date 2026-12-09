import { useEffect, useState } from 'react'
import Community from './Community'
import { LEAGUES, DEFAULT_LEAGUE } from './leagues'
import './App.css'

function stripHtml(html) {
  return html.replace(/<[^>]*>/g, '').trim()
}

function formatKickoff(utcDate) {
  return new Date(utcDate).toLocaleString(undefined, {
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function MatchRow({ match }) {
  const isLive = match.status === 'IN_PLAY' || match.status === 'PAUSED'
  const isFinished = match.status === 'FINISHED'
  return (
    <div className={'match-row' + (isLive ? ' live' : '')}>
      <span className="match-team home">{match.homeTeam}</span>
      <span className="match-score">
        {isFinished || isLive ? `${match.homeScore ?? 0} - ${match.awayScore ?? 0}` : 'vs'}
      </span>
      <span className="match-team away">{match.awayTeam}</span>
      <span className="match-status">
        {isLive ? `${match.minute ?? ''}'` : isFinished ? 'FT' : formatKickoff(match.utcDate)}
      </span>
    </div>
  )
}

function StandingsTable({ standings }) {
  return (
    <table className="standings-table">
      <thead>
        <tr>
          <th>#</th>
          <th>Team</th>
          <th>P</th>
          <th>W</th>
          <th>D</th>
          <th>L</th>
          <th>GD</th>
          <th>Pts</th>
        </tr>
      </thead>
      <tbody>
        {standings.map((row) => (
          <tr key={row.team}>
            <td>{row.position}</td>
            <td className="team-name">{row.team}</td>
            <td>{row.played}</td>
            <td>{row.won}</td>
            <td>{row.draw}</td>
            <td>{row.lost}</td>
            <td>{row.goalDifference}</td>
            <td className="pts">{row.points}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function initialLeague() {
  const saved = typeof localStorage !== 'undefined' && localStorage.getItem('ffc-league')
  return LEAGUES.some((l) => l.code === saved) ? saved : DEFAULT_LEAGUE
}

export default function App() {
  const [leagueCode, setLeagueCode] = useState(initialLeague)
  const league = LEAGUES.find((l) => l.code === leagueCode)
  const [news, setNews] = useState({ loading: true, items: [], error: null })
  const [scores, setScores] = useState({
    loading: true,
    matches: [],
    standings: [],
    matchesError: false,
    standingsError: false,
  })
  const [live, setLive] = useState({ loading: true, live: false, videoId: null })

  useEffect(() => {
    fetch('/api/news')
      .then((r) => r.json())
      .then((data) => setNews({ loading: false, items: data.items || [], error: data.error || null }))
      .catch(() => setNews({ loading: false, items: [], error: 'Could not load news' }))

    fetch('/api/live-status')
      .then((r) => r.json())
      .then((data) => setLive({ loading: false, live: data.live, videoId: data.videoId || null }))
      .catch(() => setLive({ loading: false, live: false, videoId: null }))

  }, [])

  useEffect(() => {
    localStorage.setItem('ffc-league', leagueCode)
    // Clear the previous league's data so its teams never show under the new league's name.
    setScores({ loading: true, matches: [], standings: [], matchesError: false, standingsError: false })
    let active = true

    const loadScores = () =>
      fetch(`/api/scores?league=${encodeURIComponent(leagueCode)}`)
        .then((r) => r.json())
        .then((data) => {
          if (!active) return
          setScores((prev) => ({
            loading: false,
            // Keep the last good data if a refresh fails, and flag the error.
            matches: data.matchesError ? prev.matches : data.matches || [],
            standings: data.standingsError ? prev.standings : data.standings || [],
            matchesError: !!data.matchesError || !!data.error,
            standingsError: !!data.standingsError || !!data.error,
          }))
        })
        .catch(() => {
          if (active) setScores((prev) => ({ ...prev, loading: false, matchesError: true, standingsError: true }))
        })

    loadScores()
    // Matches the /api/scores response's own s-maxage=60 cache window, so this
    // never asks the upstream ESPN API for anything fresher than it can give.
    const id = setInterval(loadScores, 60000)
    return () => {
      active = false
      clearInterval(id)
    }
  }, [leagueCode])

  return (
    <div className="app-root">
      <header className="site-header">
        <div className="site-header-main">
          <h1>FOOTBALL FAN CLUBZ</h1>
          <p className="tagline">Scores, tables, and news — all in one place</p>
        </div>
        <p className="mission">
          Made a site so I stop refreshing 5 different apps every matchday. Fixtures + table +
          news + a working community chat that real fans can jump into, all in one spot. Arsenal
          fans, this one's for you 😅
        </p>
      </header>

      <div className="promo-row">
        <a
          className="promo-banner"
          href="https://www.youtube.com/@HnLkicinit/streams"
          target="_blank"
          rel="noreferrer"
        >
          <span className="age-badge">18+ ONLY</span>
          <img src="/hnlkicinit-avatar.jpg" alt="HnLkicinit avatar" />
          <div>
            <span className="promo-label">Watch on YouTube</span>
            <h3>HnLkicinit</h3>
            <p>Arsenal streams &amp; content — check out the channel</p>
          </div>
        </a>

        <a
          className="promo-banner"
          href="https://x.com/HnLkicin"
          target="_blank"
          rel="noreferrer"
        >
          <img src="/hnlkicinit-avatar.jpg" alt="HnLkicinit avatar" />
          <div>
            <span className="promo-label">Follow on X</span>
            <h3>@HnLkicin</h3>
            <p>Arsenal takes &amp; updates — give it a follow</p>
          </div>
        </a>
      </div>

      {live.live && (
        <div className="live-now">
          <p className="live-badge">🔴 LIVE NOW — HnLkicinit</p>
          <div className="live-embed-wrap">
            <iframe
              src={`https://www.youtube.com/embed/${live.videoId}?autoplay=1`}
              title="HnLkicinit live stream"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          </div>
        </div>
      )}

      <main className="layout">
        <nav className="league-bar" aria-label="Choose a league">
          {LEAGUES.map((l) => (
            <button
              key={l.code}
              className={'league-btn' + (l.code === leagueCode ? ' active' : '')}
              onClick={() => setLeagueCode(l.code)}
              aria-pressed={l.code === leagueCode}
            >
              <span className="league-name">{l.name}</span>
              <span className="league-country">{l.short}</span>
            </button>
          ))}
        </nav>

        <section className="panel matches-panel">
          <h2>{league.name} Matches</h2>
          {scores.loading && <p className="hint-text">Loading matches…</p>}
          {!scores.loading && scores.matchesError && (
            <p className="hint-text">Couldn't load matches — retrying shortly.</p>
          )}
          {!scores.loading && !scores.matchesError && scores.matches.length === 0 && (
            <p className="hint-text">No matches found right now.</p>
          )}
          {scores.matches.map((m) => (
            <MatchRow key={m.id} match={m} />
          ))}
        </section>

        <section className="panel table-panel">
          <h2>{league.name} Table</h2>
          {scores.loading && <p className="hint-text">Loading table…</p>}
          {!scores.loading && scores.standingsError && scores.standings.length === 0 && (
            <p className="hint-text">Couldn't load the table — retrying shortly.</p>
          )}
          {!scores.loading && scores.standings.length > 0 && (
            <StandingsTable standings={scores.standings} />
          )}
        </section>

        <Community league={league} teams={scores.standings.map((row) => row.team)} />

        <section className="panel news-panel">
          <h2>Latest News</h2>
          {news.loading && <p className="hint-text">Loading news…</p>}
          {news.error && <p className="hint-text">{news.error}</p>}
          {news.items.map((item) => (
            <a className="news-item" key={item.link} href={item.link} target="_blank" rel="noreferrer">
              <span className="news-source">{item.source}</span>
              <h3>{item.title}</h3>
              <p>{stripHtml(item.description)}</p>
            </a>
          ))}
        </section>

        <section className="panel game-panel">
          <h2>🎮 Shadow Takedown — Play Now</h2>
          <p className="hint-text">
            A stealth game I built — 20 levels, kill-cams, weapon unlocks.{' '}
            <a href="https://shadow-takedown.vercel.app" target="_blank" rel="noreferrer">
              Play fullscreen ↗
            </a>
          </p>
          <div className="game-embed-wrap">
            <iframe
              src="https://shadow-takedown.vercel.app"
              title="Shadow Takedown"
              allow="fullscreen; gamepad"
              allowFullScreen
            />
          </div>
        </section>

        <div className="sponsor-row">
          <a
            className="sponsor-banner"
            href="https://www.youtube.com/@lg.londoncrypto9496"
            target="_blank"
            rel="noreferrer"
          >
            <img src="/lglondoncrypto-logo.png" alt="LG London Crypto logo" />
            <div>
              <span className="promo-label">Sponsored by</span>
              <h3>LG London Crypto</h3>
              <p>Watch on YouTube</p>
            </div>
          </a>

          <a
            className="sponsor-banner"
            href="https://cardvault-sigma.vercel.app"
            target="_blank"
            rel="noreferrer"
          >
            <img src="/cardvault-logo.svg" alt="Card Vault logo" />
            <div>
              <span className="promo-label">Sponsored by</span>
              <h3>Card Vault</h3>
              <p>Track your Pokemon &amp; football card collection</p>
            </div>
          </a>

          <a
            className="sponsor-banner"
            href="https://linktr.ee/depsoul9"
            target="_blank"
            rel="noreferrer"
          >
            <img src="/depsoul9-logo.jpg" alt="DepSoul9 logo" />
            <div>
              <span className="promo-label">Sponsored by</span>
              <h3>DepSoul9</h3>
              <p>Follow the links</p>
            </div>
          </a>
        </div>
      </main>

      <footer className="site-footer">
        <p>
          Join our Telegram:{' '}
          <a href="https://t.me/HnLkicinit" target="_blank" rel="noreferrer">
            t.me/HnLkicinit
          </a>
        </p>
        <p>Contact: <a href="mailto:hsnnlewkickit@gmail.com">hsnnlewkickit@gmail.com</a></p>
      </footer>
    </div>
  )
}
