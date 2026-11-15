
import {
  verifyAdminPassword,
  createAdminSession,
  setAdminSessionCookie,
  isAllowedAdminOrigin,
} from './lib/admin-auth.js';

const MAX_BODY_BYTES = 2048;

function sendJson(res, status, data) {
  return res.status(status).json(data);
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return sendJson(res, 405, { error: 'Método no permitido.' });
  }

  if (!isAllowedAdminOrigin(req)) {
    return sendJson(res, 403, { error: 'Origen no permitido.' });
  }

  try {
    let body = req.body;

    if (typeof body === 'string') {
      if (Buffer.byteLength(body, 'utf8') > MAX_BODY_BYTES) {
        return sendJson(res, 413, {
          error: 'Petición demasiado grande.',
        });
      }

      try {
        body = JSON.parse(body);
      } catch {
        return sendJson(res, 400, {
          error: 'La petición no contiene JSON válido.',
        });
      }
    } else if (body !== undefined && body !== null) {
      let bodySize;

      try {
        bodySize = Buffer.byteLength(JSON.stringify(body), 'utf8');
      } catch {
        return sendJson(res, 400, {
          error: 'Petición no válida.',
        });
      }

      if (bodySize > MAX_BODY_BYTES) {
        return sendJson(res, 413, {
          error: 'Petición demasiado grande.',
        });
      }
    }

    if (
      !body ||
      typeof body !== 'object' ||
      Array.isArray(body) ||
      Object.keys(body).length !== 1 ||
      !Object.hasOwn(body, 'password')
    ) {
      return sendJson(res, 400, {
        error: 'Petición no válida.',
      });
    }

    const password = body.password;

    if (
      typeof password !== 'string' ||
      password.length === 0 ||
      password.length > 1024
    ) {
      return sendJson(res, 400, {
        error: 'Introduce una contraseña válida.',
      });
    }

    const valid = await verifyAdminPassword(password);

    if (!valid) {
      return sendJson(res, 401, {
        error: 'Credenciales incorrectas.',
      });
    }

    const session = createAdminSession();

    setAdminSessionCookie(res, session.token, session.maxAge);

    return sendJson(res, 200, { authenticated: true });
  } catch (error) {
    console.error(
      'Error en el inicio de sesión del administrador:',
      error.message
    );

    return sendJson(res, 500, {
      error: 'No se pudo iniciar sesión.',
    });
  }
}

