import { handleSchedule } from '@vercel/schedules';
import runPulseCardCleanup from './_lib/pulse-card-cleanup-service.js';
import runPulseCardPromotionImageCleanup from './_lib/pulse-card-promotion-image-cleanup-service.js';

export const POST = handleSchedule(async (metadata) => {
  console.log('Inicio de limpieza Pulse Card:', {
    schedule: metadata.name,
    executionId: metadata.executionId,
    scheduledAt: metadata.scheduledAt.toISOString(),
  });

  const deletedSessionsCount = await runPulseCardCleanup();

  console.log('Limpieza de sesiones completada:', {
    deletedCount: deletedSessionsCount,
  });

  const deletedPromotionImagesCount =
    await runPulseCardPromotionImageCleanup();

  console.log('Limpieza de imagenes promocionales completada:', {
    deletedCount: deletedPromotionImagesCount,
  });
});