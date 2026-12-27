
import React, { useEffect, useRef, useState } from 'react';

const DEFAULT_SUBJECT =
'Hemos elegido tu canal para Streamer de la Semana – StreamPulse';


function createMessage(channel) {
  return `¡Hola, ${channel.displayName}!

Soy Luis Galacho, del proyecto StreamPulse.

Te escribo porque hemos elegido tu canal para proponerte como uno de los primeros participantes de nuestra iniciativa «Streamer de la Semana».

El canal que hemos elegido para esta nominación es:
${channel.channelUrl}

StreamPulse es un proyecto gratuito e independiente relacionado con Twitch y el descubrimiento de creadores de contenido.

Con «Streamer de la Semana» queremos dar visibilidad a distintos creadores y ayudar a la comunidad a descubrir nuevos canales. Nos gustaría contar contigo en esta primera etapa y que formaras parte del grupo de pioneros de la iniciativa.

La participación es completamente gratuita y voluntaria. No queremos prometer cifras de visitas ni seguidores, porque dependerán de muchos factores.

Si te interesa la propuesta, estaré encantado de explicarte cómo funciona la iniciativa y los pasos para participar. Antes de publicar cualquier ficha, te facilitaremos su contenido para que puedas revisarlo.

Puedes conocer mejor el proyecto aquí:
https://streampulsedashboard.vercel.app/

También puedes consultar nuestra política de privacidad:
https://streampulsedashboard.vercel.app/privacidad

Muchas gracias por tu tiempo.

Un saludo,

Luis Galacho
Proyecto StreamPulse
https://streampulsedashboard.vercel.app/`;
}



const DEFAULT_PRIVATE_SUBJECT =
  'Tu invitación privada a Streamer de la Semana – StreamPulse';

const DEFAULT_PRIVATE_LINK =
  'https://streampulsedashboard.vercel.app/autorizacion?token={{TOKEN_PENDIENTE}}';

const DEFAULT_PRIVATE_PASSWORD = '{{CONTRASENA_PENDIENTE}}';

function createPrivateInvitationMessage(channel, privateLink, password) {
  return `¡Hola de nuevo, ${channel.displayName}!

Muchas gracias por tu respuesta y por tu interés en participar en «Streamer de la Semana» de StreamPulse.

Queremos tratar tu canal con cuidado y atención, y procurar que esta iniciativa te aporte la mayor visibilidad y repercusión posible. No obstante, no podemos garantizar resultados concretos, ya que dependen de distintos factores.

La invitación corresponde al siguiente canal, que hemos verificado en Twitch:

${channel.displayName}
${channel.channelUrl}

Para continuar, puedes acceder al procedimiento privado de autorización desde este enlace:

${privateLink}

Tu contraseña personal es:

${password}

El acceso es individual. Dispones de un máximo de tres intentos para completar el procedimiento de autorización. Si no consigues completarlo dentro de esos intentos o pierdes la contraseña, podrás solicitar una nueva para continuar con otras credenciales.

Durante el procedimiento podrás consultar las condiciones, indicar tus preferencias y formalizar la autorización para el uso de todos los elementos que formarán parte de tu ficha: fotografía, avatar, logo y descripción.

Cuando recibamos el procedimiento completado y los materiales necesarios —la imagen y el texto de presentación—, te enviaremos una copia de la autorización formalizada como justificante.

En los días siguientes te comunicaremos la fecha prevista de publicación y te facilitaremos una vista previa completa de la ficha para que puedas revisar cómo quedará presentada.

Muchas gracias por confiar en StreamPulse. Te deseamos muchos éxitos.

Un saludo,

Luis Galacho
Proyecto StreamPulse
https://streampulsedashboard.vercel.app/`;
}


const DEFAULT_MESSAGE = `¡Hola!

Soy Luis Galacho, del proyecto StreamPulse.

Me gustaría presentarte una iniciativa que estamos poniendo en marcha: «Streamer de la Semana».

Se trata de una propuesta gratuita e independiente relacionada con Twitch, cuyo objetivo es dar visibilidad a distintos creadores y ayudar a la comunidad a descubrir nuevos canales.

Estamos preparando un pequeño grupo de creadores pioneros para esta primera etapa.

Si te interesa conocer nuestra propuesta, puedes visitar StreamPulse:
https://streampulsedashboard.vercel.app/

También puedes consultar nuestra política de privacidad:
https://streampulsedashboard.vercel.app/privacidad

Un saludo,

Luis Galacho
Proyecto StreamPulse
https://streampulsedashboard.vercel.app/`;

