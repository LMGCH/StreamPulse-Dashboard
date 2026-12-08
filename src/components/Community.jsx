
import { useCallback, useEffect, useState } from 'react';
import StreamerRecommendationForm from './StreamerOfTheWeek';
import streamerWeekPromo00 from '../assets/streamer-de-la-semana-00.webp';
import streamerWeekPromo01 from '../assets/streamer-de-la-semana-01.webp';
import streamerWeekPromo02 from '../assets/streamer-de-la-semana-02.webp';
import streamerWeekPromo03 from '../assets/streamer-de-la-semana-03.webp';
import streamerWeekPromo04 from '../assets/streamer-de-la-semana-04.webp';
import FeaturedStreamerCard from './FeaturedStreamerCard';


const STREAMER_WEEK_PROMOS = [
  streamerWeekPromo00,
  streamerWeekPromo01,
  streamerWeekPromo02,
  streamerWeekPromo03,
  streamerWeekPromo04,
];

const STREAMER_WEEK_PROMO_KEY = 'streampulse-week-promo-index';

function getNextStreamerWeekPromo() {
  try {
    const previous = Number(
      localStorage.getItem(STREAMER_WEEK_PROMO_KEY)
    );

    const next =
      Number.isInteger(previous) && previous >= 0 && previous < 5
        ? (previous + 1) % 5
        : 0;

    localStorage.setItem(STREAMER_WEEK_PROMO_KEY, String(next));

    return STREAMER_WEEK_PROMOS[next];
  } catch {
    return STREAMER_WEEK_PROMOS[0];
  }
}

const BROWSER_ID_KEY = 'streampulse-community-browser-id';

function getBrowserId() {
  try {
    let id = localStorage.getItem(BROWSER_ID_KEY);

    if (!id) {
      id = crypto.randomUUID();
      localStorage.setItem(BROWSER_ID_KEY, id);
    }

    return id;
  } catch {
    return null;
  }
}


