
import {
  getAdminSessionToken,
  isValidAdminSession,
  isAllowedAdminOrigin,
} from './lib/admin-auth.js';

const TIME_ZONE = 'Europe/Madrid';
const MONTHS_AHEAD = 3;
const PAGE_SIZE = 1000;
const QUERY_TIMEOUT_MS = 10000;

function sendJson(res, status, data) {
  return res.status(status).json(data);
}

function getSupabaseConfig() {
  const value = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!value || !key) return null;

  try {
    const parsed = new URL(value);

    if (
      parsed.protocol !== 'https:' ||
      parsed.port ||
      parsed.username ||
      parsed.password ||
      parsed.pathname !== '/' ||
      parsed.search ||
      parsed.hash
    ) {
      return null;
    }

    return { url: parsed.origin, key };
  } catch {
    return null;
  }
}

function getMadridDate() {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());

  const values = Object.fromEntries(
    parts.map(({ type, value }) => [type, value])
  );

  return `${values.year}-${values.month}-${values.day}`;
}

function addDays(dateString, days) {
  const date = new Date(`${dateString}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);

  return date.toISOString().slice(0, 10);
}

function getNextMonday(dateString) {
  const date = new Date(`${dateString}T00:00:00.000Z`);
  const day = date.getUTCDay();

  const daysUntilMonday = ((8 - day) % 7) || 7;

  return addDays(dateString, daysUntilMonday);
}

function addCalendarMonths(dateString, months) {
  const date = new Date(`${dateString}T00:00:00.000Z`);
  const originalDay = date.getUTCDate();

  date.setUTCDate(1);
  date.setUTCMonth(date.getUTCMonth() + months);

  const lastDay = new Date(
    Date.UTC(
      date.getUTCFullYear(),
      date.getUTCMonth() + 1,
      0
    )
  ).getUTCDate();

  date.setUTCDate(Math.min(originalDay, lastDay));

  return date.toISOString().slice(0, 10);
}

function isValidDate(value) {
  if (
    typeof value !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value)
  ) {
    return false;
  }

  const date = new Date(`${value}T00:00:00.000Z`);

  return (
    !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  );
}

async function getOccupiedWeeks(config) {
  const url = new URL(
    `${config.url}/rest/v1/featured_streamer`
  );

  url.searchParams.set(
    'select',
    'start_date,end_date'
  );
  url.searchParams.set(
    'status',
    'in.(scheduled,published)'
  );
  url.searchParams.set(
    'start_date',
    'not.is.null'
  );
  url.searchParams.set(
    'end_date',
    'not.is.null'
  );
  url.searchParams.set(
    'order',
    'start_date.asc,end_date.asc'
  );

  const occupiedWeeks = [];
  let offset = 0;

  while (true) {
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        apikey: config.key,
        Authorization: `Bearer ${config.key}`,
        'Range-Unit': 'items',
        Range: `${offset}-${offset + PAGE_SIZE - 1}`,
      },
      signal: AbortSignal.timeout(QUERY_TIMEOUT_MS),
    });

    if (!response.ok) {
      console.error(
        'No se pudieron consultar las semanas ocupadas:',
        response.status
      );

      throw new Error('No se pudo consultar la disponibilidad.');
    }

    const rows = await response.json();

    if (!Array.isArray(rows)) {
      throw new Error('Respuesta no válida de Supabase.');
    }

    for (const row of rows) {
      if (
        !isValidDate(row.start_date) ||
        !isValidDate(row.end_date) ||
        row.end_date < row.start_date
      ) {
        throw new Error('Supabase devolvió un periodo no válido.');
      }

      occupiedWeeks.push({
        startDate: row.start_date,
        endDate: row.end_date,
      });
    }

    if (rows.length < PAGE_SIZE) {
      break;
    }

    offset += PAGE_SIZE;
  }

  return occupiedWeeks;
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');

    return sendJson(res, 405, {
      error: 'Método no permitido.',
    });
  }

  const requestOrigin = req.headers?.origin;
  const referer = req.headers?.referer;
  
  let originAllowed = false;
  
  if (requestOrigin) {
    originAllowed = isAllowedAdminOrigin(req);
  } else if (referer) {
    try {
      const refererOrigin = new URL(referer).origin;
  
      const allowedOrigins = (
        process.env.STREAMPULSE_ADMIN_ALLOWED_ORIGINS ?? ''
      )
        .split(',')
        .map((origin) => origin.trim())
        .filter(Boolean);
  
      originAllowed = allowedOrigins.includes(refererOrigin);
    } catch {
      originAllowed = false;
    }
  }
  
  if (!originAllowed) {
    return sendJson(res, 403, { error: 'Origen no permitido.' });
  }

  const token = getAdminSessionToken(req);

  if (!token || !isValidAdminSession(token)) {
    return sendJson(res, 401, {
      error: 'La sesión del administrador no es válida.',
    });
  }

  try {
    const config = getSupabaseConfig();

    if (!config) {
      return sendJson(res, 500, {
        error: 'Supabase no está configurado correctamente.',
      });
    }

    const today = getMadridDate();
    const firstMonday = getNextMonday(today);
    const horizonEndDate = addCalendarMonths(
      today,
      MONTHS_AHEAD
    );

    const occupiedWeeks = await getOccupiedWeeks(config);

    return sendJson(res, 200, {
      success: true,
      today,
      firstMonday,
      horizonEndDate,
      occupiedWeeks,
    });
  } catch (error) {
    console.error(
      'Error en featured-streamer-calendar:',
      error.message
    );

    return sendJson(res, 502, {
      error: 'No se ha podido consultar el calendario.',
    });
  }
}
