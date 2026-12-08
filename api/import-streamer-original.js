
import { randomUUID } from 'node:crypto';
import { lookup } from 'node:dns/promises';
import https from 'node:https';
import { isIP } from 'node:net';
import ipaddr from 'ipaddr.js';
import { sanitizeImage } from './_lib/image-sanitizer.js';
import { requireStreamerSession } from './_lib/require-streamer-session.js';

const MAX_URL_LENGTH = 2048;
const MAX_DOWNLOAD_BYTES = 5 * 1024 * 1024;
const MAX_STORED_BYTES = 2 * 1024 * 1024;
const DNS_TIMEOUT_MS = 3000;
const DOWNLOAD_TIMEOUT_MS = 8000;
const APPS_SCRIPT_TIMEOUT_MS = 20000;

const ALLOWED_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
]);

function respond(res, status, body) {
  return res.status(status).json(body);
}

function isUuidV4(value) {
  return typeof value === 'string' &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

function isPublicAddress(address) {
  try {
    const parsed = ipaddr.parse(address);

    // Solo se aceptan direcciones unicast públicas.
    // También se rechazan direcciones privadas, locales y reservadas.
    return parsed.range() === 'unicast';
  } catch {
    return false;
  }
}

function validateImageUrl(value) {
  if (typeof value !== 'string' || value.length > MAX_URL_LENGTH) {
    throw new Error('INVALID_IMAGE_URL');
  }

  let url;

  try {
    url = new URL(value);
  } catch {
    throw new Error('INVALID_IMAGE_URL');
  }

  if (
    url.protocol !== 'https:' ||
    url.username ||
    url.password ||
    url.port ||
    url.hash
  ) {
    throw new Error('INVALID_IMAGE_URL');
  }

  const hostname = url.hostname.toLowerCase();

  if (
    !hostname ||
    hostname === 'localhost' ||
    hostname.endsWith('.localhost') ||
    hostname.endsWith('.local') ||
    isIP(hostname)
  ) {
    throw new Error('INVALID_IMAGE_URL');
  }

  return url;
}

async function resolvePublicAddress(hostname) {
  const addresses = await Promise.race([
    lookup(hostname, { all: true, verbatim: true }),
    new Promise((_, reject) => {
      setTimeout(() => reject(new Error('DNS_TIMEOUT')), DNS_TIMEOUT_MS);
    }),
  ]);

  if (!Array.isArray(addresses) || addresses.length === 0) {
    throw new Error('DNS_LOOKUP_FAILED');
  }

  // Si cualquiera de las respuestas no es pública, se rechaza el dominio.
  if (addresses.some(({ address }) => !isPublicAddress(address))) {
    throw new Error('NON_PUBLIC_ADDRESS');
  }

  // La petición HTTPS se fija a una IP ya validada para reducir
  // el riesgo de que el dominio cambie de resolución durante la descarga.
  return addresses[0];
}

function downloadImage(url, resolvedAddress) {
  return new Promise((resolve, reject) => {
    let settled = false;
    let totalBytes = 0;
    const chunks = [];

    const finish = (error, result) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);

      if (error) reject(error);
      else resolve(result);
    };

    const timer = setTimeout(() => {
      request.destroy(new Error('DOWNLOAD_TIMEOUT'));
    }, DOWNLOAD_TIMEOUT_MS);

    const request = https.request(
      url,
      {
        method: 'GET',
        headers: {
          Accept: 'image/jpeg, image/png, image/webp',
          'User-Agent': 'StreamPulse-ImageImporter/1.0',
        },
        lookup: (_hostname, options, callback) => {
            if (options?.all) {
                callback(null, [{
                address: resolvedAddress.address,
                family: resolvedAddress.family,
                }]);
                return;
            }

            callback(
                null,
                resolvedAddress.address,
                resolvedAddress.family
            );
        },
        servername: url.hostname,
      },
      (response) => {
        if (response.statusCode !== 200) {
          response.resume();
          finish(new Error('IMAGE_DOWNLOAD_REJECTED'));
          return;
        }

        const contentType = String(
          response.headers['content-type'] || ''
        )
          .split(';')[0]
          .trim()
          .toLowerCase();

        if (!ALLOWED_TYPES.has(contentType)) {
          response.resume();
          finish(new Error('UNSUPPORTED_IMAGE_TYPE'));
          return;
        }

        const declaredLength = Number(response.headers['content-length']);

        if (
          Number.isFinite(declaredLength) &&
          declaredLength > MAX_DOWNLOAD_BYTES
        ) {
          response.resume();
          finish(new Error('IMAGE_TOO_LARGE'));
          return;
        }

        response.on('data', (chunk) => {
          if (settled) return;

          totalBytes += chunk.length;

          if (totalBytes > MAX_DOWNLOAD_BYTES) {
            request.destroy(new Error('IMAGE_TOO_LARGE'));
            return;
          }

          chunks.push(chunk);
        });

        response.on('end', () => {
          if (totalBytes === 0) {
            finish(new Error('EMPTY_IMAGE'));
            return;
          }

          finish(null, {
            buffer: Buffer.concat(chunks, totalBytes),
            contentType,
          });
        });

        response.on('error', (error) => finish(error));
      }
    );

    request.on('error', (error) => finish(error));
    request.end();
  });
}

