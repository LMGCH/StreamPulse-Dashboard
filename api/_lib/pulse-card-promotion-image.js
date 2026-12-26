
import sharp from 'sharp';

const MAX_INPUT_BYTES = 5 * 1024 * 1024;
const MAX_OUTPUT_BYTES = 2 * 1024 * 1024;
const MAX_PIXELS = 16_000_000;
const MAX_DIMENSION = 6000;
const MIN_SCALE = 0.5;
const MAX_ATTEMPTS = 7;

function decodePngDataUrl(value) {
  if (typeof value !== 'string') {
    throw new Error('La imagen no es válida.');
  }

  const match = value.match(
    /^data:image\/png;base64,([A-Za-z0-9+/]+={0,2})$/
  );

  if (!match) {
    throw new Error('La imagen debe estar en formato PNG.');
  }

  const base64 = match[1];
  const estimatedBytes = Math.floor((base64.length * 3) / 4);

  if (estimatedBytes > MAX_INPUT_BYTES) {
    throw new Error('La imagen supera el tamaño máximo permitido.');
  }

  const buffer = Buffer.from(base64, 'base64');

  if (
    buffer.length === 0 ||
    buffer.length > MAX_INPUT_BYTES ||
    buffer.toString('base64') !== base64
  ) {
    throw new Error('El contenido de la imagen no es válido.');
  }

  return buffer;
}

export async function processPulseCardPromotionImage(dataUrl) {
  const input = decodePngDataUrl(dataUrl);

  const metadata = await sharp(input, {
    limitInputPixels: MAX_PIXELS,
    animated: false,
  }).metadata();

  if (
    metadata.format !== 'png' ||
    !metadata.width ||
    !metadata.height ||
    metadata.width > MAX_DIMENSION ||
    metadata.height > MAX_DIMENSION ||
    metadata.width * metadata.height > MAX_PIXELS
  ) {
    throw new Error('Las dimensiones o el formato de la imagen no son válidos.');
  }

  let width = metadata.width;
  let height = metadata.height;

  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
    const output = await sharp(input, {
      limitInputPixels: MAX_PIXELS,
      animated: false,
    })
      .resize({
        width,
        height,
        fit: 'inside',
        withoutEnlargement: true,
      })
      .png({
        compressionLevel: 9,
        adaptiveFiltering: true,
        palette: true,
        quality: 90,
        effort: 10,
      })
      .toBuffer();

    if (output.length <= MAX_OUTPUT_BYTES) {
      return {
        buffer: output,
        contentType: 'image/png',
        extension: 'png',
        size: output.length,
        width,
        height,
      };
    }

    width = Math.floor(width * 0.85);
    height = Math.floor(height * 0.85);

    if (
      width < metadata.width * MIN_SCALE ||
      height < metadata.height * MIN_SCALE
    ) {
      break;
    }
  }

  throw new Error(
    'No se ha podido optimizar la tarjeta al tamaño máximo de 2 MiB.'
  );
}
