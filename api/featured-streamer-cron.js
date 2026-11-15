
import { timingSafeEqual } from 'node:crypto';

function secretMatches(received, expected) {
  if (typeof received !== 'string' || !expected) return false;

  const a = Buffer.from(received);
  const b = Buffer.from(expected);

  return a.length === b.length && timingSafeEqual(a, b);
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Método no permitido.' });
  }

  const expectedSecret = process.env.STREAMER_CRON_SECRET;
  const receivedSecret = req.headers.authorization || '';

  if (
    !expectedSecret ||
    !secretMatches(receivedSecret, `Bearer ${expectedSecret}`)
  ) {
    return res.status(401).json({ error: 'No autorizado.' });
  }

  const supabaseUrl = process.env.SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    return res.status(500).json({
      error: 'Falta configuración del servidor.'
    });
  }

  try {
    const response = await fetch(
      `${supabaseUrl.replace(/\/+$/, '')}/rest/v1/rpc/advance_featured_streamer`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: serviceRoleKey,
          Authorization: `Bearer ${serviceRoleKey}`
        },
        body: '{}'
      }
    );

    const result = await response.json().catch(() => null);

    if (!response.ok) {
      console.error('Error en la transición de StreamPulse:', response.status);
      return res.status(502).json({
        error: 'No se pudo completar la transición.'
      });
    }

    return res.status(200).json({
      success: true,
      result
    });
  } catch (error) {
    console.error('Error al contactar con Supabase:', error.message);

    return res.status(502).json({
      error: 'No se pudo contactar con Supabase.'
    });
  }
}
