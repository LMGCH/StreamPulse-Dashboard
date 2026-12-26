
const USER_ID_PATTERN = /^[0-9]+$/;
const LOGIN_PATTERN = /^[a-z0-9_]{1,25}$/;

function validateCreatorProfile(profile) {
  if (
    !profile ||
    typeof profile.twitchUserId !== 'string' ||
    !USER_ID_PATTERN.test(profile.twitchUserId)
  ) {
    throw new Error('PULSE_CARD_TWITCH_USER_ID_INVALID');
  }

  if (
    typeof profile.login !== 'string' ||
    !LOGIN_PATTERN.test(profile.login)
  ) {
    throw new Error('PULSE_CARD_LOGIN_INVALID');
  }

  if (
    typeof profile.displayName !== 'string' ||
    !profile.displayName.trim() ||
    profile.displayName.length > 100
  ) {
    throw new Error('PULSE_CARD_DISPLAY_NAME_INVALID');
  }

  if (
    profile.avatar !== null &&
    (
      typeof profile.avatar !== 'string' ||
      profile.avatar.length > 2048 ||
      !profile.avatar.startsWith('https://')
    )
  ) {
    throw new Error('PULSE_CARD_AVATAR_URL_INVALID');
  }

  if (
    typeof profile.description !== 'string' ||
    profile.description.length > 1000
  ) {
    throw new Error('PULSE_CARD_DESCRIPTION_INVALID');
  }

  if (
    typeof profile.broadcasterType !== 'string' ||
    !['', 'affiliate', 'partner'].includes(
      profile.broadcasterType
    )
  ) {
    throw new Error('PULSE_CARD_BROADCASTER_TYPE_INVALID');
  }
}

export default async function upsertPulseCardCreator(profile) {
  validateCreatorProfile(profile);

  const supabaseUrl = process.env.SUPABASE_URL?.replace(/\/+$/, '');
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error('SUPABASE_CONFIG_MISSING');
  }

  const response = await fetch(
    `${supabaseUrl}/rest/v1/rpc/pulse_card_upsert_creator`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: serviceRoleKey,
        Authorization: `Bearer ${serviceRoleKey}`,
      },
      body: JSON.stringify({
        p_twitch_user_id: profile.twitchUserId,
        p_login: profile.login,
        p_display_name: profile.displayName,
        p_avatar_url: profile.avatar,
        p_description: profile.description,
        p_broadcaster_type: profile.broadcasterType,
      }),
      signal: AbortSignal.timeout(8000),
    }
  );

  if (!response.ok) {
    throw new Error(
      `SUPABASE_PULSE_CARD_CREATOR_HTTP_${response.status}`
    );
  }

  let result;

  try {
    result = await response.json();
  } catch {
    throw new Error('PULSE_CARD_CREATOR_INVALID_RESPONSE');
  }

  if (result !== profile.twitchUserId) {
    throw new Error('PULSE_CARD_CREATOR_INVALID_RESPONSE');
  }

  return {
    twitchUserId: result,
  };
}
