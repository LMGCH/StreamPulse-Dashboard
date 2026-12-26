
export default async function hasActivePulseCardBasicConsent(
  twitchUserId
) {
  if (
    typeof twitchUserId !== 'string' ||
    !/^[0-9]+$/.test(twitchUserId)
  ) {
    throw new Error('PULSE_CARD_TWITCH_USER_ID_INVALID');
  }

  const supabaseUrl = process.env.SUPABASE_URL?.replace(/\/+$/, '');
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error('SUPABASE_CONFIG_MISSING');
  }

  const response = await fetch(
    `${supabaseUrl}/rest/v1/rpc/pulse_card_has_active_basic_consent`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: serviceRoleKey,
        Authorization: `Bearer ${serviceRoleKey}`,
      },
      body: JSON.stringify({
        p_twitch_user_id: twitchUserId,
      }),
      signal: AbortSignal.timeout(8000),
    }
  );

  if (!response.ok) {
    throw new Error(
      `SUPABASE_PULSE_CARD_CONSENT_STATUS_HTTP_${response.status}`
    );
  }

  const result = await response.json();

  if (typeof result !== 'boolean') {
    throw new Error('PULSE_CARD_CONSENT_STATUS_INVALID_RESPONSE');
  }

  return result;
}
