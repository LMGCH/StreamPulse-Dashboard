import React, { useEffect, useRef, useState } from 'react';
import { toPng } from 'html-to-image';
import QRCode from 'qrcode';
import PulseCardArtwork from './PulseCardArtwork';

const THEMES = [
  { id: 'pulse', name: 'Pulse' },
  { id: 'neon', name: 'Neon' },
  { id: 'gold', name: 'Gold' },
];

const EDITORIAL_MESSAGES = {
  community: 'Una comunidad donde compartir buenos momentos.',
  'good-vibes': 'Gaming, cercanía y buen ambiente en cada directo.',
  tips: 'Consejos, trucos y experiencias para disfrutar del gaming.',
  collaboration: 'Un espacio abierto a la colaboración y la comunidad.',
};

const MAX_PROMOTION_IMAGE_BYTES = 3 * 1024 * 1024;
const MAX_PROMOTION_IMAGE_ATTEMPTS = 7;

function optimizePromotionPng(dataUrl) {
  return new Promise((resolve, reject) => {
    const image = new Image();

    image.onload = async () => {
      try {
        let scale = 1;

        for (
          let attempt = 0;
          attempt < MAX_PROMOTION_IMAGE_ATTEMPTS;
          attempt += 1
        ) {
          const canvas = document.createElement('canvas');

          canvas.width = Math.max(
            1,
            Math.floor(image.naturalWidth * scale)
          );

          canvas.height = Math.max(
            1,
            Math.floor(image.naturalHeight * scale)
          );

          const context = canvas.getContext('2d');

          if (!context) {
            throw new Error('No se pudo preparar la imagen para el envío.');
          }

          context.drawImage(
            image,
            0,
            0,
            canvas.width,
            canvas.height
          );

          const blob = await new Promise((resolveBlob) => {
            canvas.toBlob(resolveBlob, 'image/png');
          });

          if (!blob) {
            throw new Error('No se pudo optimizar la imagen de la tarjeta.');
          }

          if (blob.size <= MAX_PROMOTION_IMAGE_BYTES) {
            const reader = new FileReader();

            reader.onload = () => {
              if (typeof reader.result !== 'string') {
                reject(new Error('No se pudo preparar la imagen para el envío.'));
                return;
              }

              resolve(reader.result);
            };

            reader.onerror = () => {
              reject(new Error('No se pudo leer la imagen optimizada.'));
            };

            reader.readAsDataURL(blob);
            return;
          }

          scale *= 0.85;
        }

        reject(
          new Error('No se ha podido reducir la imagen al tamaño necesario para enviarla.')
        );
      } catch (error) {
        reject(error);
      }
    };

    image.onerror = () => {
      reject(new Error('No se pudo interpretar la imagen de la tarjeta.'));
    };

    image.src = dataUrl;
  });
}

