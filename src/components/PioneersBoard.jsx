
import { useEffect, useState } from 'react';

import emblemStreamPulse from '../assets/EmblemaStreamPulse-512.png';

import streamerWeekPromo00 from '../assets/streamer-de-la-semana-00.webp';
import streamerWeekPromo01 from '../assets/streamer-de-la-semana-01.webp';
import streamerWeekPromo02 from '../assets/streamer-de-la-semana-02.webp';
import streamerWeekPromo03 from '../assets/streamer-de-la-semana-03.webp';
import streamerWeekPromo04 from '../assets/streamer-de-la-semana-04.webp';

const STREAMER_WEEK_PROMOS = [
  streamerWeekPromo00,
  streamerWeekPromo01,
  streamerWeekPromo02,
  streamerWeekPromo03,
  streamerWeekPromo04,
];

const BOARD_SIZE = 12;

function formatDate(dateString) {
  if (!dateString) {
    return null;
  }

  const date = new Date(`${dateString}T12:00:00`);

  if (Number.isNaN(date.getTime())) {
    return null;
  }

  return new Intl.DateTimeFormat('es-ES', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
}

function PioneerCard({ streamer }) {
  if (!streamer) {
    return null;
  }

  const startDate = formatDate(streamer.startDate);
  const endDate = formatDate(streamer.endDate);

  return (
    <article className="overflow-hidden rounded-2xl border border-zinc-800 bg-darkCard">
      {streamer.imageUrl ? (
        <img
          src={streamer.imageUrl}
          alt={`Ficha de ${streamer.displayName || streamer.twitchLogin}`}
          loading="lazy"
          className="aspect-[4/3] w-full object-cover"
        />
      ) : (
        <div className="flex aspect-[4/3] items-center justify-center bg-zinc-900 text-sm text-zinc-500">
          Imagen no disponible
        </div>
      )}

      <div className="space-y-3 p-4">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-twitch">
            Streamer de la Semana
          </span>

          <h3 className="mt-1 break-words text-lg font-bold text-white">
            {streamer.displayName || streamer.twitchLogin}
          </h3>
        </div>

        {startDate && endDate && (
          <div className="border-t border-zinc-800 pt-3">
            <span className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
              Semana destacada
            </span>

            <p className="mt-1 text-sm text-zinc-300">
              Del {startDate} al {endDate}
            </p>
          </div>
        )}

        {streamer.channelUrl && (
          <a
            href={streamer.channelUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-lg border border-zinc-700 px-3 py-2 text-sm font-semibold text-zinc-200 transition hover:border-twitch hover:text-white"
          >
            Ver canal en Twitch ↗
          </a>
        )}
      </div>
    </article>
  );
}

function EmptyPioneerCard({ index }) {
  const promo = STREAMER_WEEK_PROMOS[index % STREAMER_WEEK_PROMOS.length];

  return (
    <article className="overflow-hidden rounded-2xl border border-dashed border-zinc-700 bg-darkCard">
      <img
        src={promo}
        alt="Promoción de Streamer de la Semana"
        loading="lazy"
        className="aspect-[4/3] w-full object-cover"
      />

      <div className="p-4 text-center">
        <h3 className="text-lg font-bold text-white">
          Aquí podrías estar tú
        </h3>

        <p className="mt-1 text-sm text-zinc-400">
          Tu canal puede formar parte de los pioneros de StreamPulse.
        </p>
      </div>
    </article>
  );
}

export default function PioneersBoard() {
  const [streamers, setStreamers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();

    async function loadPioneers() {
      try {
        const response = await fetch('/api/pioneers', {
          method: 'GET',
          headers: {
            Accept: 'application/json',
          },
          signal: controller.signal,
        });

        if (!response.ok) {
          throw new Error('No se ha podido cargar el tablón de los pioneros.');
        }

        const data = await response.json();

        if (!Array.isArray(data.streamers)) {
          throw new Error('La respuesta del tablón no tiene un formato válido.');
        }

        setStreamers(data.streamers.slice(0, BOARD_SIZE));
      } catch (err) {
        if (err.name !== 'AbortError') {
          setError(
            err instanceof Error
              ? err.message
              : 'Ha ocurrido un error al cargar el tablón.'
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    loadPioneers();

    return () => controller.abort();
  }, []);

  const boardItems = Array.from(
    { length: BOARD_SIZE },
    (_, index) => streamers[index] || null
  );

  return (
    <section className="flex-1 space-y-6">
      <header className="flex flex-col items-center gap-4 rounded-2xl border border-zinc-800 bg-darkCard px-5 py-7 text-center sm:flex-row sm:gap-6 sm:px-8 sm:text-left">
        <img
          src={emblemStreamPulse}
          alt="Emblema oficial de StreamPulse"
          className="h-28 w-28 shrink-0 object-contain"
        />

        <div>
          <h2 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
            El tablón de los pioneros
          </h2>

          <p className="mt-2 text-xs font-semibold uppercase tracking-widest text-twitch">
            Un reconocimiento público de StreamPulse
          </p>

          <p className="mt-3 max-w-3xl text-sm leading-6 text-zinc-400">
            Un espacio para reconocer a los creadores que han formado parte
            de Streamer de la Semana y de la historia de StreamPulse.
            Sin rankings ni puntuaciones: cada canal tiene su lugar.
          </p>
        </div>
      </header>

      {loading ? (
        <p role="status" className="text-sm text-zinc-400">
          Cargando el tablón…
        </p>
      ) : error ? (
        <div
          role="alert"
          className="rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-300"
        >
          {error}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {boardItems.map((streamer, index) => (
            <div key={streamer?.twitchLogin || `empty-${index}`}>
              {streamer ? (
                <PioneerCard streamer={streamer} />
              ) : (
                <EmptyPioneerCard index={index} />
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
