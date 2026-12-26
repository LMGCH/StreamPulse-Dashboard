import { timingSafeEqual } from 'node:crypto';
import runPulseCardCleanup from './pulse-card-cleanup-service.js';

function secretMatches(received, expected) {
  if (typeof received !== 'string' || !expected) {
    return false;
  }

  const a = Buffer.from(received);
  const b = Buffer.from(`Bearer ${expected}`);

  return a.length === b.length && timingSafeEqual(a, b);
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');

    return res.status(405).json({
      error: 'Método no permitido.',
    });
  }

  const expectedSecret = process.env.PULSE_CARD_CLEANUP_SECRET;
  const receivedSecret = req.headers.authorization || '';

  if (
    !expectedSecret ||
    !secretMatches(receivedSecret, expectedSecret)
  ) {
    return res.status(401).json({
      error: 'No autorizado.',
    });
  }

  try {
    const deletedCount = await runPulseCardCleanup();

    return res.status(200).json({
      success: true,
      deletedCount,
    });
  } catch (error) {
    console.error(
      'Error en la limpieza de sesiones Pulse Card:',
      error.message
    );

    if (error.message === 'SUPABASE_CONFIG_MISSING') {
      return res.status(500).json({
        error: 'Falta configuración del servidor.',
      });
    }

    return res.status(502).json({
      error: 'No se pudo completar la limpieza.',
    });
  }
}