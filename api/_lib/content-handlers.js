
const FEED_KEYS = [
  'GOOGLE_ALERTS_RSS_1',
  'GOOGLE_ALERTS_RSS_2',
  'GOOGLE_ALERTS_RSS_3',
  'GOOGLE_ALERTS_RSS_4',
  'GOOGLE_ALERTS_RSS_5',
];

const MAX_ITEMS_PER_FEED = 40;

function getLocalDateMadrid(date = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Madrid',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

function addDays(dateString, days) {
  const date = new Date(`${dateString}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

async function handleReleases(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({
      error: 'Método no permitido',
    });
  }

  const apiKey = process.env.RAWG_API_KEY;

  if (!apiKey) {
    return res.status(500).json({
      error: 'La API de RAWG no está configurada en el servidor.',
    });
  }

  const today = getLocalDateMadrid();
  const endDate = addDays(today, 30);

  const params = new URLSearchParams({
    key: apiKey,
    dates: `${today},${endDate}`,
    ordering: 'released',
    page_size: '40',
    page: '1',
  });

  try {
    const response = await fetch(
      `https://api.rawg.io/api/games?${params.toString()}`,
      { signal: AbortSignal.timeout(10000) }
    );

    if (!response.ok) {
      console.error('RAWG respondió con HTTP', response.status);

      return res.status(502).json({
        error: 'No se pudieron consultar los lanzamientos.',
      });
    }

    const data = await response.json();

    const games = (data.results ?? [])
      .filter((game) => {
        if (!game.released) return false;
        return game.released >= today && game.released <= endDate;
      })
      .map((game) => ({
        id: game.id,
        name: game.name,
        slug: game.slug,
        released: game.released,
        tba: Boolean(game.tba),
        backgroundImage: game.background_image ?? null,
        platforms: (game.platforms ?? [])
          .map((item) => item.platform?.name)
          .filter(Boolean),
        rawgUrl: `https://rawg.io/games/${game.slug}`,
      }));

    res.setHeader(
      'Cache-Control',
      's-maxage=3600, stale-while-revalidate=86400'
    );

    return res.status(200).json({
      source: 'RAWG',
      attribution: 'Game data provided by RAWG',
      range: { from: today, to: endDate },
      count: games.length,
      totalAvailable: data.count ?? 0,
      games,
    });
  } catch (error) {
    console.error('Error consultando RAWG:', error.name);

    return res.status(502).json({
      error: 'Error de conexión con el catálogo de videojuegos.',
    });
  }
}

function decodeXml(value = '') {
  const entities = {
    nbsp: ' ',
    middot: '·',
    ndash: '–',
    mdash: '—',
    hellip: '…',
    rsquo: '’',
    lsquo: '‘',
    rdquo: '”',
    ldquo: '“',
    copy: '©',
    reg: '®',
    trade: '™',
  };

  return value
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z][a-z0-9]+);/gi, (entity, code) => {
      if (code[0] === '#') {
        const hex = code[1].toLowerCase() === 'x';
        const number = hex
          ? parseInt(code.slice(2), 16)
          : Number(code.slice(1));

        if (
          Number.isInteger(number) &&
          number > 0 &&
          number <= 0x10FFFF &&
          !(number >= 0xD800 && number <= 0xDFFF)
        ) {
          return String.fromCodePoint(number);
        }

        return entity;
      }

      const name = code.toLowerCase();

      if (name === 'amp') return '&';
      if (name === 'lt') return '<';
      if (name === 'gt') return '>';
      if (name === 'quot') return '"';
      if (name === 'apos') return "'";

      return entities[name] ?? entity;
    })
    .trim();
}

