// Uses ESPN's public soccer API — no signup, no API key, no account needed.
// Top divisions plus the Champions League. Keep in sync with src/leagues.js.
const LEAGUES = ['eng.1', 'eng.2', 'ger.1', 'esp.1', 'sco.1', 'ita.1', 'por.1', 'ned.1', 'fra.1', 'uefa.champions']
const scoreboardUrl = (league) => `https://site.api.espn.com/apis/site/v2/sports/soccer/${league}/scoreboard`
const standingsUrl = (league) => `https://site.api.espn.com/apis/v2/sports/soccer/${league}/standings`
const WINDOW_DAYS = 14 // how far ahead to look for upcoming fixtures (ESPN rejects date ranges, so one request per day)

function statValue(stats, name) {
  return stats.find((s) => s.name === name)?.value ?? 0
}

function formatDate(date) {
  return date.toISOString().slice(0, 10).replace(/-/g, '')
}

async function getMatches(league) {
  const today = new Date()
  const days = Array.from({ length: WINDOW_DAYS + 1 }, (_, i) =>
    formatDate(new Date(today.getTime() + i * 24 * 60 * 60 * 1000))
  )

  // One failed day is tolerated; only fail if every day failed.
  const dayResults = await Promise.all(
    days.map((d) =>
      fetch(`${scoreboardUrl(league)}?dates=${d}`)
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null)
    )
  )
  if (dayResults.every((d) => d === null)) throw new Error('Scoreboard unavailable')

  const events = [...new Map(dayResults.flatMap((d) => d?.events || []).map((e) => [e.id, e])).values()]

  return events
    .map((event) => {
      const comp = event.competitions[0]
      const home = comp.competitors.find((c) => c.homeAway === 'home')
      const away = comp.competitors.find((c) => c.homeAway === 'away')
      const state = comp.status.type.state
      const status = state === 'in' ? 'IN_PLAY' : state === 'post' ? 'FINISHED' : 'SCHEDULED'

      return {
        id: event.id,
        status,
        utcDate: event.date,
        homeTeam: home?.team.shortDisplayName || home?.team.displayName,
        awayTeam: away?.team.shortDisplayName || away?.team.displayName,
        homeScore: home ? Number(home.score) : null,
        awayScore: away ? Number(away.score) : null,
        minute: comp.status.displayClock,
      }
    })
    // Drop finished matches — the list only shows what's upcoming or live right now.
    .filter((m) => m.status !== 'FINISHED')
    .sort((a, b) => new Date(a.utcDate) - new Date(b.utcDate))
}

async function getStandings(league) {
  const res = await fetch(standingsUrl(league))
  if (!res.ok) throw new Error('Standings unavailable')
  const standingsData = await res.json()

  // Usually one group. The Scottish Premiership splits into two groups late in
  // the season, so sort within each group and keep the groups in ESPN's order.
  const groups = standingsData.children || []
  return groups
    .flatMap((group) =>
      (group.standings?.entries || [])
        .map((entry) => ({
          team: entry.team.shortDisplayName || entry.team.displayName,
          played: statValue(entry.stats, 'gamesPlayed'),
          won: statValue(entry.stats, 'wins'),
          draw: statValue(entry.stats, 'ties'),
          lost: statValue(entry.stats, 'losses'),
          points: statValue(entry.stats, 'points'),
          goalDifference: statValue(entry.stats, 'pointDifferential'),
        }))
        .sort(
          (a, b) => b.points - a.points || b.goalDifference - a.goalDifference || a.team.localeCompare(b.team)
        )
    )
    .map((row, index) => ({ ...row, position: index + 1 }))
}

// Matches and standings load independently, so one ESPN endpoint breaking
// doesn't blank the other panel. The client shows an error for whichever failed.
export default async function handler(req, res) {
  const league = LEAGUES.includes(req.query?.league) ? req.query.league : 'eng.1'
  const [matchesResult, standingsResult] = await Promise.allSettled([getMatches(league), getStandings(league)])

  if (matchesResult.status === 'rejected' && standingsResult.status === 'rejected') {
    return res.status(500).json({ configured: true, error: 'Failed to fetch scores/standings' })
  }

  res.setHeader('Cache-Control', 's-maxage=60, stale-while-revalidate=120')
  res.status(200).json({
    configured: true,
    league,
    matches: matchesResult.status === 'fulfilled' ? matchesResult.value : [],
    standings: standingsResult.status === 'fulfilled' ? standingsResult.value : [],
    matchesError: matchesResult.status === 'rejected',
    standingsError: standingsResult.status === 'rejected',
  })
}
