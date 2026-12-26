  export default async function runPulseCardCleanup() {
      const supabaseUrl = process.env.SUPABASE_URL?.replace(/\/+$/, '');
      const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

      if (!supabaseUrl || !serviceRoleKey) {
        throw new Error('SUPABASE_CONFIG_MISSING');
      }

      const response = await fetch(
        `${supabaseUrl}/rest/v1/rpc/pulse_card_cleanup_expired_sessions`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            apikey: serviceRoleKey,
            Authorization: `Bearer ${serviceRoleKey}`,
          },
          body: JSON.stringify({
            p_batch_size: 500,
          }),
          signal: AbortSignal.timeout(8000),
        }
      );

      if (!response.ok) {
        throw new Error(`SUPABASE_CLEANUP_HTTP_${response.status}`);
      }

      const deletedCount = await response.json();

      if (
        !Number.isInteger(deletedCount) ||
        deletedCount < 0 ||
        deletedCount > 500
      ) {
        throw new Error('SUPABASE_CLEANUP_INVALID_RESPONSE');
      }

      return deletedCount;
    }
