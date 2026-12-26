
import React, { useEffect, useState } from 'react';

import promo01 from '../assets/promo-showcase/streampulse-promo-01-pulse-nova-valkirie.jpeg';
import promo02 from '../assets/promo-showcase/streampulse-promo-02-neon-leo-jump.jpeg';
import promo03 from '../assets/promo-showcase/streampulse-promo-03-gold-elara-myth.jpeg';
import promo04 from '../assets/promo-showcase/streampulse-promo-04-pulse-zenith-byte.jpeg';
import promo05 from '../assets/promo-showcase/streampulse-promo-05-neon-mia-grafty.jpeg';
import promo06 from '../assets/promo-showcase/streampulse-promo-06-gold-rex-aureo.jpeg';
import promo07 from '../assets/promo-showcase/streampulse-promo-07-pulse-kira-nexus.jpeg';
import promo08 from '../assets/promo-showcase/streampulse-promo-08-neon-niko-party.jpeg';
import promo09 from '../assets/promo-showcase/streampulse-promo-09-gold-solara-gg.jpeg';
import promo10 from '../assets/promo-showcase/streampulse-promo-10-pulse-apex-volt.jpeg';
import promo11 from '../assets/promo-showcase/streampulse-promo-11-neon-pixel-clara.jpeg';
import promo12 from '../assets/promo-showcase/streampulse-promo-12-gold-marcus-kron.jpeg';

const EDITORIAL_CARDS = [
  { image: promo01, name: 'Nova Valkirie' },
  { image: promo02, name: 'Leo Jump' },
  { image: promo03, name: 'Elara Myth' },
  { image: promo04, name: 'Zenith Byte' },
  { image: promo05, name: 'Mia Grafty' },
  { image: promo06, name: 'Rex Aureo' },
  { image: promo07, name: 'Kira Nexus' },
  { image: promo08, name: 'Niko Party' },
  { image: promo09, name: 'Solara GG' },
  { image: promo10, name: 'Apex Volt' },
  { image: promo11, name: 'Pixel Clara' },
  { image: promo12, name: 'Marcus Kron' },
];

