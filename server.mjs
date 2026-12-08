import { createServer } from 'node:http';
import adminHandler from './api/admin.js';
import contentHandler from './api/content.js';
import pollsHandler from './api/polls.js';
import verifyStreamerHandler from './api/verify-streamer.js';
import submitStreamerRecommendationHandler from './api/submit-streamer-recommendation.js';
import uploadStreamerOriginalHandler from './api/upload-streamer-original.js';





import streamerWeekHandler from './api/streamer-week.js';

import importStreamerOriginalHandler from './api/import-streamer-original.js';

import submitStreamerApplicationHandler from './api/submit-streamer-application.js';



import invitationsHandler from './api/invitations.js';

import streamerInvitationStatusHandler from './api/streamer-invitation-status.js';
const withAdminAction = (action) => (req, res) => {
  req.query = { ...req.query, action };
  return adminHandler(req, res);
};
const withStreamerWeekAction = (action) => (req, res) => {
  req.query = { ...req.query, action };
  return streamerWeekHandler(req, res);
};
const handlers = {
  '/api/releases': (req, res) => {
    req.query = { ...req.query, action: 'releases' };
    return contentHandler(req, res);
  },
  '/api/rumors': (req, res) => {
    req.query = { ...req.query, action: 'rumors' };
    return contentHandler(req, res);
  },
  '/api/polls': pollsHandler,
  '/api/verify-streamer': verifyStreamerHandler,
  '/api/submit-streamer-recommendation': submitStreamerRecommendationHandler,
  '/api/upload-streamer-original': uploadStreamerOriginalHandler,
  '/api/admin-login': withAdminAction('admin-login'),
  '/api/admin-session': withAdminAction('admin-session'),
  '/api/admin-logout': withAdminAction('admin-logout'),
  '/api/upload-featured-streamer-image': withAdminAction('upload-featured-streamer-image'),
  '/api/featured-streamer': withAdminAction('featured-streamer'),
  '/api/featured-streamer-public': withStreamerWeekAction('public'),
  '/api/featured-streamer-cron': withStreamerWeekAction('cron'),
  '/api/pioneers': withStreamerWeekAction('pioneers'),
  '/api/import-featured-streamer-image': withAdminAction('import-featured-streamer-image'),
  '/api/import-streamer-original': importStreamerOriginalHandler,
  '/api/submit-streamer-application': submitStreamerApplicationHandler,
  '/api/featured-streamer-calendar': withAdminAction('featured-streamer-calendar'),
  '/api/featured-streamer-courtesy': withAdminAction('featured-streamer-courtesy'),
  '/api/featured-streamer-courtesy-card': withAdminAction('featured-streamer-courtesy-card'),
  '/api/prepare-streamer-invitation': (req, res) => {
    req.query = { ...req.query, action: 'prepare' };
    return invitationsHandler(req, res);
  },
  '/api/start-streamer-invitation': (req, res) => {
    req.query = { ...req.query, action: 'start' };
    return invitationsHandler(req, res);
  },
  '/api/verify-streamer-invitation': (req, res) => {
    req.query = { ...req.query, action: 'verify' };
    return invitationsHandler(req, res);
  },
  '/api/streamer-invitation-session': (req, res) => {
    req.query = { ...req.query, action: 'session' };
    return invitationsHandler(req, res);
  },
  '/api/streamer-invitation-status': streamerInvitationStatusHandler,
};
const BODY_LIMITS = {
  '/api/import-featured-streamer-image': 4096,
  '/api/import-streamer-original': 4096,
  '/api/featured-streamer': 4096,
  '/api/admin-login': 2048,
  '/api/admin-logout': 2048,
  '/api/verify-streamer': 2048,
  '/api/submit-streamer-recommendation': 2048,
  '/api/submit-streamer-application': 12_000,
  '/api/polls': 2048,
  '/api/releases': 2048,
  '/api/rumors': 2048,
  '/api/featured-streamer-courtesy': 4 * 1024 * 1024,
};
const DEFAULT_BODY_LIMIT = 2048;
const IMAGE_UPLOAD_LIMIT = 4 * 1024 * 1024;
const ORIGINAL_IMAGE_UPLOAD_LIMIT = 2 * 1024 * 1024;
const server = createServer(async (req, res) => {
  const requestUrl = new URL(req.url ?? '/', 'http://localhost:3001');
  const pathname = requestUrl.pathname;
  const handler = handlers[pathname];
  if (!handler) {
    res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ error: 'Ruta no encontrada' }));
    return;
  }
  const response = {
    statusCode: 200,
    setHeader(name, value) { res.setHeader(name, value); },
    status(code) { this.statusCode = code; return this; },
    json(data) {
      if (res.writableEnded) return data;
      res.statusCode = this.statusCode;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify(data));
      return data;
    },
    send(data) {
      if (res.writableEnded) return data;
      res.statusCode = this.statusCode;
      res.end(data);
      return data;
    },
  };
  try {
    if (req.method === 'POST') {
      const isImageUpload =
        pathname === '/api/upload-featured-streamer-image' ||
        pathname === '/api/upload-streamer-original';

      if (isImageUpload) {
        const contentType = String(
          req.headers['content-type'] || ''
        )
          .split(';')[0]
          .trim()
          .toLowerCase();

        const contentTypeValido =
          pathname === '/api/upload-featured-streamer-image'
            ? contentType === 'application/octet-stream'
            : ['image/jpeg', 'image/png', 'image/webp'].includes(contentType);

        if (!contentTypeValido) {
          response.status(415).json({
            error: 'El formato de la petición no es válido.',
          });
          return;
        }

        const imageLimit =
          pathname === '/api/upload-featured-streamer-image'
            ? IMAGE_UPLOAD_LIMIT
            : ORIGINAL_IMAGE_UPLOAD_LIMIT;

        const chunks = [];
        let total = 0;

        for await (const chunk of req) {
          total += chunk.length;

          if (total > imageLimit) {
            response.status(413).json({
              error: imageLimit === IMAGE_UPLOAD_LIMIT
                ? 'La imagen no puede superar los 4 MiB.'
                : 'La imagen no puede superar los 2 MiB.',
            });
            return;
          }

          chunks.push(chunk);
        }
        req.body = Buffer.concat(chunks, total);
      } else {
        const chunks = [];
        let total = 0;
        const bodyLimit = BODY_LIMITS[pathname] ?? DEFAULT_BODY_LIMIT;

        for await (const chunk of req) {
          total += chunk.length;

          if (total > bodyLimit) {
            response.status(413).json({
              error: 'La petición es demasiado grande.',
            });
            return;
          }

          chunks.push(chunk);
        }

        if (total > 0) {
          try {
            req.body = JSON.parse(
              Buffer.concat(chunks, total).toString('utf8')
            );
          } catch {
            response.status(400).json({
              error: 'La petición no contiene JSON válido.',
            });
            return;
          }
        }
      }
    }
    req.query = Object.fromEntries(requestUrl.searchParams.entries());
    console.log('[API LOCAL] Petición recibida:', req.method, pathname);
    await handler(req, response);
  } catch (error) {
    console.error(`Error en ${pathname}:`, error.message);
    if (!res.writableEnded) {
      res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: 'Error interno del servidor local' }));
    }
  }
});
server.listen(3001, '127.0.0.1', () => {
  console.log('API local disponible en http://localhost:3001/api/releases y /api/rumors');
});
