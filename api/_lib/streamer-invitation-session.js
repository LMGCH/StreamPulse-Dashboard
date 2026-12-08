
import {
    getStreamerSessionToken,
    readStreamerSession,
  } from './streamer-session.js';

  import {
    requireStreamerSession,
  } from './require-streamer-session.js';

  export default async function handler(req, res) {
    res.setHeader('Cache-Control', 'no-store');

    if (req.method !== 'GET') {
      res.setHeader('Allow', 'GET');

      return res.status(405).json({
        ok: false,
        code: 'METHOD_NOT_ALLOWED',
      });
    }

    const token = getStreamerSessionToken(req);
    const session = readStreamerSession(token);

    if (!session) {
      return res.status(401).json({
        ok: false,
        code: 'STREAMER_SESSION_REQUIRED',
      });
    }

    const validatedSession = await requireStreamerSession(
      req,
      res,
      session.requestId
    );

    if (!validatedSession) {
      return;
    }

    return res.status(200).json({
      ok: true,
      request_id: validatedSession.requestId,
      twitch_login: validatedSession.twitchLogin,
    });
  }
