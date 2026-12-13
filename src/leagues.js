// Top divisions shown on the site. `code` is ESPN's league id (also listed in api/scores.js).
// `roomPrefix` keeps chat room names unique across leagues. The Premier League has none,
// so its existing rooms (and their message history) keep their old names.
export const LEAGUES = [
  // Its teams already have rooms in their own league, so it gets one shared room instead.
  { code: 'uefa.champions', name: 'Champions League', short: 'Europe', singleRoom: 'champions-league' },
  { code: 'eng.1', name: 'Premier League', short: 'England', roomPrefix: '' },
  { code: 'eng.2', name: 'Championship', short: 'England', roomPrefix: 'championship' },
  { code: 'esp.1', name: 'La Liga', short: 'Spain', roomPrefix: 'laliga' },
  { code: 'ger.1', name: 'Bundesliga', short: 'Germany', roomPrefix: 'bundesliga' },
  { code: 'ita.1', name: 'Serie A', short: 'Italy', roomPrefix: 'seriea' },
  { code: 'fra.1', name: 'Ligue 1', short: 'France', roomPrefix: 'ligue1' },
  { code: 'por.1', name: 'Primeira Liga', short: 'Portugal', roomPrefix: 'primeira' },
  { code: 'ned.1', name: 'Eredivisie', short: 'Netherlands', roomPrefix: 'eredivisie' },
  { code: 'sco.1', name: 'Scottish Premiership', short: 'Scotland', roomPrefix: 'spfl' },
]

// First-time visitors land on the Premier League, even though the Champions League is listed first.
export const DEFAULT_LEAGUE = 'eng.1'