function StreamerOfTheWeek() {
  const [streamers, setStreamers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [promoImage] = useState(getNextStreamerWeekPromo);

  useEffect(() => {
    let cancelled = false;

    async function loadFeaturedStreamer() {

      setLoading(true);
      setError('');

      try {
        const response = await fetch('/api/featured-streamer-public');

        if (!response.ok) {
          throw new Error('No se ha podido consultar la ficha destacada.');
        }

        const data = await response.json();

        if (!cancelled) {
          setStreamers(data.streamer ? [data.streamer] : []);
        }
      } catch {
        if (!cancelled) {
          setStreamers([]);
          setError('No se ha podido cargar la ficha destacada.');
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadFeaturedStreamer();

    return () => {
      cancelled = true;
    };
  }, []);

  const featured = streamers[0];

  return (
    <section className="min-w-0 rounded-2xl border border-zinc-800 bg-darkCard p-4 sm:p-5">
      <div className="flex items-center gap-3">
        <span className="text-3xl" aria-hidden="true">🏆</span>
        <div>
          <h3 className="text-xl font-extrabold text-white">
            Streamer de la semana
          </h3>
          <p className="mt-1 text-sm text-zinc-400">
            Conoce a los creadores que destacamos en StreamPulse.
          </p>
        </div>
      </div>

      {loading ? (
        <p className="mt-5 text-sm text-zinc-400">
          Consultando los datos…
        </p>
      ) : error ? (
        <p className="mt-5 text-sm text-amber-300">{error}</p>
      ) : !featured ? (
        <div className="mt-5 overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900/50">
          <img
            src={promoImage}
            alt="Próximamente en StreamPulse: Streamer de la semana"
            className="block h-auto w-full object-contain"
            loading="lazy"
          />
          <div className="p-4">
            <p className="font-semibold text-white">
              Estamos preparando la primera edición.
            </p>
            <p className="mt-2 text-sm leading-6 text-zinc-400">
              Muy pronto podrás descubrir nuevos creadores, conocer sus
              canales y acercarte a las personas que dan vida a la
              comunidad de Twitch.
            </p>
          </div>
        </div>
      ) : (
        <FeaturedStreamerCard featured={featured} />
      )}
    </section>
  );
}

function CommunityPoll() {
  const [poll, setPoll] = useState(null);
  const [selectedOption, setSelectedOption] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [hasVoted, setHasVoted] = useState(false);

  const loadPoll = useCallback(async () => {
    try {
      setError('');

      const response = await fetch('/api/polls', {
        cache: 'no-store',
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'No se pudo cargar la encuesta.');
      }

      setPoll(data.poll || null);
      setSelectedOption('');
    } catch (err) {
      setError(err.message || 'No se pudo cargar la encuesta.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPoll();
  }, [loadPoll]);

  async function submitVote(event) {
    event.preventDefault();
    setError('');
    setMessage('');

    if (!selectedOption || !poll?.id) {
      setError('Selecciona una opción antes de participar.');
      return;
    }

    const browserId = getBrowserId();

    if (!browserId) {
      setError('No podemos guardar tu identificador local. Revisa la configuración de privacidad del navegador.');
      return;
    }

    setSubmitting(true);

    try {
      const response = await fetch('/api/polls', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          pollId: poll.id,
          optionId: selectedOption,
          browserId,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'No se pudo registrar tu participación.');
      }

      setMessage(data.message || 'Participación registrada.');
      setHasVoted(true);
      await loadPoll();

    } catch (err) {
      setError(err.message || 'No se pudo registrar tu participación.');
    } finally {
      setSubmitting(false);
    }
  }

  const options = Array.isArray(poll?.options) ? poll.options : [];
  const totalVotes = Number(poll?.totalVotes || 0);

  return (
    <section className="min-w-0 rounded-2xl border border-zinc-800 bg-darkCard p-4 sm:p-5">
      <div className="flex items-center gap-3">
        <span className="text-3xl" aria-hidden="true">🗳️</span>
        <div>
          <h3 className="text-xl font-extrabold text-white">
            La voz de la comunidad
          </h3>
          <p className="mt-1 text-sm text-zinc-400">
            Tu opinión ayuda a orientar futuros descubrimientos.
          </p>
        </div>
      </div>

      {loading ? (
        <p className="mt-5 text-sm text-zinc-400">
          Cargando encuesta…
        </p>
      ) : error && !poll ? (
        <p className="mt-5 text-sm text-amber-300">{error}</p>
      ) : !poll ? (
        <div className="mt-5 rounded-xl border border-zinc-800 p-4">
          <p className="font-semibold text-white">
            No hay ninguna encuesta activa.
          </p>
          <p className="mt-2 text-sm text-zinc-400">
            Volveremos cuando haya una nueva pregunta para la comunidad.
          </p>
        </div>
      ) : (
        <>
          <h4 className="mt-5 font-bold leading-6 text-white">
            {poll.question}
          </h4>

          {hasVoted ? (
            <div className="mt-4 space-y-4">
              <p className="text-sm font-semibold text-emerald-300">
                Gracias por participar. Estos son los resultados actuales.
              </p>

              <p className="text-xs text-zinc-400">
                {totalVotes} participaciones registradas
              </p>

              {totalVotes > 0 ? (
                options.map((option) => {
                  const votes = Number(option.votes || 0);
                  const percentage = Math.round((votes / totalVotes) * 100);

                  return (
                    <div key={option.id}>
                      <div className="flex justify-between gap-3 text-xs">
                        <span className="text-zinc-300">
                          {option.option_text ?? option.text}
                        </span>
                        <span className="shrink-0 text-zinc-400">
                          {percentage}% · {votes}
                        </span>
                      </div>

                      <div className="mt-2 h-2 overflow-hidden rounded-full bg-zinc-800">
                        <div
                          className="h-full rounded-full bg-purple-500 transition-all"
                          style={{ width: `${percentage}%` }}
                        />
                      </div>
                    </div>
                  );
                })
              ) : (
                <p className="text-sm text-zinc-400">
                  Todavía no hay resultados disponibles.
                </p>
              )}

              <button
                type="button"
                onClick={loadPoll}
                className="text-xs font-semibold text-purple-300 hover:text-purple-200"
              >
                Actualizar resultados
              </button>
            </div>
          ) : (
            <>
              <form
                onSubmit={submitVote}
                className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2"
              >
                {options.map((option) => (
                  <label
                    key={option.id}
                    className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition ${
                      selectedOption === option.id
                        ? 'border-purple-500 bg-purple-500/10'
                        : 'border-zinc-800 hover:border-zinc-600'
                    }`}
                  >
                    <input
                      type="radio"
                      name="community-poll"
                      value={option.id}
                      checked={selectedOption === option.id}
                      onChange={() => setSelectedOption(option.id)}
                      disabled={submitting}
                      className="mt-1 accent-purple-500"
                    />

                    <span className="min-w-0 flex-1 text-sm leading-5 text-zinc-200">
                      {option.option_text ?? option.text}
                    </span>
                  </label>
                ))}

                <button
                  type="submit"
                  disabled={submitting || !selectedOption || options.length === 0}
                  className="col-span-1 w-full rounded-xl bg-twitch px-4 py-3 text-sm font-bold text-white transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50 sm:col-span-2"
                >
                  {submitting ? 'Registrando…' : 'Participar'}
                </button>
              </form>
            </>
          )}
          </>
        )}

        {message && (
        <p role="status" className="mt-4 text-sm text-emerald-300">
          {message}
        </p>
      )}

      {error && poll && (
        <p role="alert" className="mt-4 text-sm text-amber-300">
          {error}
        </p>
      )}

      <p className="mt-4 text-xs leading-5 text-zinc-500">
        Se permite una participación por navegador cada 24 horas.
        No equivale a un recuento de personas únicas.
      </p>
    </section>
  );
}


function CommunityFeedbackSection() {
  const [senderName, setSenderName] = useState('');
  const [category, setCategory] = useState('Sugerencia de herramienta');
  const [message, setMessage] = useState('');
  const [status, setStatus] = useState('idle');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!message.trim()) return;

    setStatus('sending');

    try {
      const response = await fetch('https://api.web3forms.com/submit', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          access_key: 'eecb8c5a-d16e-43d8-aff8-b46924d1beee',
          subject: `[StreamPulse] ${category} - ${senderName || 'Visitante'}`,
          from_name: 'Comunidad StreamPulse',
          canal_o_nombre: senderName || 'Anónimo',
          categoria: category,
          mensaje: message,
        }),
      });

      const result = await response.json();

      if (result.success) {
        setStatus('success');
        setSenderName('');
        setMessage('');
      } else {
        setStatus('error');
      }
    } catch {
      setStatus('error');
    }
  };

  return (
    <section className="rounded-2xl border border-zinc-800 bg-darkCard px-5 py-5 sm:px-6 space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-3">
          <span
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-zinc-800 text-xl"
            aria-hidden="true"
          >
            💬
          </span>

          <div>
            <h3 className="text-base font-bold text-white">
              Buzón de la comunidad y sugerencias
            </h3>
            <p className="mt-1 text-sm leading-5 text-zinc-400">
              Comparte recomendaciones, reporta mejoras o pide nuevas herramientas sin necesidad de registrarte.
            </p>
          </div>
        </div>

        <span className="inline-flex w-fit shrink-0 items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
          Abierto · Sin registro
        </span>
      </div>

      {status === 'success' ? (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs sm:text-sm text-emerald-200">
            ✅ <strong>¡Mensaje enviado!</strong> Gracias por ayudar a mejorar StreamPulse.
          </div>

          <button
            type="button"
            onClick={() => setStatus('idle')}
            className="px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-700 text-xs font-semibold text-white hover:border-cyan-400 transition self-start"
          >
            Enviar otro mensaje
          </button>
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="space-y-3 pt-2 border-t border-zinc-800/80"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-zinc-400 mb-1">
                Tu @canal o nombre (opcional)
              </label>

              <input
                type="text"
                value={senderName}
                onChange={(e) => setSenderName(e.target.value)}
                placeholder="Ej. @TuCanal en Twitch/Kick"
                className="w-full rounded-xl border border-zinc-800 bg-zinc-950/80 px-3.5 py-2 text-xs text-white placeholder-zinc-500 focus:border-cyan-400 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs text-zinc-400 mb-1">
                Tipo de mensaje
              </label>

              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-xl border border-zinc-800 bg-zinc-950/80 px-3.5 py-2 text-xs text-white focus:border-cyan-400 focus:outline-none"
              >
                <option value="Sugerencia de herramienta">
                  💡 Sugerir nueva herramienta
                </option>
                <option value="Opinión / Mejora">
                  ⭐ Opinión o mejora visual
                </option>
                <option value="Duda técnica OBS / Stream">
                  🎙️ Duda técnica sobre directos
                </option>
                <option value="Reportar un fallo">
                  🛠️ Reportar un error
                </option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs text-zinc-400 mb-1">
              Tu comentario o recomendación
            </label>

            <textarea
              rows={3}
              required
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Cuéntanos qué utilidad te gustaría ver en StreamPulse o qué te ha parecido el kit..."
              className="w-full rounded-xl border border-zinc-800 bg-zinc-950/80 px-3.5 py-2.5 text-xs text-white placeholder-zinc-500 focus:border-cyan-400 focus:outline-none resize-none"
            />
          </div>

          {status === 'error' && (
            <p className="text-xs text-rose-400">
              No se pudo enviar en este momento. Comprueba tu conexión o inténtalo de nuevo.
            </p>
          )}

          <div className="flex items-center justify-between gap-3 pt-1">
            <span className="text-[11px] text-zinc-500">
              Sin cookies ni creación de cuenta.
            </span>

            <button
              type="submit"
              disabled={status === 'sending' || !message.trim()}
              className="px-4 py-2 rounded-xl text-xs font-bold bg-gradient-to-r from-[#00D4FF] to-[#7B42F6] text-white shadow-lg hover:opacity-95 disabled:opacity-40 transition"
            >
              {status === 'sending'
                ? 'Enviando...'
                : '✉️ Enviar sugerencia'}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}


export function Community() {
  return (
    <section className="flex-1 space-y-4 sm:space-y-5">
      <header className="rounded-2xl border border-zinc-800 bg-darkCard px-5 py-4 sm:px-6">
        <div className="flex items-center gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-purple-500/10 text-2xl" aria-hidden="true">
            👥
          </div>
          <div className="min-w-0">
            <h3 className="text-xl font-extrabold text-white sm:text-2xl">
              Comunidad StreamPulse
            </h3>
            <p className="mt-1 max-w-3xl text-sm leading-5 text-zinc-400">
              Descubre streamers, participa y ayúdanos a decidir qué tendencias explorar.
              Sin cifras inventadas y sin necesidad de crear una cuenta para votar.
            </p>
          </div>
        </div>
      </header>

      <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)]">
        <StreamerOfTheWeek />
        <div className="space-y-4">
          <CommunityPoll />

          <section className="mt-4 rounded-2xl border border-purple-500/30 bg-darkCard p-5">
            <div className="flex items-center gap-2">
              <span className="rounded-full bg-purple-500/15 px-3 py-1 text-xs font-bold tracking-wide text-purple-300">
                GRATUITO · 40 PÁGINAS
              </span>
            </div>

            <div className="mt-4 flex items-center gap-4">
              <img
                src="/miniaturapdf1.webp"
                alt="Portada del Manual Elemental para emitir sin miedo"
                className="h-28 w-auto shrink-0 rounded-md object-contain"
                loading="lazy"
              />

              <div className="min-w-0">
                <h3 className="text-base font-bold leading-6 text-white">
                  ¿Quieres empezar a emitir y no sabes por dónde empezar?
                </h3>
                <p className="mt-2 text-sm leading-5 text-zinc-400">
                  Tenemos algo para ti. Descubre una guía práctica que te ayudará a orientarte en tus primeros pasos como streamer.
                </p>
              </div>
            </div>

            <div className="mt-5">
              <h4 className="text-lg font-extrabold text-white">
                ¡Empieza tu camino con buen pie!
              </h4>
              <p className="mt-2 text-sm text-zinc-300">
                Consigue gratis el Manual Elemental para emitir sin miedo.
              </p>

              <a
                href="/Manual_Elemental_para_emitir_sin_miedo.pdf"
                download
                className="mt-4 inline-flex w-full items-center justify-center rounded-xl bg-purple-600 px-4 py-3 text-sm font-bold text-white transition-colors hover:bg-purple-500 focus:outline-none focus:ring-2 focus:ring-purple-400 focus:ring-offset-2 focus:ring-offset-darkCard"
              >
                QUIERO MI GUÍA GRATUITA
                <span className="ml-2" aria-hidden="true">→</span>
              </a>
            </div>
          </section>
        </div>
      </div>

      <CommunityFeedbackSection />

      <StreamerRecommendationForm />
    </section>
  );
}
