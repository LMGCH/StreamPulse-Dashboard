
import React from 'react';
import emblemStreamPulse from '../assets/EmblemaStreamPulse-512.png';

function formatDate(value) {
  if (!value) return 'Fecha pendiente';

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return 'Fecha pendiente';

  return new Intl.DateTimeFormat('es-ES', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

  export default function FeaturedStreamerCard({
    featured,
    imageLoading = 'lazy',
    imageFit = 'cover',
  }) {
  if (!featured) return null;

  return (
    <div className="mt-5 mb-6 rounded-xl border border-purple-500/30 bg-purple-500/5">
      {featured.imageUrl && (
        <img
          src={featured.imageUrl}
          alt={`Imagen de ${featured.displayName || featured.twitchLogin}`}
          className={`block max-h-[520px] w-full ${
            imageFit === 'contain' ? 'object-contain' : 'object-cover'
          }`}
          loading={imageLoading}
        />
      )}

      <div className="p-6">
        <p className="text-xs font-semibold uppercase tracking-wider text-purple-300">
          Streamer de la semana
        </p>

        <div className="mt-4 flex items-center gap-4">
          {featured.profileImageUrl && (
            <img
              src={featured.profileImageUrl}
              alt={`Avatar de ${featured.displayName || featured.twitchLogin}`}
              className="h-14 w-14 shrink-0 rounded-full border border-purple-500/30 object-cover"
              loading="eager"
            />
          )}

            <div className="min-w-0">
            <h4 className="break-words text-2xl font-extrabold text-white">
              {featured.displayName || featured.twitchLogin}
            </h4>

            <p className="mt-1 text-sm text-zinc-400">
              @{featured.twitchLogin}
            </p>
          </div>

          <img
            src={emblemStreamPulse}
            alt="Emblema de StreamPulse"
            width={64}
            height={64}
            className="h-16 w-16 shrink-0 object-contain"
          />
        </div>

        <p className="mt-5 whitespace-pre-wrap break-words text-base leading-7 text-zinc-300">
          {featured.description}
        </p>

        <p className="mt-4 text-xs leading-5 text-zinc-500">
          Semana: {formatDate(featured.startDate)} – {formatDate(featured.endDate)}
        </p>

        <div className="mt-6 flex w-full">
        <a
          href={featured.channelUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-11 items-center justify-center rounded-lg bg-purple-600 px-5 py-3 text-sm font-semibold text-white"
        >
          ↗ Ver canal en Twitch
        </a>
        </div>
      </div>
    </div>
  );
}