function cleanFeedText(value = '') {
  let text = value;

  for (let i = 0; i < 4; i++) {
    const decoded = decodeXml(text);
    if (decoded === text) break;
    text = decoded;
  }

  return text
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tagValue(xml, tagNames) {
  for (const tag of tagNames) {
    const match = xml.match(
      new RegExp(
        `<(?:[\\w.-]+:)?${tag}\\b[^>]*>([\\s\\S]*?)<\\/(?:[\\w.-]+:)?${tag}\\s*>`,
        'i'
      )
    );

    if (match) return cleanFeedText(match[1]);
  }

  return '';
}

function entryLink(entry) {
  const links = [...entry.matchAll(/<(?:[\w.-]+:)?link\b([^>]*)\/?\s*>/gi)];

  for (const match of links) {
    const attrs = match[1];
    const href = attrs.match(/\bhref\s*=\s*["']([^"']+)["']/i)?.[1];
    const rel = attrs.match(/\brel\s*=\s*["']([^"']+)["']/i)?.[1];

    if (href && (!rel || rel === 'alternate')) return decodeXml(href);
  }

  return '';
}

function classify(title, summary) {
  const text = `${title} ${summary}`.toLocaleLowerCase();

  if (/(official announcement|officially announced|\bconfirmed\b|confirmad[oa]s?\b|anuncio oficial|announced by|world premiere|release date revealed)/i.test(text)) {
    return 'Confirmación / anuncio';
  }

  if (/(leak|leaked|filtraci[oó]n|filtrado|datamine|datamined|early footage)/i.test(text)) {
    return 'Filtración';
  }

  if (/(rumou?r|reportedly|report says|according to|secuela|sin anunciar|unannounced|speculation|rumor|rumor|posible|podr[ií]a)/i.test(text)) {
    return 'Rumor';
  }

  if (/(release date|launch window|fecha de lanzamiento|retraso|delay|delayed|release window)/i.test(text)) {
    return 'Fecha / lanzamiento';
  }

  return 'Novedad';
}

function parseFeed(xml, feedUrl, feedIndex) {
  const feedTitle = tagValue(xml, ['title']) || `Google Alerts ${feedIndex + 1}`;

  const entries = [...xml.matchAll(/<(?:[\w.-]+:)?entry\b[^>]*>([\s\S]*?)<\/(?:[\w.-]+:)?entry\s*>/gi)]
    .slice(0, MAX_ITEMS_PER_FEED)
    .map((match) => {
      const entry = match[1];
      const title = tagValue(entry, ['title']);
      const link = entryLink(entry);
      const published = tagValue(entry, ['published', 'updated', 'pubDate', 'date']);
      const summary = tagValue(entry, ['summary', 'content', 'description']);

      if (!title || !link || !/^https?:\/\//i.test(link)) return null;

      const date = published && !Number.isNaN(Date.parse(published))
        ? new Date(published).toISOString()
        : null;

      return {
        id: `${link}|${title}`.slice(0, 500),
        title,
        url: link,
        publishedAt: date,
        summary: summary.slice(0, 700),
        source: feedTitle,
        alert: feedTitle,
        type: classify(title, summary),
      };
    })
    .filter(Boolean);

  return { feedUrl, feedTitle, entries };
}

async function handleRumors(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Método no permitido' });
  }

  const feeds = FEED_KEYS.map((key, index) => ({
    key,
    url: process.env[key],
    index,
  })).filter((feed) => Boolean(feed.url && feed.url.trim()));

  if (feeds.length === 0) {
    return res.status(503).json({
      error: 'Los feeds de Google Alerts todavía no están configurados en el servidor.',
      hint: 'Configura GOOGLE_ALERTS_RSS_1 a GOOGLE_ALERTS_RSS_5 como variables de entorno.',
      configuredFeeds: 0,
      items: [],
    });
  }

  const results = await Promise.allSettled(feeds.map(async (feed) => {
    const response = await fetch(feed.url, {
      headers: {
        'User-Agent': 'StreamPulse/1.0 (+Google Alerts Atom reader)',
        Accept: 'application/atom+xml, application/rss+xml, application/xml, text/xml;q=0.9, */*;q=0.8',
      },
      signal: AbortSignal.timeout(9000),
    });

    if (!response.ok) {
      throw new Error(`Feed ${feed.index + 1}: HTTP ${response.status}`);
    }

    const xml = await response.text();

    if (!/<(?:[\w.-]+:)?feed\b|<(?:[\w.-]+:)?rss\b|<(?:[\w.-]+:)?RDF\b/i.test(xml)) {
      throw new Error(`Feed ${feed.index + 1}: respuesta no reconocida como RSS/Atom`);
    }

    return parseFeed(xml, feed.url, feed.index);
  }));

  const feedsStatus = results.map((result, index) => ({
    feed: feeds[index].index + 1,
    ok: result.status === 'fulfilled',
    count: result.status === 'fulfilled' ? result.value.entries.length : 0,
  }));

  const allItems = results
    .filter((result) => result.status === 'fulfilled')
    .flatMap((result) => result.value.entries);

  const unique = new Map();

  for (const item of allItems) {
    const key = item.url.replace(/#.*$/, '').replace(/\/$/, '').toLocaleLowerCase();
    const previous = unique.get(key);

    if (!previous || (item.summary && !previous.summary)) {
      unique.set(key, item);
    }
  }

  const items = [...unique.values()]
    .sort((a, b) => (Date.parse(b.publishedAt || '') || 0) - (Date.parse(a.publishedAt || '') || 0))
    .slice(0, 100);

  res.setHeader('Cache-Control', 's-maxage=900, stale-while-revalidate=3600');

  return res.status(200).json({
    source: 'Google Alerts RSS/Atom',
    fetchedAt: new Date().toISOString(),
    configuredFeeds: feeds.length,
    successfulFeeds: feedsStatus.filter((feed) => feed.ok).length,
    total: items.length,
    feeds: feedsStatus,
    items,
    warning: results.some((result) => result.status === 'rejected')
      ? 'Al menos un feed no ha podido consultarse. Se muestran los resultados disponibles.'
      : null,
  });
}

export { handleReleases, handleRumors };
