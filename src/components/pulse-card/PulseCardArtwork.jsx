
import React from 'react';
import streamPulseEmblem from '../../assets/EmblemaStreamPulse-512.png';

const THEMES = {
  pulse: {
    name: 'Pulse',
    accent: '#62DDF5',
    accentSoft: 'rgba(98, 221, 245, 0.18)',
    glow: 'rgba(34, 190, 255, 0.25)',
    background: '#071522',
    surface: 'rgba(13, 35, 52, 0.88)',
    contentSurface: 'rgba(13, 35, 52, 0.68)',
    border: 'rgba(98, 221, 245, 0.28)',
  },
  neon: {
    name: 'Neon',
    accent: '#D58BFF',
    accentSoft: 'rgba(213, 139, 255, 0.18)',
    glow: 'rgba(173, 70, 255, 0.28)',
    background: '#160D22',
    surface: 'rgba(39, 20, 54, 0.9)',
    contentSurface: 'rgba(39, 20, 54, 0.68)',
    border: 'rgba(213, 139, 255, 0.3)',
  },
  gold: {
    name: 'Gold',
    accent: '#E8C477',
    accentSoft: 'rgba(232, 196, 119, 0.16)',
    glow: 'rgba(214, 161, 67, 0.23)',
    background: '#17140F',
    surface: 'rgba(48, 39, 25, 0.9)',
    contentSurface: 'rgba(48, 39, 25, 0.68)',
    border: 'rgba(232, 196, 119, 0.3)',
  },
};

function Metric({ label, value, detail, theme, compact = false }) {
  return (
    <div
      className={`min-w-0 rounded-xl border p-3 ${
        compact ? 'space-y-1' : 'space-y-2'
      }`}
      style={{
        background: theme.surface,
        borderColor: theme.border,
      }}
    >
      <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-white/55">
        {label}
      </p>

      <p
        className={`break-words font-black tracking-tight ${
          compact ? 'text-xl' : 'text-2xl sm:text-3xl'
        }`}
        style={{ color: theme.accent }}
      >
        {value ?? '—'}
      </p>

      {detail && (
        <p className="text-[10px] leading-relaxed text-white/55">
          {detail}
        </p>
      )}
    </div>
  );
}

function CreatorIdentity({ user, theme, vertical }) {
  const avatar = user?.avatar;
  const displayName = user?.displayName || user?.login || 'Creador Twitch';

  return (
    <div
      className={`flex min-w-0 ${
        vertical
          ? 'flex-col items-start text-left'
          : 'items-center gap-4'
      }`}
    >
      <div
        className={`shrink-0 overflow-hidden rounded-2xl border p-1 ${
          vertical ? 'h-24 w-24' : 'h-20 w-20'
        }`}
        style={{
          borderColor: theme.border,
          background: theme.accentSoft,
          boxShadow: `0 0 32px ${theme.glow}`,
        }}
      >
        {avatar ? (
          <img
            src={avatar}
            alt={`Avatar de ${displayName}`}
            crossOrigin="anonymous"
            className="h-full w-full rounded-xl object-cover"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center rounded-xl bg-white/5">
            <span className="text-3xl font-black text-white/35">
              {(displayName[0] || '?').toUpperCase()}
            </span>
          </div>
        )}
      </div>

      <div className={`${vertical ? 'mt-4' : ''} min-w-0`}>
      <h2 className={`break-words font-black tracking-tight text-white ${
        vertical ? 'text-2xl' : 'text-2xl sm:text-3xl'
      }`}>
        {displayName}
      </h2>

      {user?.login && (
        <p className="mt-1 text-xs text-white/50">
          @{user.login}
        </p>
      )}
      </div>
    </div>
  );
}

function StatusLabel({ isLive, theme }) {
  return (
    <div
      className="inline-flex items-center gap-2 rounded-full border px-3 py-1.5"
      style={{
        borderColor: isLive ? 'rgba(248, 113, 113, 0.4)' : theme.border,
        background: isLive ? 'rgba(127, 29, 29, 0.25)' : theme.accentSoft,
      }}
    >
      <span
        className={`h-2 w-2 rounded-full ${isLive ? 'animate-pulse bg-red-400' : 'bg-white/40'}`}
      />
      <span className="text-[9px] font-black uppercase tracking-[0.2em] text-white">
        {isLive ? 'En directo' : 'Offline'}
      </span>
    </div>
  );
}

function BrandSignature({ compact = false }) {
  return (
    <div
      className={`flex items-center justify-between gap-3 ${
        compact ? 'min-w-0' : 'border-t border-white/10 pt-4'
      }`}
    >
      <div className="flex min-w-0 items-center gap-2">
        <img
          src={streamPulseEmblem}
          alt="Emblema StreamPulse"
          crossOrigin="anonymous"
          className="h-8 w-8 shrink-0 object-contain"
        />
        <div className="min-w-0">
          <p className="text-xs font-black tracking-[0.12em] text-white">
            STREAMPULSE
          </p>
          <p className="text-[8px] uppercase tracking-[0.18em] text-white/40">
            Gaming discovery
          </p>
        </div>
      </div>

      <span className="shrink-0 text-right text-[8px] font-semibold uppercase tracking-[0.15em] text-white/35">
        Creator edition
      </span>
    </div>
  );
}

