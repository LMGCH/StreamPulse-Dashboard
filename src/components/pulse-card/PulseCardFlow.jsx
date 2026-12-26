
import React, { useEffect, useRef, useState } from 'react';
import PulseCardShowcase from '../PulseCardShowcase';
import PulseCardStudio from './PulseCardStudio';

export default function PulseCardFlow() {
  const [stage, setStage] = useState('showcase');

  const [pendingCreator, setPendingCreator] = useState(null);
  const [basicConsentActive, setBasicConsentActive] = useState(false);
  const [promoConsentActive, setPromoConsentActive] = useState(false);
  const [promoConsentVersion, setPromoConsentVersion] = useState(null);
  const [promotionRejections, setPromotionRejections] = useState([]);

  const [recoveryMessage, setRecoveryMessage] = useState('');
  const [retryCount, setRetryCount] = useState(0);
  const [sessionReady, setSessionReady] = useState(false);

  const [consentInfo, setConsentInfo] = useState(null);
  const [consentInfoLoading, setConsentInfoLoading] = useState(false);
  const [consentInfoError, setConsentInfoError] = useState('');
  const [consentInfoRetry, setConsentInfoRetry] = useState(0);

  const [acceptBasic, setAcceptBasic] = useState(false);
  const [acceptPromo, setAcceptPromo] = useState(false);
  const [submittingConsent, setSubmittingConsent] = useState(false);
  const [consentActionError, setConsentActionError] = useState('');
  const [revokingConsent, setRevokingConsent] = useState(null);
  const [consentRevokeError, setConsentRevokeError] = useState('');

  const [studioMode, setStudioMode] = useState(null);

  const recoveryStarted = useRef(false);

  // Recuperación de sesión y operaciones OAuth pendientes.
  useEffect(() => {
    if (recoveryStarted.current) return;

    recoveryStarted.current = true;

    async function recoverPulseCard() {
      try {
        const sessionResponse = await fetch('/api/pulse-card/session', {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: '{}',
          cache: 'no-store',
        });

        const sessionData = await sessionResponse.json().catch(() => null);

        if (!sessionResponse.ok) {
          throw new Error(
            sessionData?.error ||
            'No se pudo comprobar tu sesión Pulse Card.'
          );
        }

        if (
          sessionData?.status === 'authenticated' &&
          sessionData.creator &&
          typeof sessionData.creator === 'object' &&
          Array.isArray(sessionData.promotionRejections)
        ) {
          setPendingCreator(sessionData.creator);
          setBasicConsentActive(true);
          setPromoConsentActive(sessionData.promoConsentActive);
          setPromoConsentVersion(sessionData.promoConsentVersion);
          setPromotionRejections(sessionData.promotionRejections);
          setSessionReady(true);
          setRecoveryMessage('');
          setStage('showcase');
          return;
        }

        if (sessionData?.status !== 'unauthenticated') {
          throw new Error(
            'No se pudo interpretar el estado de la sesión.'
          );
        }

        setSessionReady(false);

        const pendingResponse = await fetch(
          '/api/pulse-card/oauth/pending',
          {
            method: 'POST',
            credentials: 'same-origin',
            headers: { 'Content-Type': 'application/json' },
            body: '{}',
            cache: 'no-store',
          }
        );

        const pendingData = await pendingResponse.json().catch(() => null);

        if (pendingResponse.status === 400) return;

        if (pendingResponse.status === 409) {
          setRecoveryMessage(
            pendingData?.error ||
            'La operación ya no está disponible. Conecta de nuevo tu canal.'
          );
          return;
        }

        if (!pendingResponse.ok) {
          throw new Error(
            pendingData?.error ||
            'No se pudo recuperar la conexión con Twitch.'
          );
        }

        if (
          pendingData?.status !== 'consent_required' ||
          !pendingData.creator ||
          typeof pendingData.creator !== 'object' ||
          typeof pendingData.basicConsentActive !== 'boolean' ||
          typeof pendingData.promoConsentActive !== 'boolean' ||
          !(
            pendingData.promoConsentVersion === null ||
            typeof pendingData.promoConsentVersion === 'string'
          )
        ) {
          throw new Error('La respuesta recibida no es válida.');
        }

        setPendingCreator(pendingData.creator);
        setBasicConsentActive(pendingData.basicConsentActive);
        setPromoConsentActive(pendingData.promoConsentActive);
        setPromoConsentVersion(pendingData.promoConsentVersion);

        setAcceptBasic(false);
        setConsentActionError('');
        setRecoveryMessage('');
        setStage('consent');
      } catch (error) {
        setRecoveryMessage(
          error.message ||
          'No se pudo recuperar tu sesión Pulse Card.'
        );
      }
    }

    recoverPulseCard();
      }, [retryCount]);

  // Carga independiente de los textos de autorización.
  useEffect(() => {
    const controller = new AbortController();

    async function loadConsentInfo() {
      setConsentInfoLoading(true);
      setConsentInfoError('');

      try {
        const response = await fetch('/api/pulse-card/consent-info', {
          method: 'GET',
          credentials: 'same-origin',
          cache: 'no-store',
          signal: controller.signal,
        });

        const data = await response.json().catch(() => null);

        if (!response.ok) {
          throw new Error(
            data?.error ||
            'No se pudo cargar la autorización básica.'
          );
        }

        if (
          !data?.basic ||
          typeof data.basic.version !== 'string' ||
          typeof data.basic.text !== 'string' ||
          !data?.promo ||
          typeof data.promo.version !== 'string' ||
          typeof data.promo.text !== 'string'
        ) {
          throw new Error(
            'La información de las autorizaciones no es válida.'
          );
        }

        setConsentInfo(data);
      } catch (error) {
        if (error.name === 'AbortError') return;

        setConsentInfoError(
          error.message ||
          'No se pudo cargar la autorización básica.'
        );
      } finally {
        if (!controller.signal.aborted) {
          setConsentInfoLoading(false);
        }
      }
    }

    loadConsentInfo();

    return () => controller.abort();
  }, [consentInfoRetry]);

  // Registro exclusivo de la autorización básica.
  async function handleConsentSubmit(event) {
    event.preventDefault();

    if (submittingConsent) return;

    if (!basicConsentActive && !acceptBasic) {
      setConsentActionError(
        'Para utilizar Pulse Card necesitas aceptar la autorización básica.'
      );
      return;
    }

    if (!consentInfo) {
      setConsentActionError(
        'No se ha podido cargar la información de la autorización.'
      );
      return;
    }

    setSubmittingConsent(true);
    setConsentActionError('');

    try {
      const response = await fetch('/api/pulse-card/oauth/consent', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          acceptBasic: basicConsentActive ? false : acceptBasic,
          acceptPromo: false,
        }),
        cache: 'no-store',
      });

      const data = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(
          data?.error ||
          'No se pudo registrar la autorización básica.'
        );
      }

      if (
        data?.status !== 'authenticated' ||
        !data.creator ||
        typeof data.creator !== 'object'
      ) {
        throw new Error(
          'La respuesta de autorización no es válida.'
        );
      }

      setPendingCreator(data.creator);
      setBasicConsentActive(true);
      setAcceptBasic(false);
      setSessionReady(true);
      setStudioMode(null);
      setRecoveryMessage('');
      setConsentActionError('');
      setStage('choice');
    } catch (error) {
      setConsentActionError(
        error.message ||
        'No se pudo completar la autorización. Puedes intentarlo de nuevo.'
      );
    } finally {
      setSubmittingConsent(false);
    }
  }

  // Registro expreso de la autorización promocional vigente.
  async function handlePromoConsentSubmit(event) {
    event.preventDefault();

    if (submittingConsent) return;

    const promoConsentCurrent =
      promoConsentActive &&
      promoConsentVersion === consentInfo?.promo?.version;

    if (!promoConsentCurrent && !acceptPromo) {
      setConsentActionError(
        'Para participar en el escaparate debes aceptar la autorización promocional vigente.'
      );
      return;
    }

    if (!consentInfo?.promo) {
      setConsentActionError(
        'No se ha podido cargar la autorización promocional.'
      );
      return;
    }

    setSubmittingConsent(true);
    setConsentActionError('');

    try {
      const response = await fetch('/api/pulse-card/promo-consent', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          acceptPromo: true,
          consentVersion: consentInfo.promo.version,
        }),
        cache: 'no-store',
      });

      const data = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(
          data?.message ||
          data?.error ||
          'No se pudo registrar la autorización promocional.'
        );
      }

      if (
        data?.status !== 'authorized' ||
        data?.promoConsentActive !== true ||
        data?.promoConsentVersion !== consentInfo.promo.version
      ) {
        throw new Error(
          'La respuesta de autorización promocional no confirma la versión vigente.'
        );
      }

      setBasicConsentActive(true);
      setPromoConsentActive(true);
      setPromoConsentVersion(data.promoConsentVersion);
      setAcceptPromo(false);
      setSessionReady(true);
      setStudioMode('promotion');
      setRecoveryMessage('');
      setConsentActionError('');
      setStage('studio');
    } catch (error) {
      setConsentActionError(
        error.message ||
        'No se pudo completar la autorización. Puedes intentarlo de nuevo.'
      );
    } finally {
      setSubmittingConsent(false);
    }
  }

  // Revocación expresa de las autorizaciones.
  async function handleConsentRevoke(consentType) {
    if (
      revokingConsent ||
      !['promo', 'basic'].includes(consentType)
    ) {
      return;
    }

    const isPromo = consentType === 'promo';

    const confirmed = window.confirm(
      isPromo
        ? '¿Quieres revocar la autorización promocional? Se retirará tu participación del escaparate y de la cola de promoción. Mantendrás la autorización básica, tu sesión y el acceso a tu tarjeta personal.'
        : '¿Quieres revocar la autorización básica? También se revocará la autorización promocional, se retirará el contenido promocional y se eliminarán los datos del creador y la sesión asociada. Para volver a utilizar Pulse Card tendrás que conectar de nuevo tu canal de Twitch.'
    );

    if (!confirmed) return;

    setRevokingConsent(consentType);
    setConsentRevokeError('');

    try {
      const response = await fetch(
        '/api/pulse-card/consent-revoke',
        {
          method: 'POST',
          credentials: 'same-origin',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ consentType }),
          cache: 'no-store',
        }
      );

      const data = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(
          data?.error ||
          'No se pudo completar la revocación.'
        );
      }

      if (isPromo) {
        if (
          data?.status !== 'revoked' ||
          data?.revoked !== 'promo' ||
          data?.promoConsentActive !== false ||
          data?.basicConsentActive !== true
        ) {
          throw new Error(
            'La respuesta del servidor no confirma la revocación promocional.'
          );
        }

        setPromoConsentActive(false);
        setPromoConsentVersion(null);
        setAcceptPromo(false);
        setConsentActionError('');
        return;
      }

      if (
        data?.status !== 'revoked' ||
        data?.revoked !== 'basic' ||
        data?.promoConsentActive !== false
      ) {
        throw new Error(
          'La respuesta del servidor no confirma la revocación básica.'
        );
      }

      setPendingCreator(null);
      setBasicConsentActive(false);
      setPromoConsentActive(false);
      setPromotionRejections([]);
      setPromoConsentVersion(null);
      setSessionReady(false);
      setStudioMode(null);

      setAcceptBasic(false);
      setAcceptPromo(false);
      setConsentActionError('');
      setRecoveryMessage('');

      recoveryStarted.current = false;
      setStage('showcase');
    } catch (error) {
      setConsentRevokeError(
        error.message ||
        'No se pudo completar la revocación. Comprueba el estado de tu sesión antes de volver a intentarlo.'
      );
    } finally {
      setRevokingConsent(null);
    }
  }

  // Entrada al estudio según el recorrido elegido.
  function enterStudio(mode) {
    if (!sessionReady || !pendingCreator) return;

    if (mode === 'promotion') {
      setConsentActionError('');
      setStage('promo-authorization');
      return;
    }

    setStudioMode('personal');
    setConsentActionError('');
    setStage('studio');
  }

  // Estudio privado del creador autenticado.
  if (stage === 'studio' && sessionReady && pendingCreator) {
    return (
      <PulseCardStudio
        creator={pendingCreator}
        studioMode={studioMode}
      />
    );
  }

  // Vitrina pública.
  if (stage === 'showcase') {
    return (
      <>
        <PulseCardShowcase
          onStart={() => {
            setRecoveryMessage('');
            setStage(sessionReady ? 'choice' : 'intro');
          }}
        />

        {sessionReady && pendingCreator && (
          <div className="mt-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-200">
            Sesión Pulse Card activa para{' '}
            <strong>
              {pendingCreator.displayName || pendingCreator.login}
            </strong>.
          </div>
        )}

{sessionReady && promotionRejections.length > 0 && (
          <div
            role="alert"
            className="mt-4 space-y-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-200"
          >
            <h3 className="font-semibold">
              Resultado de tu solicitud promocional
            </h3>

            {promotionRejections.map((rejection) => (
              <div
                key={rejection.promotionId}
                className="rounded-lg border border-amber-500/20 p-3"
              >
                <p className="font-medium">
                  Solicitud rechazada
                </p>

                <p className="mt-1">
                  Motivo: {rejection.reviewReason}
                </p>

                <p className="mt-2 text-xs text-amber-200/70">
                  Presentada el{' '}
                  {new Date(rejection.createdAt).toLocaleDateString('es-ES')}
                </p>
              </div>
            ))}

            <p className="text-xs text-amber-200/70">
              Esta notificación se muestra durante 30 días desde la
              fecha de rechazo de cada solicitud.
            </p>
          </div>
        )}

        {recoveryMessage && (
          <div
            role="alert"
            className="mt-4 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-200"
          >
            <p>{recoveryMessage}</p>

            {!sessionReady && (
              <button
                type="button"
                onClick={() => {
                  recoveryStarted.current = false;
                  setRetryCount((count) => count + 1);
                }}
                className="mt-3 font-semibold underline underline-offset-4"
              >
                Reintentar recuperación
              </button>
            )}
          </div>
        )}
      </>
    );
  }

  // Entrada: explicación y conexión directa con Twitch.
  if (stage === 'intro') {
    return (
      <section className="flex-1 space-y-6">
        <header className="space-y-2">
          <span className="text-xs font-bold uppercase tracking-[0.2em] text-twitch">
            Pulse Card
          </span>

          <h1 className="text-3xl font-extrabold tracking-tight text-white">
            Tu actividad, en una tarjeta
          </h1>

          <p className="max-w-2xl text-sm leading-6 text-zinc-400">
            Crea una tarjeta visual de tu canal de Twitch para
            descargarla y compartirla. Puedes utilizarla de forma
            personal o, si lo deseas, solicitar su incorporación
            al escaparate de StreamPulse.
          </p>
        </header>

        <div className="grid gap-4 md:grid-cols-2">
          <article className="rounded-2xl border border-zinc-800 bg-darkCard p-5">
            <h2 className="mb-2 font-bold text-white">
              Verificación del canal
            </h2>
            <p className="text-sm leading-6 text-zinc-400">
              Conectarás con Twitch para demostrar que controlas
              la cuenta. No necesitamos tu contraseña ni permisos
              para gestionar retransmisiones, chat o moderación.
            </p>
          </article>

          <article className="rounded-2xl border border-zinc-800 bg-darkCard p-5">
            <h2 className="mb-2 font-bold text-white">
              Datos del canal
            </h2>
            <p className="text-sm leading-6 text-zinc-400">
              Consultaremos información disponible del canal,
              su actividad en directo y sus vídeos guardados.
              No inventaremos estadísticas ni completaremos
              datos desconocidos con ceros.
            </p>
          </article>

          <article className="rounded-2xl border border-zinc-800 bg-darkCard p-5">
            <h2 className="mb-2 font-bold text-white">
              Diseño personal
            </h2>
            <p className="text-sm leading-6 text-zinc-400">
              Podrás personalizar tu tarjeta y elegir entre
              formato vertical u horizontal para compartirla
              por tu cuenta.
            </p>
          </article>

          <article className="rounded-2xl border border-zinc-800 bg-darkCard p-5">
            <h2 className="mb-2 font-bold text-white">
              Promoción voluntaria
            </h2>
            <p className="text-sm leading-6 text-zinc-400">
              La participación en el escaparate es opcional.
              Requiere una autorización específica y una revisión
              editorial antes de su publicación.
            </p>
          </article>
        </div>

        <div className="rounded-2xl border border-zinc-800 bg-darkCard p-5">
          <h2 className="mb-2 font-bold text-white">
            Información y transparencia
          </h2>
          <p className="text-sm leading-6 text-zinc-400">
            Si Twitch no responde temporalmente, no presentaremos
            estadísticas antiguas como si fueran actuales.
            Cuando existan datos anteriores válidos, se identificarán
            como datos de la última actualización. Si no existen,
            indicaremos que los datos no están disponibles.
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => {
              window.location.assign('/api/pulse-card/oauth/start');
            }}
            className="rounded-xl bg-twitch px-5 py-3 text-sm font-bold text-white transition hover:brightness-110"
          >
            Conectar con Twitch
          </button>

          <button
            type="button"
            onClick={() => setStage('showcase')}
            className="rounded-xl border border-zinc-700 px-5 py-3 text-sm font-semibold text-zinc-300 transition hover:bg-zinc-800"
          >
            Volver a creadores
          </button>
        </div>
      </section>
    );
  }

  // Autorización básica, únicamente cuando todavía no está concedida.
  if (stage === 'consent' && pendingCreator) {
    const creatorName =
      pendingCreator.displayName ||
      pendingCreator.login ||
      'Canal verificado';

    const avatarUrl =
      pendingCreator.profileImageUrl ||
      pendingCreator.avatarUrl ||
      pendingCreator.avatar;

    return (
      <section className="flex-1 space-y-6">
        <header className="space-y-2">
          <span className="text-xs font-bold uppercase tracking-[0.2em] text-twitch">
            Pulse Card
          </span>

          <h1 className="text-3xl font-extrabold tracking-tight text-white">
            Cuenta verificada
          </h1>

          <p className="text-sm leading-6 text-zinc-400">
            Twitch ha confirmado la identidad del canal.
            Comprueba que se trata de tu cuenta y completa
            el paso de autorización básica.
          </p>
        </header>

        <div className="flex items-center gap-4 rounded-2xl border border-zinc-800 bg-darkCard p-5">
          {avatarUrl && (
            <img
              src={avatarUrl}
              alt=""
              className="h-16 w-16 rounded-full object-cover"
            />
          )}

          <div className="min-w-0">
            <h2 className="truncate text-lg font-bold text-white">
              {creatorName}
            </h2>

            {pendingCreator.login && (
              <p className="text-sm text-zinc-400">
                @{pendingCreator.login}
              </p>
            )}
          </div>
        </div>

        {basicConsentActive && (
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-200">
            La autorización básica ya está concedida.
            No necesitas aceptarla de nuevo.
          </div>
        )}

        {consentInfoLoading && (
          <p className="text-sm text-zinc-400">
            Cargando la autorización básica...
          </p>
        )}

        {consentInfoError && (
          <div
            role="alert"
            className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-200"
          >
            <p>{consentInfoError}</p>

            <button
              type="button"
              onClick={() => setConsentInfoRetry((count) => count + 1)}
              className="mt-3 font-semibold underline underline-offset-4"
            >
              Volver a cargar
            </button>
          </div>
        )}

        {consentInfo && (
          <form onSubmit={handleConsentSubmit} className="space-y-6">
            {!basicConsentActive && (
              <article className="space-y-4 rounded-2xl border border-zinc-800 bg-darkCard p-5">
                <div>
                  <h2 className="font-bold text-white">
                    Autorización básica
                  </h2>

                  <p className="mt-1 text-xs text-zinc-500">
                    Versión {consentInfo.basic.version}
                  </p>
                </div>

                <div className="max-h-80 overflow-y-auto rounded-xl border border-zinc-800 bg-black/20 p-4">
                  <p className="whitespace-pre-wrap text-sm leading-6 text-zinc-300">
                    {consentInfo.basic.text}
                  </p>
                </div>

                <label className="flex cursor-pointer items-start gap-3 text-sm leading-6 text-zinc-300">
                  <input
                    type="checkbox"
                    checked={acceptBasic}
                    onChange={(event) => {
                      setAcceptBasic(event.target.checked);
                      setConsentActionError('');
                    }}
                    className="mt-1 h-4 w-4 accent-purple-500"
                  />

                  <span>
                    He leído y acepto la autorización básica
                    para utilizar Pulse Card.
                  </span>
                </label>
              </article>
            )}

            {consentActionError && (
              <div
                role="alert"
                className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-200"
              >
                {consentActionError}
              </div>
            )}

            <div className="flex flex-wrap gap-3">
              <button
                type="submit"
                disabled={
                  submittingConsent ||
                  consentInfoLoading ||
                  (!basicConsentActive && !acceptBasic)
                }
                className="rounded-xl bg-twitch px-5 py-3 text-sm font-bold text-white transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {submittingConsent
                  ? 'Continuando...'
                  : basicConsentActive
                    ? 'Continuar'
                    : 'Aceptar y continuar'}
              </button>

              <button
                type="button"
                disabled={submittingConsent}
                onClick={() => setStage('showcase')}
                className="rounded-xl border border-zinc-700 px-5 py-3 text-sm font-semibold text-zinc-300 transition hover:bg-zinc-800 disabled:opacity-50"
              >
                Volver a creadores
              </button>
            </div>
          </form>
        )}
      </section>
    );
  }

  // Elección entre uso personal y posible promoción.
  if (stage === 'choice' && sessionReady && pendingCreator) {
    return (
      <section className="flex-1 space-y-6">
        <header className="space-y-2">
          <span className="text-xs font-bold uppercase tracking-[0.2em] text-twitch">
            Pulse Card
          </span>

          <h1 className="text-3xl font-extrabold tracking-tight text-white">
            ¿Cómo quieres utilizar Pulse Card?
          </h1>

          <p className="max-w-2xl text-sm leading-6 text-zinc-400">
            Puedes crear una tarjeta para compartirla por tu cuenta
            o consultar las condiciones para participar en el
            escaparate de StreamPulse.
          </p>
        </header>

        <div className="grid gap-4 md:grid-cols-2">
          <article className="space-y-4 rounded-2xl border border-purple-500/40 bg-darkCard p-5">
            <div>
              <h2 className="text-lg font-bold text-white">
                Quiero participar en la promoción
              </h2>

              <p className="mt-2 text-sm leading-6 text-zinc-400">
                La tarjeta promocional permite preparar un diseño
                vertical personalizado para su revisión editorial.
                Antes de habilitar este recorrido necesitamos
                completar una autorización específica para ese uso.
              </p>
            </div>

            <button
              type="button"
              onClick={() => enterStudio('promotion')}
              className="w-full rounded-xl bg-twitch px-5 py-3 text-sm font-bold text-white transition hover:brightness-110"
            >
              Consultar autorización promocional
            </button>
          </article>

          <article className="space-y-4 rounded-2xl border border-zinc-800 bg-darkCard p-5">
            <div>
              <h2 className="text-lg font-bold text-white">
                Solo quiero crear mi tarjeta
              </h2>

              <p className="mt-2 text-sm leading-6 text-zinc-400">
                Accede al estudio personal y elige entre formato
                vertical u horizontal. No se enviará ninguna
                tarjeta al escaparate.
              </p>
            </div>

            <button
              type="button"
              onClick={() => enterStudio('personal')}
              className="w-full rounded-xl border border-zinc-700 px-5 py-3 text-sm font-semibold text-zinc-200 transition hover:bg-zinc-800"
            >
              Crear tarjeta personal
            </button>
          </article>
        </div>

        <section className="space-y-4 rounded-2xl border border-zinc-800 bg-darkCard p-5">
          <div>
            <h2 className="text-lg font-bold text-white">
              Gestionar autorizaciones
            </h2>

            <p className="mt-2 text-sm leading-6 text-zinc-400">
              Puedes retirar tus autorizaciones cuando quieras.
              Cada acción tiene consecuencias diferentes.
            </p>
          </div>

          <div className="space-y-3 text-sm">
            <div className="flex items-center justify-between gap-4">
              <span className="text-zinc-300">
                Consentimiento básico
              </span>
              <span className="font-semibold text-emerald-400">
                {basicConsentActive ? 'Activo' : 'Inactivo'}
              </span>
            </div>

            <div className="flex items-center justify-between gap-4">
              <span className="text-zinc-300">
                Autorización promocional
              </span>
              <span
                className={`font-semibold ${
                  promoConsentActive
                    ? 'text-emerald-400'
                    : 'text-zinc-500'
                }`}
              >
                {promoConsentActive ? 'Activa' : 'Inactiva'}
              </span>
            </div>
          </div>

          {promoConsentActive && (
            <button
              type="button"
              disabled={Boolean(revokingConsent)}
              onClick={() => handleConsentRevoke('promo')}
              className="w-full rounded-xl border border-amber-700/60 px-5 py-3 text-sm font-semibold text-amber-300 transition hover:bg-amber-950/30 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {revokingConsent === 'promo'
                ? 'Revocando autorización...'
                : 'Revocar autorización promocional'}
            </button>
          )}

          <button
            type="button"
            disabled={Boolean(revokingConsent)}
            onClick={() => handleConsentRevoke('basic')}
            className="w-full rounded-xl border border-red-900/70 px-5 py-3 text-sm font-semibold text-red-300 transition hover:bg-red-950/30 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {revokingConsent === 'basic'
              ? 'Revocando consentimiento...'
              : 'Revocar consentimiento básico'}
          </button>

          {consentRevokeError && (
            <p role="alert" className="text-sm text-red-300">
              {consentRevokeError}
            </p>
          )}
        </section>

        {recoveryMessage && (
          <p role="alert" className="text-sm text-amber-300">
            {recoveryMessage}
          </p>
        )}

        <button
          type="button"
          onClick={() => setStage('showcase')}
          className="text-sm font-semibold text-zinc-400 underline underline-offset-4"
        >
          Volver a creadores
        </button>
      </section>
    );
  }

  // Autorización promocional vigente.
  if (
    stage === 'promo-authorization' &&
    sessionReady &&
    pendingCreator
  ) {
    const promoConsentCurrent =
      promoConsentActive &&
      promoConsentVersion === consentInfo?.promo?.version;
    return (
      <section className="flex-1 space-y-6">
        <header className="space-y-2">
          <span className="text-xs font-bold uppercase tracking-[0.2em] text-twitch">
            Pulse Card
          </span>

          <h1 className="text-3xl font-extrabold tracking-tight text-white">
            Autorización promocional
          </h1>

          <p className="text-sm leading-6 text-zinc-400">
            Revisa las condiciones para solicitar la incorporación
            de tu tarjeta vertical personalizada al escaparate
            de StreamPulse.
          </p>
        </header>

        {consentInfoLoading && (
          <p className="text-sm text-zinc-400">
            Cargando la autorización promocional...
          </p>
        )}

        {consentInfoError && (
          <div
            role="alert"
            className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-200"
          >
            <p>{consentInfoError}</p>

            <button
              type="button"
              onClick={() => setConsentInfoRetry((count) => count + 1)}
              className="mt-3 font-semibold underline underline-offset-4"
            >
              Volver a cargar
            </button>
          </div>
        )}

        {consentInfo?.promo && (
          <form
            onSubmit={handlePromoConsentSubmit}
            className="space-y-6"
          >
            <article className="space-y-4 rounded-2xl border border-zinc-800 bg-darkCard p-5">
              <div>
                <h2 className="font-bold text-white">
                  Condiciones de participación
                </h2>

                <p className="mt-1 text-xs text-zinc-500">
                  Versión {consentInfo.promo.version}
                </p>
              </div>

              <div className="max-h-96 overflow-y-auto rounded-xl border border-zinc-800 bg-black/20 p-4">
                <p className="whitespace-pre-wrap text-sm leading-6 text-zinc-300">
                  {consentInfo.promo.text}
                </p>
              </div>

              {promoConsentCurrent ? (
              <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-200">
                Ya tienes registrada la autorización promocional
                de esta versión. No necesitas aceptarla de nuevo.
              </div>
              ) : (
                <label className="flex cursor-pointer items-start gap-3 text-sm leading-6 text-zinc-300">
                  <input
                    type="checkbox"
                    checked={acceptPromo}
                    onChange={(event) => {
                      setAcceptPromo(event.target.checked);
                      setConsentActionError('');
                    }}
                    className="mt-1 h-4 w-4 accent-purple-500"
                  />

                  <span>
                    He leído y acepto expresamente la autorización
                    promocional para solicitar la incorporación
                    de mi tarjeta al escaparate de StreamPulse.
                  </span>
                </label>
              )}
            </article>

            {consentActionError && (
              <div
                role="alert"
                className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-200"
              >
                {consentActionError}
              </div>
            )}

            <div className="flex flex-wrap gap-3">
              <button
                type="submit"
                disabled={
                  submittingConsent ||
                  consentInfoLoading ||
                  (!promoConsentCurrent && !acceptPromo)
                }
                className="rounded-xl bg-twitch px-5 py-3 text-sm font-bold text-white transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {submittingConsent
                  ? 'Continuando...'
                  : 'Continuar al estudio vertical'}
              </button>

              <button
                type="button"
                disabled={submittingConsent}
                onClick={() => {
                  setAcceptPromo(false);
                  setConsentActionError('');
                  enterStudio('personal');
                }}
                className="rounded-xl border border-zinc-700 px-5 py-3 text-sm font-semibold text-zinc-300 transition hover:bg-zinc-800 disabled:opacity-50"
              >
                Crear tarjeta personal
              </button>

              <button
                type="button"
                disabled={submittingConsent}
                onClick={() => {
                  setAcceptPromo(false);
                  setConsentActionError('');
                  setStage('choice');
                }}
                className="rounded-xl border border-zinc-700 px-5 py-3 text-sm font-semibold text-zinc-300 transition hover:bg-zinc-800 disabled:opacity-50"
              >
                Volver
              </button>
            </div>
          </form>
        )}
      </section>
    );
  }
  return null;
}
