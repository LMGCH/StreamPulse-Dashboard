
import { randomUUID } from 'node:crypto';

import {
  PULSE_CARD_PROMO_CONSENT_V2_VERSION,
  PULSE_CARD_PROMO_CONSENT_V2_TEXT,
  PULSE_CARD_PROMO_CONSENT_V2_SHA256,
} from './pulse-card-consent.js';


const USER_ID_PATTERN = /^[0-9]+$/;

export default async function grantPulseCardPromoConsent(
  twitchUserId,
  operationId = randomUUID()
) {
  if (
    typeof twitchUserId !== 'string' ||
    !USER_ID_PATTERN.test(twitchUserId)
  ) {
    throw new Error('PULSE_CARD_TWITCH_USER_ID_INVALID');
  }

  if (
    typeof operationId !== 'string' ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      operationId
    )
  ) {
    throw new Error('PULSE_CARD_OPERATION_ID_INVALID');
  }

  const supabaseUrl = process.env.SUPABASE_URL?.replace(/\/+$/, '');
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error('SUPABASE_CONFIG_MISSING');
  }

  const response = await fetch(
    `${supabaseUrl}/rest/v1/rpc/pulse_card_grant_promo`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: serviceRoleKey,
        Authorization: `Bearer ${serviceRoleKey}`,
      },
      body: JSON.stringify({
        p_twitch_user_id: twitchUserId,
        p_operation_id: operationId,
        p_consent_version: PULSE_CARD_PROMO_CONSENT_V2_VERSION,
        p_consent_text: PULSE_CARD_PROMO_CONSENT_V2_TEXT,
        p_consent_sha256: PULSE_CARD_PROMO_CONSENT_V2_SHA256,

      }),
      signal: AbortSignal.timeout(8000),
    }
  );

  if (!response.ok) {
    throw new Error(
      `SUPABASE_PULSE_CARD_PROMO_CONSENT_HTTP_${response.status}`
    );
  }

  let result;

  try {
    result = await response.json();
  } catch {
    throw new Error('PULSE_CARD_PROMO_CONSENT_INVALID_RESPONSE');
  }

  if (
    !Array.isArray(result) ||
    result.length !== 1 ||
    !(
      Number.isSafeInteger(result[0].event_id) ||
      (
        typeof result[0].event_id === 'string' &&
        /^[0-9]+$/.test(result[0].event_id)
      )
    ) ||
    typeof result[0].recorded !== 'boolean'
  ) {
    throw new Error('PULSE_CARD_PROMO_CONSENT_INVALID_RESPONSE');
  }

  return {
    eventId: result[0].event_id,
    recorded: result[0].recorded,
    operationId,
  };
}