export default function PulseCardStudio({ creator, studioMode = 'personal' }) {
  const artworkRef = useRef(null);

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [themeName, setThemeName] = useState('pulse');
  const [format, setFormat] = useState('portrait');
  const [backgroundImage, setBackgroundImage] = useState(null);
  const [overlayOpacity, setOverlayOpacity] = useState(58);
  const [backgroundPositionX, setBackgroundPositionX] = useState(50);
  const [backgroundPositionY, setBackgroundPositionY] = useState(50);
  const [backgroundZoom, setBackgroundZoom] = useState(115);
  const [backgroundAspectRatio, setBackgroundAspectRatio] = useState(1);
  const [composition, setComposition] = useState('top');
  const [messageType, setMessageType] = useState('custom');
  const [customMessage, setCustomMessage] = useState('');

  const [qrDataUrl, setQrDataUrl] = useState('');
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState('');
  const [submittingPromotion, setSubmittingPromotion] = useState(false);
  const [promotionSubmitted, setPromotionSubmitted] = useState(false);
  const [promotionError, setPromotionError] = useState('');
  const [promotionId, setPromotionId] = useState('');
  const [promotionOperationId, setPromotionOperationId] = useState(null);

  const editorialMessage =
    messageType === 'custom'
      ? customMessage.trim()
      : EDITORIAL_MESSAGES[messageType] || '';

  const publicUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/pulse-card`
      : '';

  // Consulta de datos reales del canal autenticado.
  async function loadCreatorData(signal) {
    setLoading(true);
    setError('');

    try {
      const response = await fetch('/api/twitch?action=pulse-card', {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          'Content-Type': 'application/json',
        },
        body: '{}',
        cache: 'no-store',
        signal,
      });

      const result = await response.json().catch(() => null);

      if (!response.ok) {
        if (response.status === 401) {
          throw new Error(
            'Tu sesión ha caducado. Vuelve a conectar tu canal.'
          );
        }

        throw new Error(
          result?.error ||
          'No se pudieron consultar los datos de Twitch.'
        );
      }

      if (
        result?.status !== 'ok' ||
        !result.data ||
        typeof result.data !== 'object' ||
        !result.data.user ||
        typeof result.data.user !== 'object'
      ) {
        throw new Error(
          'La respuesta de Twitch no tiene un formato válido.'
        );
      }

      setData(result.data);
    } catch (requestError) {
      if (requestError.name === 'AbortError') return;

      setError(
        requestError.message ||
        'No se pudieron cargar los datos del canal.'
      );
    } finally {
      if (!signal?.aborted) {
        setLoading(false);
      }
    }
  }

  useEffect(() => {
    const controller = new AbortController();

    loadCreatorData(controller.signal);

    return () => controller.abort();
  }, []);

  // Generación del QR a partir de la URL pública.
  useEffect(() => {
    let cancelled = false;

    async function generateQr() {
      if (!publicUrl) return;

      try {
        const result = await QRCode.toDataURL(publicUrl, {
          width: 320,
          margin: 2,
          errorCorrectionLevel: 'H',
          color: {
            dark: '#101827',
            light: '#FFFFFF',
          },
        });

        if (!cancelled) {
          setQrDataUrl(result);
        }
      } catch {
        if (!cancelled) {
          setQrDataUrl('');
        }
      }
    }

    generateQr();

    return () => {
      cancelled = true;
    };
  }, [publicUrl]);

  // Carga de una imagen local como fondo.
  function handleBackgroundUpload(event) {
    const file = event.target.files?.[0];

    if (!file) return;

    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setExportError('Selecciona una imagen JPG, PNG o WebP.');
      event.target.value = '';
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setExportError('La imagen no puede superar los 5 MB.');
      event.target.value = '';
      return;
    }

    const reader = new FileReader();

    reader.onload = () => {
      if (typeof reader.result !== 'string') return;

      const image = new Image();

      image.onload = () => {
        setBackgroundImage(reader.result);
        setBackgroundAspectRatio(
          image.naturalWidth / image.naturalHeight
        );
        setExportError('');
      };

      image.onerror = () => {
        setExportError('No se pudo interpretar la imagen seleccionada.');
      };

      image.src = reader.result;
    };

    reader.onerror = () => {
      setExportError('No se pudo leer la imagen seleccionada.');
    };

    reader.readAsDataURL(file);
    event.target.value = '';
  }

  function resetBackground() {
    setBackgroundImage(null);
    setOverlayOpacity(58);
    setBackgroundPositionX(50);
    setBackgroundPositionY(50);
    setBackgroundZoom(115);
    setBackgroundAspectRatio(1);
  }

  async function handlePromotionSubmit() {
    if (
      !artworkRef.current ||
      !data ||
      submittingPromotion ||
      promotionSubmitted
    ) {
      return;
    }

    setSubmittingPromotion(true);
    setPromotionError('');
    setExportError('');

    try {
      const originalImageDataUrl = await toPng(artworkRef.current, {
        cacheBust: true,
        pixelRatio: 1.5,
        backgroundColor: '#071522',
      });

      const imageDataUrl = await optimizePromotionPng(
        originalImageDataUrl
      );

      const operationId = promotionOperationId || crypto.randomUUID();

      setPromotionOperationId(operationId);

      const response = await fetch('/api/pulse-card/promotion-submit', {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          operationId,
          theme: themeName,
          imageDataUrl,
        }),
        cache: 'no-store',
      });

      const result = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(
          result?.error ||
          'No se ha podido enviar la tarjeta a revisión.'
        );
      }

      if (
        !['received', 'already_received'].includes(result?.status) ||
        typeof result.promotionId !== 'string' ||
        result.reviewStatus !== 'review'
      ) {
        throw new Error('La respuesta del servidor no es válida.');
      }

      setPromotionId(result.promotionId);
      setFormat('landscape');
      setPromotionSubmitted(true);
    } catch (submitError) {
      setPromotionError(
        submitError.message ||
        'No se ha podido enviar la tarjeta. Puedes intentarlo de nuevo.'
      );
    } finally {
      setSubmittingPromotion(false);
    }
  }

  // Exportación de la composición visible.
  async function handleExport() {
    if (!artworkRef.current || !data || exporting) return;

    setExporting(true);
    setExportError('');

    try {
      const imageUrl = await toPng(artworkRef.current, {
        cacheBust: true,
        pixelRatio: 3,
        backgroundColor: '#071522',
      });

      const link = document.createElement('a');
      const login = data.user.login || 'creador';

      link.download = `pulse-card-${login}.png`;
      link.href = imageUrl;
      link.click();
    } catch {
      setExportError(
        'No se pudo exportar la tarjeta. Comprueba que las imágenes se han cargado correctamente e inténtalo de nuevo.'
      );
    } finally {
      setExporting(false);
    }
  }

  function shareOnX() {
    const text = encodeURIComponent(
      'Mi actividad en Twitch, en una Pulse Card de StreamPulse.'
    );

    const url = encodeURIComponent(publicUrl);

    window.open(
      `https://twitter.com/intent/tweet?text=${text}&url=${url}`,
      '_blank',
      'noopener,noreferrer'
    );
  }

  const creatorName =
    data?.user?.displayName ||
    data?.user?.login ||
    creator?.displayName ||
    creator?.login ||
    'Creador';

    return (
        <section className="mx-auto w-full max-w-[1500px] space-y-6">
          <header className="space-y-2">
            <p className="text-xs font-bold uppercase tracking-[0.25em] text-cyan-300">
              STREAMPULSE · CREATOR STUDIO
            </p>

            <h1 className="text-3xl font-black tracking-tight text-white sm:text-4xl">
              Diseña tu Pulse Card
            </h1>

            <p className="text-sm leading-6 text-zinc-400">
              Personaliza la presentación de tu canal, revisa el resultado
              y descarga tu tarjeta.
            </p>

            <p className="text-sm text-zinc-300">
              Canal conectado: <strong>{creatorName}</strong>
            </p>
          </header>

          {loading && (
            <div className="rounded-2xl border border-zinc-800 bg-darkCard p-6">
              <p className="text-sm text-zinc-300">
                Consultando los datos actuales de Twitch...
              </p>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="space-y-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-5"
            >
              <p className="text-sm text-amber-200">{error}</p>

              <button
                type="button"
                onClick={() => loadCreatorData()}
                className="rounded-lg border border-amber-400/40 px-4 py-2 text-sm font-semibold text-amber-100 hover:bg-amber-400/10"
              >
                Reintentar consulta
              </button>
            </div>
          )}

          {data && (
            <div className="grid min-w-0 gap-6 lg:grid-cols-[320px_minmax(0,1fr)]">
              {/* Controles de diseño */}
              <aside className="h-fit space-y-6 rounded-2xl border border-zinc-800 bg-darkCard p-5">
                <fieldset
                disabled={studioMode === 'promotion' && submittingPromotion}
                className="space-y-6 disabled:pointer-events-none disabled:opacity-50"
                >
                {studioMode === 'promotion' && !promotionSubmitted ? (
                  <div className="space-y-2">
                    <p className="text-sm font-medium text-slate-300">Formato</p>
                    <div className="rounded-xl border border-cyan-500/30 bg-cyan-500/10 px-4 py-3">
                      <p className="font-medium text-cyan-300">Vertical</p>
                      <p className="mt-1 text-xs text-slate-400">
                        Formato destinado a la propuesta para StreamPulse.
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <p className="text-sm font-medium text-slate-300">Formato personal</p>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setFormat('portrait')}
                        className={`rounded-xl border px-3 py-3 text-sm font-medium transition ${
                          format === 'portrait'
                            ? 'border-cyan-400 bg-cyan-500/15 text-cyan-300'
                            : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-500'
                        }`}
                      >
                        Vertical
                      </button>

                      <button
                        type="button"
                        onClick={() => setFormat('landscape')}
                        className={`rounded-xl border px-3 py-3 text-sm font-medium transition ${
                          format === 'landscape'
                            ? 'border-cyan-400 bg-cyan-500/15 text-cyan-300'
                            : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-500'
                        }`}
                      >
                        Horizontal
                      </button>
                    </div>
                  </div>
                )}

                <div className="space-y-3">
                  <p className="text-sm font-medium text-slate-300">Atmósfera</p>

                  <div className="grid grid-cols-3 gap-2">
                    {THEMES.map((theme) => (
                      <button
                        key={theme.id}
                        type="button"
                        onClick={() => setThemeName(theme.id)}
                        className={`rounded-xl border px-3 py-3 text-sm font-medium transition ${
                          themeName === theme.id
                            ? 'border-cyan-400 bg-cyan-500/15 text-cyan-300'
                            : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-500'
                        }`}
                      >
                        {theme.name}
                      </button>
                    ))}
                  </div>
                </div>
                </fieldset>


            <fieldset
              disabled={studioMode === 'promotion' && submittingPromotion}
              className="space-y-3 disabled:pointer-events-none disabled:opacity-50"
            >
              <div className="space-y-3">
                <h2 className="text-sm font-bold uppercase tracking-wider text-white">
                  Composición
                </h2>

                <label
                  htmlFor="pulse-composition"
                  className="block text-xs text-zinc-400"
                >
                  Distribución de los elementos
                </label>

                <select
                  id="pulse-composition"
                  value={composition}
                  onChange={(event) => setComposition(event.target.value)}
                  className="w-full rounded-xl border border-zinc-700 bg-[#111827] p-3 text-sm text-white"
                >
                <option value="top">Identidad arriba centrada</option>
                <option value="bottom">Identidad abajo centrada</option>
                <option value="top-left">Identidad arriba a la izquierda</option>
                <option value="top-right">Identidad arriba a la derecha</option>
                <option value="bottom-left">Identidad abajo a la izquierda</option>
                <option value="bottom-right">Identidad abajo a la derecha</option>
                </select>
              </div>

              <div className="space-y-3">
                <h2 className="text-sm font-bold uppercase tracking-wider text-white">
                  Tu mensaje
                </h2>

                <p className="text-xs leading-5 text-zinc-400">
                  Elige una propuesta o escribe algo que represente tu canal.
                  Aparecerá en la tarjeta tanto si estás en directo como si estás offline.
                </p>

                <select
                  value={messageType}
                  onChange={(event) => setMessageType(event.target.value)}
                  className="w-full rounded-xl border border-zinc-700 bg-[#111827] p-3 text-sm text-white"
                >
                  <option value="custom">Mensaje personalizado</option>
                  <option value="community">Comunidad</option>
                  <option value="good-vibes">Buen ambiente</option>
                  <option value="tips">Consejos y experiencias</option>
                  <option value="collaboration">Colaboración</option>
                </select>

                {messageType === 'custom' && (
                  <>
                    <textarea
                      value={customMessage}
                      onChange={(event) =>
                        setCustomMessage(event.target.value.slice(0, 120))
                      }
                      maxLength={120}
                      rows={3}
                      placeholder="Cuenta qué tipo de contenido haces o qué encontrará la comunidad en tu canal..."
                      className="w-full resize-y rounded-xl border border-zinc-700 bg-[#111827] p-3 text-sm leading-5 text-white placeholder:text-zinc-500"
                    />

                    <p className="text-right text-[10px] text-zinc-500">
                      {customMessage.length}/120 caracteres
                    </p>
                  </>
                )}
              </div>
            </fieldset>

            <fieldset
              disabled={studioMode === 'promotion' && submittingPromotion}
              className="space-y-3 disabled:pointer-events-none disabled:opacity-50"
              >
              <legend className="text-sm font-bold uppercase tracking-wider text-white">
                Fondo personalizado
              </legend>

              <label className="block cursor-pointer rounded-xl border border-dashed border-zinc-600 p-4 text-center text-sm text-zinc-300 transition hover:border-cyan-400 hover:bg-zinc-800/60">
                <span className="font-semibold">
                  Seleccionar imagen
                </span>
                <span className="mt-1 block text-xs text-zinc-500">
                  JPG, PNG o WebP · Máximo 5 MB
                </span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleBackgroundUpload}
                  className="sr-only"
                />
              </label>

              {backgroundImage && (
                <button
                  type="button"
                  onClick={resetBackground}
                  className="text-xs font-semibold text-zinc-400 underline underline-offset-4 hover:text-white"
                >
                  Restaurar fondo original
                </button>
              )}
            </fieldset>

            <fieldset
              disabled={studioMode === 'promotion' && submittingPromotion}
              className="space-y-3 disabled:pointer-events-none disabled:opacity-50"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <label
                    htmlFor="pulse-overlay"
                    className="text-sm font-semibold text-white"
                  >
                    Oscurecimiento
                  </label>

                  <span className="text-xs tabular-nums text-zinc-400">
                    {overlayOpacity}%
                  </span>
                </div>

                <input
                  id="pulse-overlay"
                  type="range"
                  min="0"
                  max="100"
                  step="1"
                  value={overlayOpacity}
                  onChange={(event) =>
                    setOverlayOpacity(Number(event.target.value))
                  }
                  disabled={!backgroundImage}
                  className="w-full accent-cyan-400 disabled:opacity-40"
                />
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <label
                    htmlFor="pulse-background-zoom"
                    className="text-sm font-semibold text-white"
                  >
                    Ampliación
                  </label>

                  <span className="text-xs tabular-nums text-zinc-400">
                    {backgroundZoom}%
                  </span>
                </div>

                <input
                  id="pulse-background-zoom"
                  type="range"
                  min="50"
                  max="200"
                  step="5"
                  value={backgroundZoom}
                  onChange={(event) =>
                    setBackgroundZoom(Number(event.target.value))
                  }
                  disabled={!backgroundImage}
                  className="w-full accent-cyan-400 disabled:opacity-40"
                />

                <div className="flex justify-between text-[10px] text-zinc-500">
                  <span>Alejar</span>
                  <span>Acercar</span>
                </div>
              </div>

              <div className="space-y-4">
                <h3 className="text-sm font-semibold text-white">
                  Encuadre del fondo
                </h3>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="pulse-position-x"
                      className="text-xs text-zinc-300"
                    >
                      Horizontal
                    </label>
                    <span className="text-xs tabular-nums text-zinc-400">
                      {backgroundPositionX}%
                    </span>
                  </div>

                  <input
                    id="pulse-position-x"
                    type="range"
                    min="0"
                    max="100"
                    step="1"
                    value={backgroundPositionX}
                    onChange={(event) =>
                      setBackgroundPositionX(Number(event.target.value))
                    }
                    disabled={!backgroundImage}
                    className="w-full accent-cyan-400 disabled:opacity-40"
                  />

                  <div className="flex justify-between text-[10px] text-zinc-500">
                    <span>Izquierda</span>
                    <span>Centro</span>
                    <span>Derecha</span>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="pulse-position-y"
                      className="text-xs text-zinc-300"
                    >
                      Vertical
                    </label>
                    <span className="text-xs tabular-nums text-zinc-400">
                      {backgroundPositionY}%
                    </span>
                  </div>

                  <input
                    id="pulse-position-y"
                    type="range"
                    min="0"
                    max="100"
                    step="1"
                    value={backgroundPositionY}
                    onChange={(event) =>
                      setBackgroundPositionY(Number(event.target.value))
                    }
                    disabled={!backgroundImage}
                    className="w-full accent-cyan-400 disabled:opacity-40"
                  />

                  <div className="flex justify-between text-[10px] text-zinc-500">
                    <span>Arriba</span>
                    <span>Centro</span>
                    <span>Abajo</span>
                  </div>
                </div>
              </div>
            </fieldset>

            <div className="border-t border-zinc-800 pt-5">
              {studioMode === 'promotion' && !promotionSubmitted ? (
                <div className="space-y-3">
                  <button
                    type="button"
                    onClick={handlePromotionSubmit}
                    disabled={
                      submittingPromotion ||
                      !qrDataUrl ||
                      !data
                    }
                    className="w-full rounded-xl bg-cyan-500 px-4 py-3 font-bold text-slate-950 transition hover:bg-cyan-300 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {submittingPromotion
                      ? 'Enviando tarjeta...'
                      : 'Enviar tarjeta a revisión'}
                  </button>

                  {promotionError && (
                    <p
                      role="alert"
                      className="mt-3 text-xs leading-5 text-amber-300"
                    >
                      {promotionError}
                    </p>
                  )}
                </div>
              ) : (
                <>
                  {studioMode === 'promotion' && promotionSubmitted && (
                    <div className="mb-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4">
                      <p className="font-semibold text-emerald-300">
                        Tarjeta enviada a revisión
                      </p>
                      <p className="mt-1 text-sm leading-5 text-slate-300">
                        Tu tarjeta vertical ha quedado registrada y no se modificará.
                        Ya puedes preparar y descargar tu tarjeta horizontal para
                        uso personal.
                      </p>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={handleExport}
                    disabled={exporting || !qrDataUrl}
                    className="w-full rounded-xl bg-cyan-500 px-4 py-3 font-bold text-slate-950 transition hover:bg-cyan-300 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {exporting ? 'Preparando PNG...' : 'Descargar tarjeta PNG'}
                  </button>

                  <button
                    type="button"
                    onClick={shareOnX}
                    disabled={!publicUrl}
                    className="mt-2 w-full rounded-xl border border-zinc-700 px-4 py-3 text-sm font-semibold text-zinc-200 transition hover:bg-zinc-800 disabled:opacity-40"
                  >
                    Compartir en X
                  </button>
                </>
              )}

              {promotionError && studioMode === 'promotion' && promotionSubmitted && (
                <p
                  role="alert"
                  className="mt-3 text-xs leading-5 text-amber-300"
                >
                  {promotionError}
                </p>
              )}

              {exportError && (
                <p
                  role="alert"
                  className="mt-3 text-xs leading-5 text-amber-300"
                >
                  {exportError}
                </p>
              )}
            </div>
          </aside>

          {/* Vista previa */}
          <div className="min-w-0 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold uppercase tracking-wider text-white">
                Vista previa
              </h2>

              <span className="text-xs text-zinc-500">
                {format === 'landscape'
                  ? '16:9 · Horizontal'
                  : '9:16 · Vertical'}
              </span>
            </div>

            <div className="flex min-h-[420px] min-w-0 items-center justify-center overflow-hidden rounded-2xl border border-zinc-800 bg-[#090D15] p-3 sm:p-6">
              <div
                className={`w-full ${
                  format === 'landscape'
                    ? 'max-w-[1000px]'
                    : 'max-w-[440px]'
                }`}
              >
                <div ref={artworkRef}>
                  <PulseCardArtwork
                    data={data}
                    themeName={themeName}
                    format={format}
                    backgroundImage={backgroundImage}
                    overlayOpacity={overlayOpacity}
                    backgroundPositionX={backgroundPositionX}
                    backgroundPositionY={backgroundPositionY}
                    backgroundZoom={backgroundZoom}
                    backgroundAspectRatio={backgroundAspectRatio}
                    publicUrl={publicUrl}
                    qrDataUrl={qrDataUrl}
                    editorialMessage={editorialMessage}
                    composition={composition}
                  />
                </div>
              </div>
            </div>

            <p className="text-xs leading-5 text-zinc-500">
              La tarjeta utiliza los datos recibidos de Twitch.
              El sello StreamPulse, la dirección pública y el QR
              forman parte permanente de la composición.
            </p>
          </div>
        </div>
      )}
    </section>
  );
}