export default function StreamerInvitationsPanel() {
  const [channelUrl, setChannelUrl] = useState('');
  const [channel, setChannel] = useState(null);
  const [recipientEmail, setRecipientEmail] = useState('');
  const [subject, setSubject] = useState(DEFAULT_SUBJECT);
  const [message, setMessage] = useState(DEFAULT_MESSAGE);

  const [privateRecipientEmail, setPrivateRecipientEmail] = useState('');
  const [privateSubject, setPrivateSubject] = useState(DEFAULT_PRIVATE_SUBJECT);
  const [privateLink, setPrivateLink] = useState(DEFAULT_PRIVATE_LINK);
  const [privatePassword, setPrivatePassword] = useState(DEFAULT_PRIVATE_PASSWORD);
  const [privateMessage, setPrivateMessage] = useState('');
  const [preparationReceipt, setPreparationReceipt] = useState('');
  const [preparingInvitation, setPreparingInvitation] = useState(false);
  const [preparationError, setPreparationError] = useState('');
  const [registeringInvitation, setRegisteringInvitation] = useState(false);
  const [registrationError, setRegistrationError] = useState('');
  const [registrationData, setRegistrationData] = useState(null);
  const [remainingSeconds, setRemainingSeconds] = useState(0);
  const [waitStartedAt, setWaitStartedAt] = useState(null);
  const [waitCompleted, setWaitCompleted] = useState(false);

  const [verifying, setVerifying] = useState(false);
  const [verificationError, setVerificationError] = useState('');
  const [copyStatus, setCopyStatus] = useState('');
  const [invitationStatus, setInvitationStatus] = useState(null);
  const [loadingInvitationStatus, setLoadingInvitationStatus] = useState(false);
  const [invitationStatusError, setInvitationStatusError] = useState('');
  const [privateCopyStep, setPrivateCopyStep] = useState(0);


  const verificationId = useRef(0);
  async function loadInvitationStatus(login, currentVerificationId) {
    setLoadingInvitationStatus(true);
    setInvitationStatusError('');
    setInvitationStatus(null);

    try {
      const params = new URLSearchParams({
        twitch_login: login,
      });

      const response = await fetch(
        `/api/streamer-invitation-status?${params.toString()}`,
        {
          method: 'GET',
          credentials: 'same-origin',
          cache: 'no-store',
          headers: {
            Accept: 'application/json',
          },
        }
      );

      let data;

      try {
        data = await response.json();
      } catch {
        throw new Error('El servidor devolvió una respuesta no válida.');
      }

      if (!response.ok) {
        throw new Error(
          data.error || 'No se pudo consultar el historial del canal.'
        );
      }

      if (currentVerificationId !== verificationId.current) {
        return;
      }

      setInvitationStatus(data);
    } catch (error) {
      if (currentVerificationId !== verificationId.current) {
        return;
      }

      setInvitationStatusError(
        error.message || 'No se pudo consultar el historial del canal.'
      );
    } finally {
      if (currentVerificationId === verificationId.current) {
        setLoadingInvitationStatus(false);
      }
    }
  }

  useEffect(() => {
    if (!waitStartedAt || waitCompleted) return;

    const updateCountdown = () => {
      const availableAt = waitStartedAt + 5 * 60 * 1000;

      const remaining = Math.max(
        0,
        Math.ceil((availableAt - Date.now()) / 1000)
      );

      setRemainingSeconds(remaining);

      if (remaining === 0) {
        setWaitCompleted(true);
      }
    };

    updateCountdown();

    const intervalId = setInterval(updateCountdown, 1000);

    return () => clearInterval(intervalId);
  }, [waitStartedAt, waitCompleted]);


  const channelVerified =
    Boolean(channel) &&
    channel.verifiedUrl === channelUrl.trim();

  function handleChannelUrlChange(value) {
    resetPrivateCopyFlow();
    verificationId.current += 1;

    setChannelUrl(value);
    setChannel(null);
    setRecipientEmail('');
    setSubject(DEFAULT_SUBJECT);
    setMessage(DEFAULT_MESSAGE);
    setPrivateRecipientEmail('');
    setPrivateSubject(DEFAULT_PRIVATE_SUBJECT);
    setPrivateLink(DEFAULT_PRIVATE_LINK);
    setPrivatePassword(DEFAULT_PRIVATE_PASSWORD);
    setPrivateMessage('');
    setPreparationReceipt('');
    setPreparationError('');
    setVerificationError('');
    setCopyStatus('');
    setInvitationStatus(null);
    setInvitationStatusError('');
    setLoadingInvitationStatus(false);
    setVerifying(false);
    setPreparingInvitation(false);
    setWaitStartedAt(null);
    setRemainingSeconds(0);
    setWaitCompleted(false);
  }

  async function verifyChannel() {
    resetPrivateCopyFlow();
    const normalizedUrl = channelUrl.trim();

    if (!normalizedUrl) {
      setVerificationError('Introduce la URL del canal de Twitch.');
      return;
    }

    const currentVerificationId = ++verificationId.current;

    setChannel(null);
    setVerificationError('');
    setCopyStatus('');
    setInvitationStatus(null);
    setInvitationStatusError('');
    setLoadingInvitationStatus(false);
    setPreparationReceipt('');
    setPreparationError('');
    setPrivateLink(DEFAULT_PRIVATE_LINK);
    setPrivatePassword(DEFAULT_PRIVATE_PASSWORD);
    setPrivateMessage('');

    setWaitStartedAt(null);
    setRemainingSeconds(0);
    setWaitCompleted(false);
    setRegistrationData(null);
    setRegistrationError('');

    setVerifying(true);

    try {
      const response = await fetch('/api/verify-streamer', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          channelUrl: normalizedUrl,
        }),
      });

      let data;

      try {
        data = await response.json();
      } catch {
        throw new Error('El servidor devolvió una respuesta no válida.');
      }

      if (!response.ok || !data.found || !data.channel) {
        throw new Error(
          data.error || 'No se ha podido verificar el canal.'
        );
      }

      if (currentVerificationId !== verificationId.current) {
        return;
      }

      const verifiedChannel = {
        ...data.channel,
        verifiedUrl: normalizedUrl,
      };

      setChannel(verifiedChannel);
      setRecipientEmail('');
      setSubject(DEFAULT_SUBJECT);
      setMessage(createMessage(verifiedChannel));
      await loadInvitationStatus(
        verifiedChannel.login,
        currentVerificationId
      );

      if (currentVerificationId !== verificationId.current) {
        return;
      }

      setPrivateRecipientEmail('');
      setPrivateSubject(DEFAULT_PRIVATE_SUBJECT);
      setPrivateLink(DEFAULT_PRIVATE_LINK);
      setPrivatePassword(DEFAULT_PRIVATE_PASSWORD);
      setPrivateMessage(
        createPrivateInvitationMessage(
          verifiedChannel,
          DEFAULT_PRIVATE_LINK,
          DEFAULT_PRIVATE_PASSWORD
        )
      );
    } catch (error) {
      if (currentVerificationId !== verificationId.current) {
        return;
      }

      setChannel(null);
      setVerificationError(
        error.message ||
          'No se ha podido verificar el canal. Inténtalo de nuevo.'
      );
    } finally {
      if (currentVerificationId === verificationId.current) {
        setVerifying(false);
        setPreparingInvitation(false);
      }
    }
  }

  async function copyText(label, value) {
    if (!channelVerified || !value.trim()) return;

    try {
      await navigator.clipboard.writeText(value);
      setCopyStatus(`${label} copiado.`);
    } catch {
      setCopyStatus(
        'No se ha podido copiar. Puedes seleccionar el texto manualmente.'
      );
    }
  }

  function resetPrivateCopyFlow() {
    setPrivateCopyStep(0);
    setWaitStartedAt(null);
    setRemainingSeconds(0);
    setWaitCompleted(false);
    setRegistrationData(null);
    setRegistrationError('');
  }

  async function copyPrivateStep(step, label, value) {
    if (!channelVerified || !value.trim()) return;
    if (step !== privateCopyStep + 1) return;

    try {
      await navigator.clipboard.writeText(value);
      setPrivateCopyStep(step);
      setCopyStatus(`${label} copiado.`);
    } catch {
      setCopyStatus('No se ha podido copiar. Puedes seleccionar el texto manualmente.');
    }
  }

  async function prepareInvitation() {
    if (!channelVerified) {
      setPreparationError('Primero debes verificar el canal.');
      return;
    }

    if (!privateRecipientEmail.trim()) {
      setPreparationError('Introduce el correo electrónico del creador.');
      return;
    }

    resetPrivateCopyFlow();

    setPreparingInvitation(true);
    setPreparationError('');
    setRegistrationData(null);
    setRegistrationError('');
    setPreparationReceipt('');
    setCopyStatus('');
    setWaitStartedAt(null);
    setRemainingSeconds(0);
    setWaitCompleted(false);
    setPrivateLink(DEFAULT_PRIVATE_LINK);
    setPrivatePassword(DEFAULT_PRIVATE_PASSWORD);

    const currentVerificationId = verificationId.current;

    try {
      const response = await fetch('/api/prepare-streamer-invitation', {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          twitch_login: channel.login,
          email: recipientEmail.trim(),
          contact_email: privateRecipientEmail.trim(),
        }),
        cache: 'no-store',
      });

      if (currentVerificationId !== verificationId.current) {
        return;
      }

      let data;

      try {
        data = await response.json();
      } catch {
        throw new Error('El servidor devolvió una respuesta no válida.');
      }

      if (currentVerificationId !== verificationId.current) {
        return;
      }

      if (!response.ok) {
        throw new Error(
          data.error || 'No se pudo preparar la invitación.'
        );
      }

      if (
        !data.password ||
        !data.invitation_url ||
        !data.preparation_receipt
      ) {
        throw new Error('La respuesta del servidor está incompleta.');
      }

      setPrivateLink(data.invitation_url);
      setPrivatePassword(data.password);
      setPreparationReceipt(data.preparation_receipt);

      setPrivateMessage(
        createPrivateInvitationMessage(
          channel,
          data.invitation_url,
          data.password
        )
      );

    } catch (error) {
      if (currentVerificationId !== verificationId.current) {
        return;
      }

      setPreparationError(
        error.message || 'No se pudo preparar la invitación.'
      );
    } finally {
      if (currentVerificationId === verificationId.current) {
        setPreparingInvitation(false);
      }
    }
  }

  function startInvitationWait() {
    if (
      !channelVerified ||
      !preparationReceipt ||
      privateCopyStep !== 3
    ) {
      setRegistrationError(
        'Debes copiar los tres elementos en Proton y activar el selector después de enviar el correo.'
      );
      return;
    }

    setRegistrationError('');
    setRegistrationData(null);
    setWaitCompleted(false);
    setRemainingSeconds(300);
    setWaitStartedAt(Date.now());
  }

  function toggleInvitationWait() {
    if (waitStartedAt) {
      setWaitStartedAt(null);
      setRemainingSeconds(0);
      setWaitCompleted(false);
      setRegistrationError('');
      return;
    }

    startInvitationWait();
  }

  async function registerInvitation() {
    if (
      !channelVerified ||
      !preparationReceipt ||
      privateCopyStep !== 3 ||
      !waitCompleted ||
      remainingSeconds > 0
    ) {
      setRegistrationError(
        'Primero debes verificar el canal y preparar la invitación.'
      );
      return;
    }

    setRegisteringInvitation(true);
    setRegistrationError('');
    setRegistrationData(null);
    setCopyStatus('');

    const currentVerificationId = verificationId.current;

    try {
      const response = await fetch('/api/start-streamer-invitation', {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          preparation_receipt: preparationReceipt,
        }),
        cache: 'no-store',
      });

      let data;

      try {
        data = await response.json();
      } catch {
        throw new Error('El servidor devolvió una respuesta no válida.');
      }

      if (currentVerificationId !== verificationId.current) {
        return;
      }

      if (!response.ok || !data.ok) {
        throw new Error(
          data.error || data.error_code ||
            'No se pudo registrar la invitación.'
        );
      }

      setRegistrationData(data);
      await loadInvitationStatus(
        verifiedChannel.login,
        currentVerificationId
      );
    } catch (error) {
      if (currentVerificationId !== verificationId.current) {
        return;
      }

      setRegistrationError(
        error.message || 'No se pudo registrar la invitación.'
      );
    } finally {
      if (currentVerificationId === verificationId.current) {
        setRegisteringInvitation(false);
      }
    }
  }

  function updateField(setter, value) {
    setter(value);
    setCopyStatus('');
  }

  return (
    <section className="space-y-6">
      <div>
        <h3 className="text-xl font-bold text-zinc-100">
          Gestión de invitaciones
        </h3>
        <p className="mt-2 text-sm leading-6 text-zinc-400">
          Contacto inicial con creadores y gestión de invitaciones privadas
          a Streamer de la Semana.
        </p>
      </div>

      {/* FASE 1: PRESENTACIÓN PROMOCIONAL */}
      <div className="rounded-xl border border-zinc-700 bg-zinc-950 p-5 space-y-5">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h4 className="text-base font-semibold text-zinc-100">
              Fase 1 · Presentación promocional
            </h4>
            <span className="rounded-full bg-emerald-900/40 px-2.5 py-1 text-xs font-medium text-emerald-400">
              Contacto inicial
            </span>
          </div>
          <p className="mt-2 text-sm leading-6 text-zinc-400">
            Prepara un correo personal para presentar StreamPulse y explicar
            la iniciativa al creador.
          </p>
        </div>

        <div className="space-y-2">
          <label
            htmlFor="invitation-channel"
            className="block text-sm font-medium text-zinc-300"
          >
            Canal de Twitch
          </label>
          <input
            id="invitation-channel"
            type="url"
            value={channelUrl}
            onChange={(event) =>
              handleChannelUrlChange(event.target.value)
            }
            placeholder="https://www.twitch.tv/usuario"
            disabled={verifying || preparingInvitation}
            className="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-emerald-600 focus:outline-none disabled:opacity-50"
          />
          <p className="text-xs text-zinc-500">
            Si cambias de canal, se borrarán los datos y la personalización
            anteriores.
          </p>
        </div>

        <button
          type="button"
          onClick={verifyChannel}
          disabled={verifying || !channelUrl.trim()}
          className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-600 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {verifying ? 'Verificando canal...' : 'Verificar canal'}
        </button>

        {verificationError && (
          <div
            role="alert"
            className="rounded-lg border border-red-900/60 bg-red-950/30 p-3 text-sm text-red-300"
          >
            {verificationError}
          </div>
        )}

        <div className="rounded-lg border border-dashed border-zinc-700 bg-zinc-900/50 p-4 space-y-3">
          <p className="text-sm font-medium text-zinc-300">
            Datos del creador
          </p>

          {channelVerified ? (
            <div className="flex items-center gap-4">
              {channel.profileImageUrl && (
                <img
                  src={channel.profileImageUrl}
                  alt={`Avatar de ${channel.displayName}`}
                  className="h-16 w-16 rounded-full border border-zinc-700 object-cover"
                />
              )}

              <div className="min-w-0 space-y-1">
                <p className="font-semibold text-zinc-100">
                  {channel.displayName}
                </p>
                <p className="text-sm text-zinc-400">
                  @{channel.login}
                </p>
                <a
                  href={channel.channelUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm text-emerald-400 hover:text-emerald-300"
                >
                  Abrir canal de Twitch
                </a>
              </div>
            </div>
          ) : (
            <p className="text-sm text-zinc-500">
              {verifying
                ? 'Comprobando los datos del canal...'
                : 'Los datos del creador aparecerán aquí cuando Twitch confirme el canal.'}
            </p>
          )}
        </div>

        <div className="space-y-2">
          <label
            htmlFor="invitation-recipient"
            className="block text-sm font-medium text-zinc-300"
          >
            Correo electrónico del destinatario
          </label>
          <input
            id="invitation-recipient"
            type="email"
            value={recipientEmail}
            onChange={(event) => {
              const value = event.target.value;

              updateField(setRecipientEmail, value);
              resetPrivateCopyFlow();

              setPreparationReceipt('');
              setPreparationError('');
              setWaitStartedAt(null);
              setRemainingSeconds(0);
              setRegistrationData(null);
              setRegistrationError('');
              setWaitCompleted(false);
              setPrivateLink(DEFAULT_PRIVATE_LINK);
              setPrivatePassword(DEFAULT_PRIVATE_PASSWORD);
              setPrivateMessage('');
              setCopyStatus('');
            }}
            placeholder="correo@ejemplo.com"
            autoComplete="off"
            disabled={
              !channelVerified ||
              preparingInvitation ||
              Boolean(registrationData)
            }
            className="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-emerald-600 focus:outline-none disabled:cursor-not-allowed disabled:opacity-40"
          />
          <p className="text-xs text-zinc-500">
            Se introduce manualmente. Al cambiar de canal se borrará.
            No se guardará en StreamPulse.
          </p>
          <button
            type="button"
            onClick={() => copyText('Destinatario', recipientEmail)}
            disabled={!channelVerified || !recipientEmail.trim()}
            className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-600 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Copiar destinatario
          </button>
        </div>

        <div className="border-t border-zinc-800 pt-5 space-y-4">
          <div>
            <h5 className="text-sm font-semibold text-zinc-200">
              Correo de presentación
            </h5>
            <p className="mt-1 text-xs text-zinc-500">
              El mensaje se personaliza con los datos del canal verificado.
              Puedes editarlo antes de copiarlo a Proton.
            </p>
          </div>

          <div className="space-y-2">
            <label
              htmlFor="invitation-subject"
              className="block text-sm font-medium text-zinc-300"
            >
              Asunto
            </label>
            <input
              id="invitation-subject"
              type="text"
              value={subject}
              onChange={(event) =>
                updateField(setSubject, event.target.value)
              }
              disabled={!channelVerified}
              className="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-zinc-100 focus:border-emerald-600 focus:outline-none disabled:cursor-not-allowed disabled:opacity-40"
            />
            <button
              type="button"
              onClick={() => copyText('Asunto', subject)}
              disabled={!channelVerified || !subject.trim()}
              className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-600 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Copiar asunto
            </button>
          </div>

          <div className="space-y-2">
            <label
              htmlFor="invitation-message"
              className="block text-sm font-medium text-zinc-300"
            >
              Mensaje
            </label>
            <textarea
              id="invitation-message"
              value={message}
              onChange={(event) =>
                updateField(setMessage, event.target.value)
              }
              rows={22}
              disabled={!channelVerified}
              className="w-full resize-y rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-3 text-sm leading-6 text-zinc-100 focus:border-emerald-600 focus:outline-none disabled:cursor-not-allowed disabled:opacity-40"
            />
            <button
              type="button"
              onClick={() => copyText('Mensaje', message)}
              disabled={!channelVerified || !message.trim()}
              className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-600 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Copiar mensaje
            </button>
          </div>

          {copyStatus && (
            <p role="status" className="text-sm text-emerald-400">
              {copyStatus}
            </p>
          )}
        </div>

        <p className="text-xs leading-5 text-zinc-500">
          Esta fase es exclusivamente promocional. No crea invitaciones
          privadas ni registra el destinatario, el envío o las respuestas
          en StreamPulse. El correo se envía manualmente desde Proton.
        </p>
      </div>

      {/* FASE 2: INVITACIÓN PRIVADA */}
      <div className="rounded-xl border border-zinc-700 bg-zinc-950 p-5 space-y-5">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h4 className="text-base font-semibold text-zinc-100">
              Fase 2 · Invitación privada
            </h4>
            <span className="rounded-full bg-emerald-900/40 px-2.5 py-1 text-xs font-medium text-emerald-400">
              Acceso formal
            </span>
          </div>
          <p className="mt-2 text-sm leading-6 text-zinc-400">
            Cuando el creador manifieste interés, podrás preparar su
            invitación privada y facilitarle el acceso al procedimiento
            de autorización.
          </p>
        </div>

        <div className="space-y-2">
          <label
            htmlFor="private-invitation-recipient"
            className="block text-sm font-medium text-zinc-300"
          >
            Correo electrónico de respuesta
          </label>
          <input
            id="private-invitation-recipient"
            type="email"
            value={privateRecipientEmail}
            onChange={(event) => {
              const value = event.target.value;

              updateField(setPrivateRecipientEmail, value);
              resetPrivateCopyFlow();

              setPreparationReceipt('');
              setPreparationError('');
              setWaitStartedAt(null);
              setRemainingSeconds(0);
              setRegistrationData(null);
              setRegistrationError('');
              setWaitCompleted(false);
              setPrivateLink(DEFAULT_PRIVATE_LINK);
              setPrivatePassword(DEFAULT_PRIVATE_PASSWORD);
              setPrivateMessage('');
              setCopyStatus('');
            }}
            placeholder="correo@ejemplo.com"
            autoComplete="off"
            disabled={!channelVerified || preparingInvitation || Boolean(registrationData)}
            className="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-emerald-600 focus:outline-none disabled:cursor-not-allowed disabled:opacity-40"
          />
          <p className="text-xs text-zinc-500">
            Introduce la dirección desde la que el creador te ha respondido.
            Puede ser distinta de la utilizada en el primer contacto. No se
            guarda ni se registra en esta fase.
          </p>
        </div>

        <div className="rounded-lg border border-zinc-700 bg-zinc-900/50 p-4 space-y-3">
        <div>
          <p className="text-sm font-semibold text-zinc-200">
            Preparar invitación privada
          </p>
          <p className="mt-1 text-xs leading-5 text-zinc-400">
          Se generarán una contraseña única y un enlace privado. El justificante de preparación es interno y no se envía al creador. Todavía no se registrará la invitación.
          </p>
        </div>

        <button
          type="button"
          onClick={prepareInvitation}
          disabled={
            !channelVerified ||
            !privateRecipientEmail.trim() ||
            preparingInvitation
          }
          className="rounded-lg bg-indigo-700 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-600 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {preparingInvitation
            ? 'Preparando invitación…'
            : 'Generar credenciales de invitación'}
        </button>

        {preparationError && (
          <p role="alert" className="text-sm text-red-400">
            {preparationError}
          </p>
        )}

        {preparationReceipt && (
          <p role="status" className="text-sm text-emerald-400">
            Credenciales generadas correctamente. Ya puedes revisar el correo.
          </p>
        )}
        </div>

        <div className="space-y-2">
          <label
            htmlFor="private-invitation-link"
            className="block text-sm font-medium text-zinc-300"
          >
            Enlace privado (provisional)
          </label>
          <input
            id="private-invitation-link"
            type="text"
            value={privateLink}
            onChange={(event) => {
              const value = event.target.value;
              setPrivateLink(value);
              if (channel) {
                setPrivateMessage(
                  createPrivateInvitationMessage(channel, value, privatePassword)
                );
              }
              setCopyStatus('');
            }}
            disabled={!preparationReceipt}
            readOnly
            className="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-zinc-100 focus:border-emerald-600 focus:outline-none disabled:cursor-not-allowed disabled:opacity-40"
          />
        </div>

        <div className="space-y-2">
          <label
            htmlFor="private-invitation-password"
            className="block text-sm font-medium text-zinc-300"
          >
            Contraseña personal (provisional)
          </label>
          <input
            id="private-invitation-password"
            type="text"
            value={privatePassword}
            onChange={(event) => {
              const value = event.target.value;
              setPrivatePassword(value);
              if (channel) {
                setPrivateMessage(
                  createPrivateInvitationMessage(channel, privateLink, value)
                );
              }
              setCopyStatus('');
            }}
            disabled={!preparationReceipt}
            readOnly
            className="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-zinc-100 focus:border-emerald-600 focus:outline-none disabled:cursor-not-allowed disabled:opacity-40"
          />
        </div>

        <div className="border-t border-zinc-800 pt-5 space-y-4">
          <div>
            <h5 className="text-sm font-semibold text-zinc-200">
              Segundo correo · Invitación privada
            </h5>
            <p className="mt-1 text-xs text-zinc-500">
              Identifica el canal verificado e incluye el acceso privado.
              Puedes revisar y editar el texto antes de copiarlo a Proton.
            </p>
          </div>

          <div className="space-y-2">
            <label
              htmlFor="private-invitation-subject"
              className="block text-sm font-medium text-zinc-300"
            >
              Asunto
            </label>
            <input
              id="private-invitation-subject"
              type="text"
              value={privateSubject}
              onChange={(event) => {
                updateField(setPrivateSubject, event.target.value);
                resetPrivateCopyFlow();
              }}
              disabled={
                !channelVerified ||
                preparingInvitation ||
                Boolean(registrationData)
              }
              className="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-zinc-100 focus:border-emerald-600 focus:outline-none disabled:cursor-not-allowed disabled:opacity-40"
            />
            <button
              type="button"
              onClick={() => copyPrivateStep(1, 'Asunto de la invitación', privateSubject)}
              disabled={!channelVerified || !privateSubject.trim() || privateCopyStep !== 0}
              className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-600 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Copiar asunto
            </button>
          </div>

          <div className="space-y-2">
            <label
              htmlFor="private-invitation-message"
              className="block text-sm font-medium text-zinc-300"
            >
              Mensaje
            </label>
            <textarea
              id="private-invitation-message"
              value={privateMessage}
              onChange={(event) => {
                updateField(setPrivateMessage, event.target.value);
                resetPrivateCopyFlow();
              }}
              rows={28}
              disabled={
                !channelVerified ||
                preparingInvitation ||
                Boolean(registrationData)
              }
              className="w-full resize-y rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-3 text-sm leading-6 text-zinc-100 focus:border-emerald-600 focus:outline-none disabled:cursor-not-allowed disabled:opacity-40"
            />
            <button
              type="button"
              onClick={() => copyPrivateStep(2, 'Mensaje de la invitación', privateMessage)}
              disabled={
                !channelVerified ||
                !preparationReceipt ||
                !privateMessage.trim() ||
                privateCopyStep !== 1
              }
              className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-600 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Copiar mensaje
            </button>

            <button
            type="button"
            onClick={() => copyPrivateStep(3, 'Destinatario de la invitación', privateRecipientEmail)}
            disabled={
              !channelVerified ||
              !privateRecipientEmail.trim() ||
              privateCopyStep !== 2
            }
            className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-600 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Copiar destinatario
          </button>
          </div>
        </div>

        {copyStatus && (
          <p role="status" className="text-sm text-emerald-400">
            {copyStatus}
          </p>
        )}

        <p className="text-sm text-zinc-400">
        Cuando hayas pegado los tres elementos en Proton y enviado el correo,
        activa el selector para iniciar la espera de cinco minutos.
      </p>
        <label className="flex items-center justify-between gap-4 rounded-lg border border-zinc-700 bg-zinc-900 p-4">
        <span className="text-sm font-medium text-zinc-300">
          Activar espera de 5 minutos
        </span>
        <input
          type="checkbox"
          role="switch"
          checked={Boolean(waitStartedAt)}
          onChange={toggleInvitationWait}
          disabled={
            !channelVerified ||
            !preparationReceipt ||
            privateCopyStep !== 3 ||
            Boolean(registrationData)
          }
          className="peer sr-only"
        />

        <span className="relative h-6 w-11 shrink-0 rounded-full bg-zinc-600 transition-colors after:absolute after:left-1 after:top-1 after:h-4 after:w-4 after:rounded-full after:bg-white after:transition-transform peer-checked:bg-indigo-600 peer-checked:after:translate-x-5 peer-disabled:cursor-not-allowed peer-disabled:opacity-40" />
        </label>

        <div className="rounded-lg border border-zinc-700 bg-zinc-900 p-4 space-y-2">
          <p className="text-sm font-medium text-zinc-300">
            Margen para comprobar el envío
          </p>

          <p className="text-sm text-zinc-500">
            Después de enviar el correo desde Proton, inicia la espera.
            Al terminar, podrás registrar la invitación en Supabase.
          </p>

          <p className="text-lg font-semibold tabular-nums text-zinc-400">
            {waitCompleted
              ? '00:00'
              : waitStartedAt
                ? `${String(Math.floor(remainingSeconds / 60)).padStart(2, '0')}:${String(remainingSeconds % 60).padStart(2, '0')}`
                : '--:--'}
          </p>

          <p className="text-xs text-zinc-500">
            Si recibes un rechazo, no registres la invitación hasta resolver la incidencia.
          </p>
        </div>

        <button
        type="button"
        onClick={registerInvitation}
        disabled={
          !channelVerified ||
          !preparationReceipt ||
          privateCopyStep !== 3 ||
          !waitCompleted ||
          remainingSeconds > 0 ||
          registeringInvitation ||
          Boolean(registrationData)
        }
        className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-600 disabled:cursor-not-allowed disabled:opacity-40"
        >
        {registeringInvitation
          ? 'Registrando invitación…'
          : 'Confirmar y registrar invitación'}
        </button>
        {registrationError && (
          <p role="alert" className="text-sm text-red-400">
            {registrationError}
          </p>
        )}

        {registrationData && (
          <p role="status" className="text-sm text-emerald-400">
            Envío registrado correctamente. Comienza su plazo de validez de 30 días.
          </p>
        )}
      </div>

      {/* INVITACIONES REGISTRADAS */}
      <div className="rounded-xl border border-zinc-700 bg-zinc-950 p-5 space-y-4">
        <div>
          <h4 className="text-base font-semibold text-zinc-100">
            Invitaciones registradas
          </h4>
          <p className="mt-2 text-sm leading-6 text-zinc-400">
            Consulta individual de las invitaciones y antecedentes
            editoriales del canal verificado.
          </p>
        </div>

        {!channelVerified && (
          <div className="rounded-lg border border-dashed border-zinc-700 bg-zinc-900/50 p-4">
            <p className="text-sm text-zinc-500">
              Verifica un canal de Twitch para consultar sus antecedentes.
            </p>
          </div>
        )}

        {loadingInvitationStatus && (
          <div
            role="status"
            className="rounded-lg border border-zinc-700 bg-zinc-900/50 p-4"
          >
            <p className="text-sm text-zinc-300">
              Consultando los registros de @{channel?.login}...
            </p>
          </div>
        )}

        {invitationStatusError && (
          <div
            role="alert"
            className="rounded-lg border border-red-900/60 bg-red-950/30 p-4"
          >
            <p className="text-sm text-red-300">
              {invitationStatusError}
            </p>
          </div>
        )}

        {invitationStatus && (
          <div className="space-y-4">
            <div className="rounded-lg border border-zinc-700 bg-zinc-900/50 p-4 space-y-2">
              <p className="text-sm font-semibold text-zinc-200">
                Canal consultado
              </p>

              <p className="text-sm text-zinc-300">
                @{invitationStatus.twitch_login}
              </p>

              <div className="border-t border-zinc-800 pt-3">
                <p className="text-sm font-semibold text-zinc-200">
                  Invitación privada
                </p>

                {invitationStatus.invitation ? (
                  <>
                    <p className="mt-1 text-sm text-emerald-300">
                      {({
                        sent: 'Invitación enviada y registrada',
                        completed: 'Autorización completada',
                        expired: 'Invitación caducada',
                        revoked: 'Invitación revocada',
                      })[invitationStatus.invitation.status] ||
                        `Estado: ${invitationStatus.invitation.status}`}
                    </p>

                    <div className="mt-2 space-y-1 text-xs text-zinc-400">
                      <p>
                        Fecha de envío:{' '}
                        {invitationStatus.invitation.sent_at
                          ? new Date(
                              invitationStatus.invitation.sent_at
                            ).toLocaleString('es-ES')
                          : 'No disponible'}
                      </p>

                      <p>
                        Caducidad:{' '}
                        {invitationStatus.invitation.expires_at
                          ? new Date(
                              invitationStatus.invitation.expires_at
                            ).toLocaleString('es-ES')
                          : 'No disponible'}
                      </p>

                      <p>
                        Intentos fallidos:{' '}
                        {invitationStatus.invitation.failed_attempts ?? 0}
                      </p>
                    </div>
                  </>
                ) : (
                  <p className="mt-1 text-sm text-zinc-400">
                    No consta ninguna invitación privada registrada.
                  </p>
                )}
              </div>
            </div>

            <div className="rounded-lg border border-zinc-700 bg-zinc-900/50 p-4 space-y-2">
              <p className="text-sm font-semibold text-zinc-200">
                Antecedentes editoriales
              </p>

              {invitationStatus.editorial?.has_published_history ? (
                <p className="text-sm text-emerald-300">
                  El canal tiene antecedentes de publicación en Streamer
                  de la Semana.
                </p>
              ) : invitationStatus.editorial?.scheduled ? (
                <p className="text-sm text-indigo-300">
                  El canal tiene una ficha editorial programada.
                </p>
              ) : (
                <p className="text-sm text-zinc-400">
                  No consta historial editorial publicado ni una ficha
                  programada.
                </p>
              )}

              {invitationStatus.editorial?.latest && (
                <div className="border-t border-zinc-800 pt-3 space-y-1 text-xs text-zinc-400">
                  <p>
                    Último estado editorial:{' '}
                    {invitationStatus.editorial.latest.status}
                  </p>

                  <p>
                    Inicio:{' '}
                    {invitationStatus.editorial.latest.start_date || 'No disponible'}
                  </p>

                  <p>
                    Finalización:{' '}
                    {invitationStatus.editorial.latest.end_date || 'No disponible'}
                  </p>
                </div>
              )}
            </div>

            <p className="text-xs leading-5 text-zinc-500">
              La autorización completada no significa que el canal haya
              sido seleccionado o publicado. Los antecedentes editoriales
              se consultan por separado.
            </p>
          </div>
        )}

        {channelVerified && (
          <button
            type="button"
            onClick={() =>
              loadInvitationStatus(channel.login, verificationId.current)
            }
            disabled={loadingInvitationStatus}
            className="rounded-lg bg-indigo-700 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-600 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {loadingInvitationStatus
              ? 'Consultando...'
              : 'Volver a consultar'}
          </button>
        )}
      </div>
    </section>
  );
}
