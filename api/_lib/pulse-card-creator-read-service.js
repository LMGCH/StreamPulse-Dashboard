
const USER_ID_PATTERN = /^[0-9]+$/;

export default async function getPulseCardCreator(twitchUserId) {
  if (
    typeof twitchUserId !== 'string' ||
    !USER_ID_PATTERN.test(twitchUserId)
  ) {
    throw new Error('PULSE_CARD_TWITCH_USER_ID_INVALID');
  }

  const supabaseUrl = process.env.SUPABASE_URL?.replace(/\/+$/, '');
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error('SUPABASE_CONFIG_MISSING');
  }

  const response = await fetch(
    `${supabaseUrl}/rest/v1/rpc/pulse_card_get_creator`,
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
    const errorBody = await response.text();

    let errorData = null;

    try {
      errorData = JSON.parse(errorBody);
    } catch {
      // La respuesta no contiene JSON válido.
    }

    console.error(
      'Error al consultar perfil Pulse Card en Supabase:',
      {
        status: response.status,
        code: errorData?.code || null,
        message: errorData?.message || null,
        details: errorData?.details || null,
        hint: errorData?.hint || null,
      }
    );

    throw new Error(
      `SUPABASE_PULSE_CARD_CREATOR_READ_HTTP_${response.status}`
    );
  }

  let rows;

  try {
    rows = await response.json();
  } catch {
    throw new Error('PULSE_CARD_CREATOR_INVALID_RESPONSE');
  }

  if (!Array.isArray(rows) || rows.length === 0) {
    return null;
  }

  if (rows.length !== 1) {
    throw new Error('PULSE_CARD_CREATOR_DUPLICATE');
  }

  const row = rows[0];

  if (
    row.twitch_user_id !== twitchUserId ||
    typeof row.login !== 'string' ||
    typeof row.display_name !== 'string' ||
    !(
      row.avatar_url === null ||
      typeof row.avatar_url === 'string'
    ) ||
    !(
      row.description === null ||
      typeof row.description === 'string'
    ) ||
    typeof row.broadcaster_type !== 'string'
  ) {
    throw new Error('PULSE_CARD_CREATOR_INVALID_RESPONSE');
  }

  return {
    twitchUserId: row.twitch_user_id,
    login: row.login,
    displayName: row.display_name,
    avatar: row.avatar_url,
    description: row.description || '',
    broadcasterType: row.broadcaster_type,
  };
}