function getErrorResponse(error) {
  switch (error?.message) {
    case 'INVALID_IMAGE_URL':
      return { status: 400, code: 'INVALID_IMAGE_URL' };

    case 'NON_PUBLIC_ADDRESS':
      return { status: 400, code: 'IMAGE_HOST_NOT_ALLOWED' };

    case 'DNS_TIMEOUT':
    case 'DNS_LOOKUP_FAILED':
      return { status: 422, code: 'IMAGE_HOST_UNAVAILABLE' };

    case 'UNSUPPORTED_IMAGE_TYPE':
      return { status: 415, code: 'UNSUPPORTED_IMAGE_TYPE' };

    case 'IMAGE_TOO_LARGE':
      return { status: 413, code: 'IMAGE_TOO_LARGE' };

    case 'EMPTY_IMAGE':
      return { status: 422, code: 'EMPTY_IMAGE' };

    case 'DOWNLOAD_TIMEOUT':
      return { status: 422, code: 'IMAGE_DOWNLOAD_TIMEOUT' };

    case 'IMAGE_DOWNLOAD_REJECTED':
      return { status: 422, code: 'IMAGE_DOWNLOAD_REJECTED' };

    case 'SANITIZED_IMAGE_TOO_LARGE':
      return { status: 413, code: 'SANITIZED_IMAGE_TOO_LARGE' };

    default:
      return null;
  }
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

  const body = req.body;

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return respond(res, 400, {
      ok: false,
      code: 'INVALID_REQUEST',
    });
  }

  const { imageUrl, requestId, uploadId } = body;

  if (!isUuidV4(requestId) || !isUuidV4(uploadId)) {
    return respond(res, 400, {
      ok: false,
      code: 'INVALID_REQUEST_ID',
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

  let scriptUrl;
  let uploadSecret;

  try {
    scriptUrl = process.env.STREAMPULSE_SCRIPT_URL;
    uploadSecret = process.env.STREAMPULSE_SECRET;

    if (!scriptUrl || !uploadSecret) {
      return respond(res, 500, {
        ok: false,
        code: 'SERVER_CONFIGURATION_ERROR',
      });
    }

    const url = validateImageUrl(imageUrl);
    const resolvedAddress = await resolvePublicAddress(url.hostname);
    const downloaded = await downloadImage(url, resolvedAddress);

    let sanitized;

    try {
    sanitized = await sanitizeImage(downloaded.buffer);
    } catch {
    return respond(res, 422, {
        ok: false,
        code: 'IMAGE_SANITIZATION_FAILED',
    });
    }

    if (
      !sanitized ||
      !Buffer.isBuffer(sanitized.buffer) ||
      !ALLOWED_TYPES.has(sanitized.contentType) ||
      typeof sanitized.sha256 !== 'string' ||
      !/^[a-f0-9]{64}$/i.test(sanitized.sha256)
    ) {
      return respond(res, 422, {
        ok: false,
        code: 'IMAGE_SANITIZATION_FAILED',
      });
    }

    if (sanitized.buffer.length > MAX_STORED_BYTES) {
      return respond(res, 413, {
        ok: false,
        code: 'SANITIZED_IMAGE_TOO_LARGE',
      });
    }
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
        signal: AbortSignal.timeout(APPS_SCRIPT_TIMEOUT_MS),
    });

    const responseText = await response.text();

    let result = null;

    try {
      result = JSON.parse(responseText);
    } catch {
      // La respuesta no contiene JSON válido.
    }

    if (!response.ok || !result || result.ok !== true) {
      console.error('[import-streamer-original] Respuesta Apps Script:', {
        status: response.status,
        code: result?.code || 'NO_CODE',
        requestId,
        uploadId,
      });

      return respond(res, 502, {
        ok: false,
        code: result?.code || 'ORIGINAL_IMAGE_STORAGE_FAILED',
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
        code: 'INVALID_STORAGE_RESPONSE',
      });
    }

    return respond(res, 200, {
      ok: true,
      requestId,
      uploadId,
      imagenOriginalId: result.fileId,
      reused: result.reused === true,
    });
  } catch (error) {
    const mapped = getErrorResponse(error);

    if (mapped) {
      return respond(res, mapped.status, {
        ok: false,
        code: mapped.code,
      });
    }

    // No se devuelve al cliente la URL, el secreto ni detalles internos.
    console.error(
        '[import-streamer-original] Error:',
        error?.message || 'UNKNOWN_ERROR'
      );
    return respond(res, 502, {
      ok: false,
      code: 'IMAGE_IMPORT_FAILED',
    });
  }
}