export default function PulseCardShowcase({ onStart }) {
  const [cards, setCards] = useState([]);
  const [queueCount, setQueueCount] = useState(null);
  const [showcaseError, setShowcaseError] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function loadShowcase() {
      try {
        const response = await fetch('/api/pulse-card/showcase');

        if (!response.ok) {
          throw new Error('SHOWCASE_REQUEST_FAILED');
        }

        const data = await response.json();

        if (!data.success || !Array.isArray(data.cards)) {
          throw new Error('SHOWCASE_RESPONSE_INVALID');
        }

        if (!cancelled) {
          setCards(data.cards);
          setQueueCount(
            Number.isInteger(data.queueCount) && data.queueCount >= 0
              ? data.queueCount
              : null
          );
          setShowcaseError(false);
        }

      } catch (error) {
        console.error('[PulseCardShowcase]', error);

        if (!cancelled) {
          setShowcaseError(true);
        }
      }
    }

    loadShowcase();

    return () => {
      cancelled = true;
    };
  }, []);

  const cardsByPosition = new Map(
    cards.map((card) => [card.position, card])
  );

  return (
    <section className="relative flex-1 space-y-10">

      {/* CABECERA EDITORIAL */}
      <header className="relative isolate overflow-hidden rounded-3xl border border-zinc-800 bg-darkCard px-5 py-5 sm:px-7 sm:py-6">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-20 -top-32 h-80 w-80 rounded-full bg-twitch/20 blur-3xl"
        />

        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-36 left-1/3 h-72 w-72 rounded-full bg-cyan-500/10 blur-3xl"
        />

        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0 max-w-3xl space-y-3">
            <div className="inline-flex items-center gap-2 rounded-full border border-twitch/30 bg-twitch/10 px-3 py-1.5">
              <span className="h-2 w-2 rounded-full bg-twitch shadow-[0_0_10px_rgba(145,70,255,0.9)]" />
              <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-purple-200">
                StreamPulse · Creator edition
              </span>
            </div>

            <div className="space-y-2">
              <h1 className="text-3xl font-black tracking-tight text-white sm:text-4xl">
                Pulse Card
                <span className="block bg-gradient-to-r from-purple-300 via-cyan-200 to-white bg-clip-text text-transparent">
                Un espacio abierto para descubrir nuevos canales
                </span>
              </h1>

              <p className="max-w-2xl text-sm leading-6 text-zinc-400">
                Descubre nuevos creadores, explora sus tarjetas y encuentra
                canales que merecen un lugar en tu próxima sesión de Twitch.
                Tu comunidad también tiene mucho que mostrar.
              </p>
            </div>
          </div>

          <div className="flex shrink-0 justify-end gap-2 sm:pt-1">
            <div className="rounded-lg border border-zinc-700/70 bg-black/20 px-3 py-2 text-right">
              <span className="block text-lg font-bold tabular-nums text-zinc-200">
                {Math.max(0, 12 - cards.length)}
              </span>
              <span className="text-[9px] font-semibold uppercase tracking-wider text-zinc-500">
                Plazas libres
              </span>
            </div>

            <div className="rounded-lg border border-zinc-700/70 bg-black/20 px-3 py-2 text-right">
              <span className="block text-lg font-bold tabular-nums text-zinc-200">
                {queueCount ?? '—'}
              </span>
              <span className="text-[9px] font-semibold uppercase tracking-wider text-zinc-500">
                En cola
              </span>
            </div>
          </div>
        </div>
      </header>

      {/* VITRINA */}
      <section className="space-y-5">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div className="space-y-1">
            <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-twitch">
              Descubrimiento de creadores
            </span>

            <h2 className="text-2xl font-extrabold tracking-tight text-white">
              Creadores de la comunidad
            </h2>

            <p className="max-w-xl text-sm leading-6 text-zinc-500">
              Cada canal tiene su estilo. Cada Pulse Card cuenta algo diferente.
            </p>
          </div>

          <span className="w-fit rounded-full border border-zinc-800 bg-darkCard px-3 py-1.5 text-xs font-semibold text-zinc-400">
            Colección de 12 tarjetas
          </span>
        </div>

        {showcaseError && (
          <p
            role="status"
            className="rounded-xl border border-amber-500/20 bg-amber-500/5 px-4 py-3 text-xs text-amber-200/80"
          >
            No se ha podido actualizar la vitrina en este momento.
            Se mantiene visible la colección editorial.
          </p>
        )}

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
          {EDITORIAL_CARDS.map((editorialCard, index) => {
            const position = index + 1;
            const realCard = cardsByPosition.get(position);

            const imageSrc =
              realCard?.imageUrl || editorialCard.image;

            const imageAlt = realCard
              ? `Pulse Card publicada de un creador de la comunidad, posición ${position}`
              : `Tarjeta editorial de ${editorialCard.name}, posición ${position}`;

            const cardContent = (
              <>
                <img
                  src={imageSrc}
                  alt={imageAlt}
                  className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.025]"
                  loading={position <= 4 ? 'eager' : 'lazy'}
                  decoding="async"
                />

                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 rounded-2xl ring-1 ring-inset ring-white/5 transition group-hover:ring-purple-300/30"
                />
              </>
            );

            const cardClassName =
              "group relative block aspect-[9/16] overflow-hidden rounded-2xl border border-zinc-800 bg-darkCard shadow-lg shadow-black/20 transition duration-300 hover:-translate-y-1 hover:border-purple-400/60 hover:shadow-xl hover:shadow-purple-950/30";

            return realCard?.channelUrl ? (
              <a
                key={position}
                href={realCard.channelUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Visitar el canal de Twitch de la tarjeta en posición ${position}. Se abre en una pestaña nueva.`}
                className={cardClassName}
              >
                {cardContent}
              </a>
            ) : (
              <article
                key={position}
                aria-label={`Tarjeta editorial de ${editorialCard.name}, posición ${position}`}
                className={cardClassName}
              >
                {cardContent}
              </article>
            );
          })}
        </div>
      </section>
      {/* ACCESO AL ESTUDIO */}
      <section className="relative isolate overflow-hidden rounded-3xl border border-purple-500/20 bg-gradient-to-br from-purple-950/50 via-darkCard to-darkCard p-6 sm:p-9">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -top-24 h-64 w-64 rounded-full bg-purple-500/10 blur-3xl"
        />

        <div className="relative flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
          <div className="max-w-xl space-y-3">
            <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-purple-300">
              Tu historia también merece su tarjeta
            </span>

            <h2 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
              Crea tu propia Pulse Card
            </h2>

            <p className="text-sm leading-7 text-zinc-400">
              Verifica tu canal de Twitch, consulta tus estadísticas y
              diseña una tarjeta personalizada para compartir tu actividad
              con la comunidad.
            </p>
          </div>

          <button
            type="button"
            onClick={onStart}
            className="inline-flex shrink-0 cursor-pointer items-center gap-3 rounded-xl bg-twitch px-6 py-3.5 text-sm font-bold text-white shadow-lg shadow-purple-950/30 transition hover:-translate-y-0.5 hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-twitch focus-visible:ring-offset-2 focus-visible:ring-offset-darkCard"
            aria-label="Entrar en el estudio de diseño de Pulse Card"
          >
            Estudio de diseño
            <span aria-hidden="true" className="text-lg">→</span>
          </button>
        </div>
      </section>
    </section>
  );
}
