const BUCKET = 'pulse-card-promotions';
const BATCH_SIZE = 5;
const REQUEST_TIMEOUT_MS = 5000;

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function getHeaders(serviceRoleKey) {
  return {
    apikey: serviceRoleKey,
    Authorization: `Bearer ${serviceRoleKey}`,
    'Content-Type': 'application/json',
  };
}

async function callRpc(supabaseUrl, serviceRoleKey, name, body) {
  const response = await fetch(
    `${supabaseUrl}/rest/v1/rpc/${name}`,
    {
      method: 'POST',
      headers: getHeaders(serviceRoleKey),
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    }
  );

  if (!response.ok) {
    throw new Error(`${name}_HTTP_${response.status}`);
  }

  return response.json();
}

async function deleteStorageObject(
  supabaseUrl,
  serviceRoleKey,
  objectPath
) {
  const encodedPath = objectPath
    .split('/')
    .map(encodeURIComponent)
    .join('/');

  const response = await fetch(
    `${supabaseUrl}/storage/v1/object/${BUCKET}/${encodedPath}`,
    {
      method: 'DELETE',
      headers: getHeaders(serviceRoleKey),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    }
  );

  if (response.ok) {
    return 'deleted';
  }

  let errorData = null;

  try {
    errorData = await response.json();
  } catch {
    // Una respuesta no JSON se tratará como error.
  }

  if (
    response.status === 400 &&
    errorData?.code === 'NoSuchKey' &&
    errorData?.error === 'not_found'
  ) {
    return 'already_deleted';
  }

  throw new Error(
    `SUPABASE_PROMOTION_IMAGE_DELETE_HTTP_${response.status}`
  );
}

export default async function runPulseCardPromotionImageCleanup() {
  const supabaseUrl = process.env.SUPABASE_URL?.replace(/\/+$/, '');
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error('SUPABASE_CONFIG_MISSING');
  }

  const candidates = await callRpc(
    supabaseUrl,
    serviceRoleKey,
    'pulse_card_get_expired_promotion_images',
    { p_batch_size: BATCH_SIZE }
  );

  if (!Array.isArray(candidates) || candidates.length > BATCH_SIZE) {
    throw new Error('SUPABASE_PROMOTION_IMAGE_CLEANUP_INVALID_RESPONSE');
  }

  let deletedCount = 0;

  for (const candidate of candidates) {
    const promotionId = candidate?.promotion_id;
    const objectPath = candidate?.image_object_path;

    if (
      typeof promotionId !== 'string' ||
      !UUID_PATTERN.test(promotionId) ||
      objectPath !== `promotions/${promotionId}.png`
    ) {
      throw new Error('SUPABASE_PROMOTION_IMAGE_CLEANUP_INVALID_CANDIDATE');
    }

    await deleteStorageObject(
      supabaseUrl,
      serviceRoleKey,
      objectPath
    );

    const markedDeleted = await callRpc(
      supabaseUrl,
      serviceRoleKey,
      'pulse_card_mark_promotion_image_deleted',
      {
        p_promotion_id: promotionId,
        p_expected_object_path: objectPath,
      }
    );

    if (markedDeleted !== true) {
      throw new Error('SUPABASE_PROMOTION_IMAGE_CLEANUP_NOT_CONFIRMED');
    }

    deletedCount += 1;
  }

  return deletedCount;
}
