
import sharp from 'sharp';
import { createHash } from 'node:crypto';

const MAX_OUTPUT_BYTES = 2 * 1024 * 1024;
const MAX_PIXELS = 16_000_000;
const MAX_DIMENSION = 6000;

const JPEG_QUALITIES = [86, 78, 70, 62];
const MAX_RESIZE_ATTEMPTS = 6;
const RESIZE_FACTOR = 0.85;

function getOutputFormat(metadata) {
  if (metadata.format === 'jpeg') {
    return 'jpeg';
  }

  if (metadata.hasAlpha) {
    return 'png';
  }

  return 'jpeg';
}

function getOutputInfo(format) {
  return format === 'jpeg'
    ? {
        contentType: 'image/jpeg',
        extension: 'jpg',
      }
    : {
        contentType: 'image/png',
        extension: 'png',
      };
}

async function renderImage(buffer, format, width, height, quality) {
  let pipeline = sharp(buffer, {
    failOn: 'error',
    limitInputPixels: MAX_PIXELS,
    pages: 1,
    sequentialRead: true,
  }).rotate();

  if (width && height) {
    pipeline = pipeline.resize({
      width,
      height,
      fit: 'inside',
      withoutEnlargement: true,
    });
  }

  if (format === 'jpeg') {
    pipeline = pipeline.jpeg({
      quality,
      mozjpeg: true,
    });
  } else {
    pipeline = pipeline.png({
      compressionLevel: 9,
      effort: 10,
    });
  }

  return pipeline.toBuffer();
}

/*
 * Decodifica realmente la imagen y crea un archivo nuevo.
 * Admite JPEG, PNG y WebP estáticos.
 * Conserva la transparencia cuando la imagen la necesita.
 * Adapta compresión y dimensiones al límite de salida.
 */
export async function sanitizeImage(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    throw new Error('Imagen vacía o inválida.');
  }

  const image = sharp(buffer, {
    failOn: 'error',
    limitInputPixels: MAX_PIXELS,
    pages: 1,
    sequentialRead: true,
  });

  const metadata = await image.metadata();

  if (
    !['jpeg', 'png', 'webp'].includes(metadata.format) ||
    !Number.isInteger(metadata.width) ||
    !Number.isInteger(metadata.height) ||
    metadata.width < 1 ||
    metadata.height < 1 ||
    metadata.width > MAX_DIMENSION ||
    metadata.height > MAX_DIMENSION ||
    metadata.width * metadata.height > MAX_PIXELS ||
    (metadata.pages ?? 1) !== 1
  ) {
    throw new Error('Formato o dimensiones no permitidos.');
  }

  const format = getOutputFormat(metadata);
  const output = getOutputInfo(format);

  let result = null;

  for (let attempt = 0; attempt < MAX_RESIZE_ATTEMPTS; attempt += 1) {
    const scale = Math.pow(RESIZE_FACTOR, attempt);

    const width = Math.max(
      1,
      Math.round(metadata.width * scale)
    );

    const height = Math.max(
      1,
      Math.round(metadata.height * scale)
    );

    if (format === 'jpeg') {
      for (const quality of JPEG_QUALITIES) {
        result = await renderImage(
          buffer,
          format,
          width,
          height,
          quality
        );

        if (result.length > 0 && result.length <= MAX_OUTPUT_BYTES) {
          break;
        }
      }
    } else {
      result = await renderImage(
        buffer,
        format,
        width,
        height,
        100
      );
    }

    if (result?.length > 0 && result.length <= MAX_OUTPUT_BYTES) {
      break;
    }
  }

  if (!result?.length || result.length > MAX_OUTPUT_BYTES) {
    throw new Error('SANITIZED_IMAGE_TOO_LARGE');
  }

  const sha256 = createHash('sha256')
    .update(result)
    .digest('hex');

  return {
    buffer: result,
    contentType: output.contentType,
    extension: output.extension,
    sha256,
  };
}

