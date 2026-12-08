
import { sanitizeImage } from './_lib/image-sanitizer.js';
import { requireStreamerSession } from './_lib/require-streamer-session.js';

export const config = {
  api: {
    bodyParser: false,
    sizeLimit: '3mb',
  },
};

const MAX_IMAGE_BYTES = 2 * 1024 * 1024;

const ALLOWED_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
]);

function respond(res, status, body) {
  return res.status(status).json(body);
}

async function readRequestBody(req) {
  // Servidor local: server.mjs ya ha leído el flujo y entrega un Buffer.
  if (Buffer.isBuffer(req.body)) {
    if (req.body.length > MAX_IMAGE_BYTES) {
      const error = new Error('IMAGE_TOO_LARGE');
      error.status = 413;
      throw error;
    }

    return req.body;
  }

  // Vercel: bodyParser está desactivado y debemos leer el flujo HTTP.
  const chunks = [];
  let totalBytes = 0;

  for await (const chunk of req) {
    totalBytes += chunk.length;

    if (totalBytes > MAX_IMAGE_BYTES) {
      const error = new Error('IMAGE_TOO_LARGE');
      error.status = 413;
      throw error;
    }

    chunks.push(chunk);
  }

  return Buffer.concat(chunks, totalBytes);
}

function getRequestId(value) {
  const uuidV4 =
    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

  if (typeof value !== 'string' || !uuidV4.test(value)) {
    return null;
  }

  return value;
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');

    return respond(res, 405, {
      ok: false,
      code: 'METHOD_NOT_ALLOWED',
    });
  }

  const inputMimeType = String(
    req.headers['content-type'] || ''
  )
    .split(';')[0]
    .trim()
    .toLowerCase();

  if (!ALLOWED_TYPES.has(inputMimeType)) {
    return respond(res, 415, {
      ok: false,
      code: 'UNSUPPORTED_IMAGE_TYPE',
      message: 'Utiliza una imagen JPEG, PNG o WebP.',
    });
  }

  const requestId = getRequestId(
    req.headers['x-request-id']
  );

  const uploadId = getRequestId(
    req.headers['x-upload-id']
  );

  if (!requestId || !uploadId) {
    return respond(res, 400, {
      ok: false,
      code: 'INVALID_UPLOAD_ID',
      message: 'No se han recibido identificadores válidos.',
    });
  }

  const streamerSession = await requireStreamerSession(
    req,
    res,
    requestId
  );

  if (!streamerSession) {
    return;
  }

  let imageBuffer;

  try {
    imageBuffer = await readRequestBody(req);
  } catch (error) {
    return respond(res, error.status || 400, {
      ok: false,
      code: error.message === 'IMAGE_TOO_LARGE'
        ? 'IMAGE_TOO_LARGE'
        : 'INVALID_IMAGE_BODY',
      message: error.message === 'IMAGE_TOO_LARGE'
        ? 'La imagen no puede superar los 2 MiB.'
        : 'No se ha podido leer la imagen.',
    });
  }

  if (imageBuffer.length === 0) {
    return respond(res, 400, {
      ok: false,
      code: 'EMPTY_IMAGE',
    });
  }

  let sanitized;

  try {
    sanitized = await sanitizeImage(imageBuffer);
  } catch (error) {
    if (error?.message === 'SANITIZED_IMAGE_TOO_LARGE') {
      return respond(res, 413, {
        ok: false,
        code: 'SANITIZED_IMAGE_TOO_LARGE',
        message: 'La imagen procesada supera los 2 MiB.',
      });
    }

    return respond(res, 422, {
      ok: false,
      code: 'IMAGE_SANITIZATION_FAILED',
      message: 'No se ha podido validar y procesar la imagen.',
    });
  }

  if (
    !sanitized ||
    !Buffer.isBuffer(sanitized.buffer) ||
    !['image/jpeg', 'image/png'].includes(sanitized.contentType) ||
    !/^[a-f0-9]{64}$/i.test(sanitized.sha256 || '') ||
    sanitized.buffer.length === 0 ||
    sanitized.buffer.length > MAX_IMAGE_BYTES
  ) {
    return respond(res, 422, {
      ok: false,
      code: 'IMAGE_SANITIZATION_FAILED',
    });
  }

  const scriptUrl = process.env.STREAMPULSE_SCRIPT_URL;
  const uploadSecret = process.env.STREAMPULSE_SECRET;

  if (!scriptUrl || !uploadSecret) {
    return respond(res, 500, {
      ok: false,
      code: 'UPLOAD_NOT_CONFIGURED',
    });
  }

  try {
    const response = await fetch(scriptUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        type: 'streamer_image_upload',
        secret: uploadSecret,
        requestId,
        uploadId,
        mimeType: sanitized.contentType,
        sha256: sanitized.sha256,
        data: sanitized.buffer.toString('base64'),
      }),
      signal: AbortSignal.timeout(20000),
    });

    const result = await response.json().catch(() => null);

    if (!response.ok || !result || result.ok !== true) {
      console.error('[UPLOAD ORIGINAL] Respuesta de Apps Script:', {
        httpStatus: response.status,
        code: result?.code || 'NO_CODE',
        requestId,
        uploadId,
      });

      return respond(res, 502, {
        ok: false,
        code: result?.code || 'ORIGINAL_IMAGE_UPLOAD_FAILED',
        message: 'No se ha podido confirmar el almacenamiento de la imagen.',
      });
    }

    if (
      result.requestId !== requestId ||
      result.uploadId !== uploadId ||
      typeof result.fileId !== 'string' ||
      !result.fileId.trim() ||
      result.sha256 !== sanitized.sha256
    ) {
      return respond(res, 502, {
        ok: false,
        code: 'INVALID_UPLOAD_RESPONSE',
      });
    }

    return respond(res, 200, {
      ok: true,
      requestId,
      uploadId,
      imagenOriginalId: result.fileId,
      reused: result.reused === true,
    });

  } catch {
    return respond(res, 502, {
      ok: false,
      code: 'UPLOAD_SERVICE_UNAVAILABLE',
      message: 'No se ha podido confirmar la subida. Conserva el identificador de solicitud.',
    });
  }
}