export default function PulseCardArtwork({
  data,
  themeName = 'pulse',
  format = 'landscape',
  backgroundImage = null,
  overlayOpacity = 58,
  backgroundPositionX = 50,
  backgroundPositionY = 50,
  backgroundZoom = 115,
  backgroundAspectRatio = 1,
  publicUrl = '',
  qrDataUrl = '',
  editorialLabel = '',
  editorialMessage = '',
  composition = 'top',
}) {
  const theme = THEMES[themeName] || THEMES.pulse;
  const vertical = format === 'portrait';
  const safeComposition = [
    'top',
    'bottom',
    'top-left',
    'top-right',
    'bottom-left',
    'bottom-right',
  ].includes(composition)
    ? composition
    : 'top';

  const bottomComposition = safeComposition.startsWith('bottom');

  const sideBottomComposition =
    safeComposition === 'bottom-left' ||
    safeComposition === 'bottom-right';

  const identityOnRight = safeComposition.endsWith('right');

  const identityVertical = vertical;

  const mainLayoutClass = sideBottomComposition
    ? 'grid min-h-0 h-full grid-cols-2 items-end content-end gap-3'
    : 'flex min-h-0 h-full flex-col justify-between gap-3';

  const identityOrderClass = sideBottomComposition
    ? identityOnRight
      ? 'order-2'
      : 'order-1'
    : bottomComposition
      ? 'order-2'
      : 'order-1';

  const detailsOrderClass =
    identityOrderClass === 'order-1' ? 'order-2' : 'order-1';

    const identityAlignmentClass =
    sideBottomComposition
      ? identityOnRight
        ? 'justify-self-start'
        : 'self-start'
      : safeComposition.endsWith('left')
        ? 'self-start'
        : safeComposition.endsWith('right')
          ? 'self-end'
          : 'self-center';

  const user = data?.user || {};
  const isLive = data?.isLive === true;
  const live = data?.live || null;
  const mostViewed = data?.recentVideos?.mostViewed || null;

  const cardAspectRatio = vertical ? 9 / 16 : 16 / 9;

  const safeImageRatio =
    Number.isFinite(backgroundAspectRatio) && backgroundAspectRatio > 0
      ? backgroundAspectRatio
      : 1;

  const coverWidth =
    safeImageRatio >= cardAspectRatio
      ? (safeImageRatio / cardAspectRatio) * 100
      : 100;

  const coverHeight =
    safeImageRatio >= cardAspectRatio
      ? 100
      : (cardAspectRatio / safeImageRatio) * 100;

  const effectiveZoom =
    Math.min(200, Math.max(50, backgroundZoom)) / 100;

  const backgroundStyle = backgroundImage
    ? {
        backgroundImage: `linear-gradient(rgba(3, 8, 16, ${overlayOpacity / 100}), rgba(3, 8, 16, ${overlayOpacity / 100})), url("${backgroundImage}")`,
        backgroundPosition: `center, ${backgroundPositionX}% ${backgroundPositionY}%`,
        backgroundSize: `100% 100%, ${coverWidth * effectiveZoom}% ${coverHeight * effectiveZoom}%`,
        backgroundRepeat: 'no-repeat, no-repeat',
      }
    : {
        background: `
          radial-gradient(ellipse at 85% 12%, ${theme.glow}, transparent 42%),
          radial-gradient(ellipse at 5% 90%, ${theme.accentSoft}, transparent 40%),
          ${theme.background}
        `,
      };

  return (
    <article
      className={`relative isolate grid w-full overflow-hidden rounded-2xl border text-white ${
        vertical
          ? 'aspect-[9/16] grid-rows-[auto_1fr_auto] p-5 sm:p-7'
          : 'aspect-[16/9] grid-rows-[auto_minmax(0,1fr)_auto] p-4 sm:p-5'
      }`}
      style={{
        ...backgroundStyle,
        borderColor: theme.border,
        boxShadow: `0 24px 80px rgba(0,0,0,0.38), 0 0 42px ${theme.glow}`,
      }}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 opacity-60"
        style={{
          backgroundImage: `
            linear-gradient(rgba(255,255,255,0.035) 1px, transparent 1px),
            linear-gradient(90deg, rgba(255,255,255,0.035) 1px, transparent 1px)
          `,
          backgroundSize: '34px 34px',
          maskImage: 'linear-gradient(to bottom, black, transparent 90%)',
        }}
      />

      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-20 -top-20 -z-10 h-64 w-64 rounded-full blur-3xl"
        style={{ background: theme.glow }}
      />

      <header className="flex items-center justify-between gap-3">
        <div>
          <p
            className="text-[9px] font-black uppercase tracking-[0.3em]"
            style={{ color: theme.accent }}
          >
            STREAMPULSE · PULSE CARD
          </p>
          {editorialLabel && (
            <div
              className="mt-2 inline-flex items-center rounded-full border px-3 py-1.5 text-[10px] font-black uppercase tracking-[0.16em]"
              style={{
                color: theme.accent,
                borderColor: theme.accent,
                background: theme.surface,
              }}
            >
              {editorialLabel}
            </div>
          )}
        </div>

        <StatusLabel isLive={isLive} theme={theme} />
      </header>

      <div
        className={`${mainLayoutClass} ${
          vertical && !sideBottomComposition ? 'my-auto' : ''
        }`}
      >
      <div
        className={`min-w-0 ${identityOrderClass} ${identityAlignmentClass}`}
      >
        <CreatorIdentity
          user={user}
          theme={theme}
          vertical={identityVertical}
        />
      </div>

      <div className={`min-w-0 ${vertical ? 'space-y-2' : 'space-y-3'} ${detailsOrderClass}`}>
        {isLive ? (
          <>
            <div className={`grid ${vertical ? 'grid-cols-1' : 'grid-cols-2'} gap-2`}>
              <Metric
                label="Espectadores"
                value={live?.viewers ?? '—'}
                detail="Audiencia actual"
                theme={theme}
                compact={vertical}
              />

              <Metric
                label="Categoría"
                value={live?.gameName || 'No disponible'}
                detail="Categoría actual"
                theme={theme}
                compact={vertical}
              />
            </div>

            <div
            className="flex flex-col justify-center rounded-2xl border p-4"
            style={{
              background: theme.contentSurface,
              borderColor: theme.border,
            }}
            >
            <span
              className="mb-2 text-[10px] font-black uppercase tracking-[0.16em]"
              style={{ color: theme.accent }}
            >
              Tu mensaje
            </span>

            <p className="text-sm font-semibold leading-relaxed text-white">
              {editorialMessage ||
                'Comparte qué tipo de contenido haces y qué encontrará la comunidad en tu canal.'}
            </p>
            </div>
          </>
      ) : (
        <div className="space-y-3">
          {mostViewed && (
            <div
              className="rounded-xl border p-3"
              style={{
                background: theme.contentSurface,
                borderColor: theme.border,
              }}
            >
              <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-white/45">
                Actividad reciente
              </p>

              <p className="mt-2 line-clamp-3 break-words text-sm font-bold leading-relaxed text-white">
                {mostViewed.title}
              </p>

              <p className="mt-2 text-xs" style={{ color: theme.accent }}>
                {mostViewed.viewCount} visualizaciones acumuladas
              </p>

              {mostViewed.publishedAt && (
                <p className="mt-1 text-[10px] text-white/45">
                  Publicado:{' '}
                  {new Date(mostViewed.publishedAt).toLocaleDateString('es-ES')}
                </p>
              )}
            </div>
          )}

          <div
            className="flex flex-col justify-center rounded-2xl border p-3"
            style={{
              background: theme.contentSurface,
              borderColor: theme.border,
            }}
          >
            <span
              className="mb-2 text-[10px] font-black uppercase tracking-[0.16em]"
              style={{ color: theme.accent }}
            >
              Tu mensaje
            </span>

            <p className="text-sm font-semibold leading-relaxed text-white">
              {editorialMessage || 'Una experiencia de gaming para descubrir.'}
            </p>
          </div>
        </div>
      )}
      </div>
      </div>

      <footer
      className={
        vertical
          ? 'mt-auto shrink-0 space-y-3'
          : 'mt-auto shrink-0 flex items-center justify-between gap-3 border-t border-white/10 pt-3'
      }
      >
      {vertical ? (
        <>
          {publicUrl && (
            <div className="flex min-w-0 items-center justify-between gap-3">
              <p className="min-w-0 break-all text-[9px] text-white/55">
                {publicUrl}
              </p>

              {qrDataUrl && (
                <img
                  src={qrDataUrl}
                  alt="Código QR de la vitrina StreamPulse"
                  crossOrigin="anonymous"
                  className="h-12 w-12 shrink-0 rounded-md bg-white p-1"
                />
              )}
            </div>
          )}

          <BrandSignature />
        </>
      ) : (
        <>
          <div className="flex min-w-0 flex-1 items-center gap-2">
            {publicUrl && (
              <p className="min-w-0 break-all text-[8px] text-white/55">
                {publicUrl}
              </p>
            )}

            {qrDataUrl && (
              <img
                src={qrDataUrl}
                alt="Código QR de la vitrina StreamPulse"
                crossOrigin="anonymous"
                className="h-10 w-10 shrink-0 rounded-md bg-white p-1"
              />
            )}
          </div>

          <BrandSignature compact />
        </>
      )}
      </footer>
    </article>
  );
}
