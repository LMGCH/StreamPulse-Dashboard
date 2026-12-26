export default async function getPulseCardPromotionRejections(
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
      `${supabaseUrl}/rest/v1/rpc/pulse_card_get_creator_rejections`,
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
        `SUPABASE_PULSE_CARD_PROMOTION_REJECTIONS_HTTP_${response.status}`
      );
    }

    const result = await response.json();

    if (!Array.isArray(result)) {
      throw new Error(
        'PULSE_CARD_PROMOTION_REJECTIONS_INVALID_RESPONSE'
      );
    }

    return result.map((row) => {
      if (
        typeof row.promotion_id !== 'string' ||
        typeof row.theme !== 'string' ||
        !['pulse', 'neon', 'gold'].includes(row.theme) ||
        typeof row.review_reason !== 'string' ||
        !row.review_reason ||
        typeof row.created_at !== 'string' ||
        Number.isNaN(Date.parse(row.created_at))
      ) {
        throw new Error(
          'PULSE_CARD_PROMOTION_REJECTION_INVALID_ROW'
        );
      }

      return {
        promotionId: row.promotion_id,
        theme: row.theme,
        reviewReason: row.review_reason,
        createdAt: row.created_at,
      };
    });
  }
