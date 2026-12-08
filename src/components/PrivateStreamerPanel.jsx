
import React, { useEffect, useRef, useState } from 'react';
import emblemStreamPulse from '../assets/EmblemaStreamPulse-512.png';
import { toCanvas } from 'html-to-image';
import FeaturedStreamerCard from './FeaturedStreamerCard';
import StreamerInvitationsPanel from './StreamerInvitationsPanel';

export default function PrivateStreamerPanel() {
    const [authChecked, setAuthChecked] = useState(false);
    const [authenticated, setAuthenticated] = useState(false);
    const [password, setPassword] = useState('');
    const [authLoading, setAuthLoading] = useState(true);
    const [authMessage, setAuthMessage] = useState('');
    const [activeTab, setActiveTab] = useState('featured');
    const [channelUrl, setChannelUrl] = useState('');
  const [streamer, setStreamer] = useState(null);
  const [description, setDescription] = useState('');
  const [consentConfirmed, setConsentConfirmed] = useState(false);
  const [startDate, setStartDate] = useState('');
  const [availableWeeks, setAvailableWeeks] = useState([]);
  const [calendarLoading, setCalendarLoading] = useState(false);
  const [calendarError, setCalendarError] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [uploadedImage, setUploadedImage] = useState(null);
  const [uploadedImageName, setUploadedImageName] = useState('');
  const [uploadedImagePath, setUploadedImagePath] = useState('');
  const [uploadingImage, setUploadingImage] = useState(false);
  const [message, setMessage] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [savedFeaturedStreamerId, setSavedFeaturedStreamerId] = useState(null);
  const [courtesyCardData, setCourtesyCardData] = useState(null);
  const courtesyCardRef = useRef(null);
  const [courtesyLoading, setCourtesyLoading] = useState(false);
  const [courtesyMessage, setCourtesyMessage] = useState('');

  useEffect(() => {
    let cancelled = false;

    async function checkSession() {
      try {
        const response = await fetch('/api/admin-session', {
          method: 'GET',
          credentials: 'same-origin',
          cache: 'no-store',
        });

        const result = await response.json().catch(() => ({}));

        if (!cancelled) {
          setAuthenticated(response.ok && result.authenticated === true);
        }
      } catch {
        if (!cancelled) {
          setAuthenticated(false);
          setAuthMessage(
            'No se ha podido comprobar la sesión. Comprueba que la API esté funcionando.'
          );
        }
      } finally {
        if (!cancelled) {
          setAuthChecked(true);
          setAuthLoading(false);
        }
      }
    }

    checkSession();

    return () => {
      cancelled = true;
    };
  }, []);


  useEffect(() => {
    if (!authenticated) return;

    let cancelled = false;

    async function loadCalendar() {
      setCalendarLoading(true);
      setCalendarError('');

      try {
        const response = await fetch('/api/featured-streamer-calendar', {
          method: 'GET',
          credentials: 'same-origin',
          cache: 'no-store',
        });

        const result = await response.json().catch(() => ({}));

        if (!response.ok || result.success !== true) {
          throw new Error(
            result.error || 'No se ha podido consultar el calendario.'
          );
        }

        const { firstMonday, horizonEndDate, occupiedWeeks } = result;

        if (
          !Array.isArray(occupiedWeeks) ||
          !firstMonday ||
          !horizonEndDate
        ) {
          throw new Error('La respuesta del calendario no es válida.');
        }

        const freeWeeks = [];
        const candidate = new Date(`${firstMonday}T12:00:00.000Z`);
        const horizon = new Date(`${horizonEndDate}T12:00:00.000Z`);

        while (candidate <= horizon) {
          const startDate = candidate.toISOString().slice(0, 10);

          const end = new Date(candidate);
          end.setUTCDate(end.getUTCDate() + 6);

          const endDate = end.toISOString().slice(0, 10);

          const occupied = occupiedWeeks.some((week) => (
            startDate <= week.endDate &&
            endDate >= week.startDate
          ));

          if (!occupied) {
            freeWeeks.push({ startDate, endDate });
          }

          candidate.setUTCDate(candidate.getUTCDate() + 7);
        }

        if (!cancelled) {
          setAvailableWeeks(freeWeeks);

          setStartDate((current) => {
            if (
              current &&
              freeWeeks.some((week) => week.startDate === current)
            ) {
              return current;
            }

            return freeWeeks[0]?.startDate || '';
          });
        }
      } catch (error) {
        if (!cancelled) {
          setAvailableWeeks([]);
          setCalendarError(
            error.message || 'No se ha podido consultar el calendario.'
          );
        }
      } finally {
        if (!cancelled) {
          setCalendarLoading(false);
        }
      }
    }

    loadCalendar();

    return () => {
      cancelled = true;
    };
  }, [authenticated]);

  useEffect(() => {
    if (!uploadedImage) return undefined;

    const objectUrl = URL.createObjectURL(uploadedImage);
    setImageUrl(objectUrl);

    return () => URL.revokeObjectURL(objectUrl);
  }, [uploadedImage]);

  async function verifyChannel(event) {
    event.preventDefault();
    setMessage('');
    setStreamer(null);
    setSavedFeaturedStreamerId(null);

    let url;

    try {
      url = new URL(channelUrl.trim());
    } catch {
      setMessage('Introduce una URL válida de Twitch.');
      return;
    }

    const match = url.pathname.match(/^\/([a-zA-Z0-9_]{1,25})\/?$/);

    if (
      url.protocol !== 'https:' ||
      !['twitch.tv', 'www.twitch.tv'].includes(url.hostname.toLowerCase()) ||
      url.port ||
      url.username ||
      url.password ||
      url.search ||
      url.hash ||
      !match
    ) {
      setMessage('Introduce la URL directa de un canal de Twitch.');
      return;
    }

    setVerifying(true);

    try {
      const response = await fetch('/api/verify-streamer', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          channelUrl: `https://www.twitch.tv/${match[1].toLowerCase()}`,
        }),
      });

      const result = await response.json().catch(() => ({}));

      if (!response.ok || !result.found || !result.channel) {
        setMessage(
          result.error || 'No se ha podido verificar el canal en Twitch.'
        );
        return;
      }

      const channel = result.channel;

      setSavedFeaturedStreamerId(null);

      setStreamer({
        login: channel.login,
        displayName: channel.displayName,
        channelUrl: channel.channelUrl,
        profileImageUrl: channel.profileImageUrl || '',
      });

      setMessage(
        'Canal verificado correctamente. Se han recuperado sus datos públicos de Twitch.'
      );
    } catch (error) {
      console.error('Error al verificar el canal:', error);
      setMessage(
        'No se ha podido conectar con el servidor de verificación. Comprueba que la API esté funcionando en local.'
      );
    } finally {
      setVerifying(false);
    }
  }

  function handleImageUpload(event) {
    const file = event.target.files?.[0];
    if (!file) return;

    const allowedTypes = [
      'image/jpeg',
      'image/png',
      'image/webp',
    ];

    if (!allowedTypes.includes(file.type)) {
      setMessage('Formato no válido. Utiliza JPEG, PNG o WebP.');
      event.target.value = '';
      return;
    }

    if (file.size === 0 || file.size > 4 * 1024 * 1024) {
      setMessage('La imagen debe ocupar entre 1 byte y 4 MiB.');
      event.target.value = '';
      return;
    }
    setSavedFeaturedStreamerId(null);
    setUploadedImage(file);
    setUploadedImageName(file.name);
    setMessage('Imagen seleccionada. Pendiente de guardar en Supabase.');
  }

  async function uploadFeaturedStreamerImage(file) {
    const allowedTypes = [
      'image/jpeg',
      'image/png',
      'image/webp',
    ];

    if (!allowedTypes.includes(file.type)) {
      throw new Error('Utiliza una imagen JPEG, PNG o WebP.');
    }

    if (file.size === 0 || file.size > 4 * 1024 * 1024) {
      throw new Error('La imagen debe ocupar entre 1 byte y 4 MiB.');
    }

    const response = await fetch(
      '/api/upload-featured-streamer-image',
      {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          'Content-Type': 'application/octet-stream',
        },
        body: file,
      }
    );

    const result = await response.json().catch(() => ({}));

    if (
      !response.ok ||
      typeof result.path !== 'string' ||
      !result.path
    ) {
      throw new Error(
        result.error || 'No se ha podido guardar la imagen.'
      );
    }

    return {
      path: result.path,
    };
  }

  async function importFeaturedStreamerImage(url) {
    const response = await fetch('/api/import-featured-streamer-image', {
      method: 'POST',
      credentials: 'same-origin',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ url }),
    });

    const result = await response.json().catch(() => ({}));

    if (
      !response.ok ||
      result.imported !== true ||
      typeof result.path !== 'string' ||
      !result.path
    ) {
      throw new Error(
        result.error || 'No se ha podido importar la imagen.'
      );
    }

    return { path: result.path };
  }



async function handlePrepare() {
  if (!streamer) {
    setMessage('Primero comprueba la URL del canal de Twitch.');
    return;
  }

  if (!displayImage) {
    setMessage('Selecciona la imagen principal proporcionada por el creador.');
    return;
  }

  if (!description.trim()) {
    setMessage('Añade la presentación del creador.');
    return;
  }

  if (description.trim().length > 600) {
    setMessage('La presentación no puede superar los 600 caracteres.');
    return;
  }

  if (!consentConfirmed) {
    setMessage('Confirma el consentimiento antes de preparar la publicación.');
    return;
  }

  if (!startDate) {
    setMessage('Selecciona la fecha de inicio del periodo.');
    return;
  }

  setSavedFeaturedStreamerId(null);
  setUploadingImage(true);
  setMessage(
    uploadedImage
      ? 'Subiendo la imagen y guardando la ficha en Supabase...'
      : 'Importando la imagen y guardando la ficha en Supabase...'
  );

  try {
    let imageResult;

    if (uploadedImage) {
      imageResult = await uploadFeaturedStreamerImage(uploadedImage);
    } else {
      imageResult = await importFeaturedStreamerImage(imageUrl.trim());
    }

    const response = await fetch('/api/featured-streamer', {
      method: 'POST',
      credentials: 'same-origin',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        twitchLogin: streamer.login,
        displayName: streamer.displayName,
        channelUrl: streamer.channelUrl,
        profileImageUrl: streamer.profileImageUrl || null,
        mainImagePath: imageResult.path,
        description: description.trim(),
        consentConfirmed: true,
        startDate,
      }),
    });

    const result = await response.json().catch(() => ({}));

    if (
      !response.ok ||
      result.saved !== true ||
      !result.id
    ) {
      throw new Error(
        result.error || 'No se ha podido guardar la ficha en Supabase.'
      );
    }

    setUploadedImagePath(imageResult.path);
    setSavedFeaturedStreamerId(result.id);

    setMessage(
      `Ficha guardada correctamente. Estado: ${result.status}. Periodo previsto: ${result.startDate} a ${result.endDate}. Queda pendiente de su turno de publicación automática.`
    );
  } catch (error) {
    console.error('Error al preparar la ficha destacada:', error);

    setMessage(
      error.message || 'No se ha podido guardar la ficha.'
    );
  } finally {
    setUploadingImage(false);
  }
}
  async function loadCourtesyCardData() {
    const response = await fetch('/api/featured-streamer-courtesy-card', {
      method: 'POST',
      credentials: 'same-origin',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        id: savedFeaturedStreamerId,
      }),
    });

    const result = await response.json().catch(() => ({}));

    if (!response.ok || !result.streamer) {
      throw new Error(
        result.error || 'No se ha podido recuperar la ficha guardada.'
      );
    }

    setCourtesyCardData(result.streamer);

    return result.streamer;
  }
  async function captureCourtesyCard() {
    const node = courtesyCardRef.current;


    if (!node) {
      throw new Error('No se encuentra la tarjeta para capturar.');
    }

    await new Promise((resolve) => {
      requestAnimationFrame(() => {
        requestAnimationFrame(resolve);
      });
    });


    await new Promise((resolve) => {
      requestAnimationFrame(() => {
        requestAnimationFrame(resolve);
      });
    });

    const images = Array.from(node.querySelectorAll('img'));

    await Promise.all(
      images.map((img) => {
        if (img.complete && img.naturalWidth > 0) {
          return Promise.resolve();
        }

        return img.decode();
      })
    );

    const canvas = await toCanvas(node, {
      pixelRatio: 2,
      cacheBust: true,
      backgroundColor: '#09090b',
      style: {
        position: 'static',
        top: 'auto',
        left: 'auto',
      },
    });

    const blob = await new Promise((resolve, reject) => {
      canvas.toBlob(
        (result) => {
          if (result) {
            resolve(result);
          } else {
            reject(new Error('No se ha podido convertir la captura a JPEG.'));
          }
        },
        'image/jpeg',
        0.90
      );
    });

    if (!blob || blob.size === 0) {
      throw new Error('No se ha podido capturar la tarjeta pública.');
    }
    return blob;
  }

  async function handleDownloadCourtesyPdf() {
    if (!savedFeaturedStreamerId) {
      setCourtesyMessage('Primero debes guardar una ficha correctamente.');
      return;
    }

    setCourtesyLoading(true);
    setCourtesyMessage('Generando el PDF de cortesía...');

    try {
      await loadCourtesyCardData();
      const cardBlob = await captureCourtesyCard();

    const cardImage = await new Promise((resolve, reject) => {
      const reader = new FileReader();

      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(
        new Error('No se ha podido preparar la imagen de la tarjeta.')
      );

      reader.readAsDataURL(cardBlob);
    });

      const response = await fetch('/api/featured-streamer-courtesy', {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          id: savedFeaturedStreamerId,
          cardImage,
        }),
      });

      if (!response.ok) {
        const result = await response.json().catch(() => ({}));
        throw new Error(
          result.error || 'No se ha podido generar el PDF de cortesía.'
        );
      }

      const pdfBlob = await response.blob();

      if (
        pdfBlob.size === 0 ||
        pdfBlob.type !== 'application/pdf'
      ) {
        throw new Error('La respuesta recibida no es un PDF válido.');
      }

      const objectUrl = URL.createObjectURL(pdfBlob);
      const link = document.createElement('a');

      link.href = objectUrl;
      link.download = 'StreamPulse-cortesia.pdf';

      document.body.appendChild(link);
      link.click();
      link.remove();

      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);

      setCourtesyMessage('PDF de cortesía descargado correctamente.');
    } catch (error) {
      console.error('Error al descargar el PDF de cortesía:', error);

      setCourtesyMessage(
        error.message || 'No se ha podido descargar el PDF de cortesía.'
      );
    } finally {
      setCourtesyLoading(false);
    }
  }

  function handleImageUrl(value) {
    setSavedFeaturedStreamerId(null);
    setUploadedImage(null);
    setUploadedImageName('');
    setImageUrl(value.trim());
    setMessage('');
  }

  function handleStartDate(value) {
    setSavedFeaturedStreamerId(null);
    setStartDate(value);
    if (!value) return;

    const end = new Date(`${value}T12:00:00`);
    end.setDate(end.getDate() + 6);

    const formatted = [
      end.getFullYear(),
      String(end.getMonth() + 1).padStart(2, '0'),
      String(end.getDate()).padStart(2, '0'),
    ].join('-');

    setMessage(`Fin del periodo de ejemplo: ${formatted}.`);
  }

  async function handleAdminLogin(event) {
    event.preventDefault();
    setAuthMessage('');
    setAuthLoading(true);

    try {
      const response = await fetch('/api/admin-login', {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ password }),
      });

      const result = await response.json().catch(() => ({}));

      if (!response.ok || result.authenticated !== true) {
        setAuthenticated(false);
        setAuthMessage(result.error || 'No se ha podido iniciar sesión.');
        return;
      }

      setAuthenticated(true);
      setPassword('');
      setAuthMessage('');
    } catch {
      setAuthenticated(false);
      setAuthMessage(
        'No se ha podido conectar con el servidor. Comprueba que la API esté funcionando.'
      );
    } finally {
      setAuthLoading(false);
      setAuthChecked(true);
    }
  }

  async function handleAdminLogout() {
    setAuthMessage('');
    setAuthLoading(true);

    try {
      const response = await fetch('/api/admin-logout', {
        method: 'POST',
        credentials: 'same-origin',
      });

      if (!response.ok) {
        setAuthMessage('No se ha podido cerrar la sesión.');
        return;
      }

      setAuthenticated(false);
      setPassword('');
      setAuthMessage('');
      setSavedFeaturedStreamerId(null);
    } catch {
      setAuthMessage(
        'No se ha podido conectar con el servidor para cerrar la sesión.'
      );
    } finally {
      setAuthLoading(false);
      setAuthChecked(true);
    }
  }

  if (authLoading && !authChecked) {
    return (
      <section className="mx-auto w-full max-w-lg rounded-2xl border border-zinc-700 bg-zinc-900 p-6 text-zinc-100">
        <p role="status">Comprobando la sesión administrativa…</p>
      </section>
    );
  }

  if (!authenticated) {
    return (
      <section className="mx-auto w-full max-w-lg space-y-5 rounded-2xl border border-zinc-700 bg-zinc-900 p-6 text-zinc-100 shadow-xl sm:p-8">
        <header>
          <p className="text-sm font-semibold uppercase tracking-widest text-purple-300">
            StreamPulse · Administración
          </p>
          <h2 className="mt-2 text-2xl font-bold">Acceso privado</h2>
          <p className="mt-2 text-sm text-zinc-400">
            Introduce la contraseña administrativa para continuar.
          </p>
        </header>

        <form onSubmit={handleAdminLogin} className="space-y-4">
          <label htmlFor="admin-password" className="block text-sm font-medium">
            Contraseña
          </label>
          <input
            id="admin-password"
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete="current-password"
            required
            maxLength={1024}
            className="min-h-12 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-4 text-sm outline-none focus:border-purple-400"
          />

          <button
            type="submit"
            disabled={authLoading}
            className="min-h-12 w-full rounded-xl bg-purple-600 px-5 py-3 text-sm font-bold text-white transition hover:bg-purple-500 disabled:cursor-wait disabled:opacity-60"
          >
            {authLoading ? 'Comprobando…' : 'Iniciar sesión'}
          </button>
        </form>

        {authMessage && (
          <p role="alert" className="rounded-xl bg-zinc-950 p-4 text-sm text-zinc-300">
            {authMessage}
          </p>
        )}
      </section>
    );
  }

  const displayImage = imageUrl.trim();
  const avatarLetter = (streamer?.displayName || '?').charAt(0).toUpperCase();

  return (
    <section className="mx-auto w-full max-w-4xl space-y-6 rounded-2xl border border-zinc-700 bg-zinc-900 p-5 text-zinc-100 shadow-xl sm:p-8">
      <header>
        <p className="text-sm font-semibold uppercase tracking-widest text-purple-300">
          StreamPulse · Administración
        </p>
        <h2 className="mt-2 text-2xl font-bold">
          Preparar streamer destacado
        </h2>
        <p className="mt-2 text-sm leading-6 text-zinc-400">
        Panel privado para preparar y guardar fichas de streamers destacados.
        Al guardar, se crea un registro real que queda pendiente de su turno
        de publicación.
        </p>
      </header>

      <div className="flex justify-end">
        <button
          type="button"
          onClick={handleAdminLogout}
          disabled={authLoading}
          className="min-h-11 rounded-xl border border-zinc-700 px-4 py-2 text-sm font-semibold text-zinc-300 transition hover:bg-zinc-800 disabled:opacity-60"
        >
          {authLoading ? 'Cerrando sesión…' : 'Cerrar sesión'}
        </button>
      </div>

      <div className="flex gap-2 border-b border-zinc-700 pb-3" role="tablist" aria-label="Secciones de administración">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'featured'}
          onClick={() => setActiveTab('featured')}
          className={`rounded-xl px-4 py-3 text-sm font-semibold transition ${
            activeTab === 'featured'
              ? 'bg-purple-600 text-white'
              : 'bg-zinc-800 text-zinc-400 hover:bg-zinc-700'
          }`}
        >
          Destacado
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'invitations'}
          onClick={() => setActiveTab('invitations')}
          className={`rounded-xl px-4 py-3 text-sm font-semibold transition ${
            activeTab === 'invitations'
            ? 'bg-emerald-600 text-white'
            : 'bg-zinc-800 text-emerald-400 hover:bg-emerald-900/40'
          }`}
        >
          Invitaciones
        </button>
      </div>

      <div hidden={activeTab !== 'featured'}>
      <form onSubmit={verifyChannel} className="space-y-3">
        <label htmlFor="streamer-channel" className="block text-sm font-medium">
          URL del canal de Twitch
        </label>

        <div className="flex flex-col gap-3 sm:flex-row">
          <input
            id="streamer-channel"
            type="url"
            value={channelUrl}
            onChange={(event) => {
              setSavedFeaturedStreamerId(null);
              setChannelUrl(event.target.value);
              setStreamer(null);
            }}
            placeholder="https://www.twitch.tv/nombrecanal"
            required
            className="min-h-12 min-w-0 flex-1 rounded-xl border border-zinc-700 bg-zinc-950 px-4 text-sm outline-none focus:border-purple-400 focus:ring-2 focus:ring-purple-400/20"
          />

            <button
            type="submit"
            disabled={verifying}
            className="min-h-12 rounded-xl bg-purple-600 px-5 py-3 text-sm font-bold text-white transition hover:bg-purple-500 disabled:cursor-wait disabled:opacity-60"
            >
            {verifying ? 'Consultando Twitch…' : 'Verificar canal en Twitch'}
            </button>

        </div>
      </form>

      {streamer && (
        <div className="flex items-center gap-3 rounded-xl border border-zinc-700 bg-zinc-950/60 p-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full border border-purple-400/50 bg-purple-950 text-lg font-bold text-purple-200">
            {streamer.profileImageUrl ? (
              <img
                src={streamer.profileImageUrl}
                alt=""
                className="h-full w-full object-cover"
              />
            ) : (
              avatarLetter
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className="font-semibold">{streamer.displayName}</p>
            <p className="text-xs text-zinc-500">
              Avatar oficial obtenido de Twitch · Canal verificado
            </p>
            <a
              href={streamer.channelUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-1 inline-block text-sm text-purple-300 underline"
            >
              Abrir canal
            </a>
          </div>
        </div>
      )}

      <div className="space-y-3">
        <h3 className="font-semibold">Imagen principal del creador</h3>
        <p className="text-sm leading-6 text-zinc-400">
          Utiliza una imagen que el creador te haya proporcionado o un enlace que te haya facilitado.
        </p>

        <label htmlFor="streamer-image-file" className="block text-sm font-medium">
          Seleccionar imagen desde el ordenador
        </label>
        <input
          id="streamer-image-file"
          type="file"
          accept="image/*"
          onChange={handleImageUpload}
          className="block w-full rounded-xl border border-zinc-700 bg-zinc-950 p-3 text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-purple-600 file:px-3 file:py-2 file:font-semibold file:text-white"
        />

        {uploadedImageName && (
          <p className="text-xs text-zinc-400">
            Archivo seleccionado: {uploadedImageName}
          </p>
        )}

        <label htmlFor="streamer-image-url" className="block text-sm font-medium">
          O enlace directo a la imagen
        </label>
        <input
          id="streamer-image-url"
          type="url"
          value={uploadedImage ? '' : imageUrl}
          onChange={(event) => handleImageUrl(event.target.value)}
          placeholder="https://ejemplo.com/imagen.jpg"
          className="min-h-12 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-4 text-sm outline-none focus:border-purple-400"
        />

        {displayImage && (
          <button
            type="button"
            onClick={() => {
              setSavedFeaturedStreamerId(null);
              setUploadedImage(null);
              setUploadedImageName('');
              setImageUrl('');
              setMessage('Imagen retirada de la vista previa.');
            }}
            className="text-sm text-purple-300 underline"
          >
            Quitar imagen principal
          </button>
        )}
      </div>

      <div className="space-y-2">
        <label htmlFor="streamer-description" className="block text-sm font-medium">
          Presentación autorizada
        </label>
        <textarea
          id="streamer-description"
          value={description}
          onChange={(event) => {
            setSavedFeaturedStreamerId(null);
            setDescription(event.target.value);
          }}
          rows={4}
          maxLength={600}
          placeholder="Presentación del creador para la comunidad..."
          className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-3 text-sm outline-none focus:border-purple-400"
        />
        <p className="text-right text-xs text-zinc-500">
          {description.length}/600 caracteres
        </p>
      </div>

      <label className="flex items-start gap-3 rounded-xl border border-zinc-700 p-4 text-sm leading-6">
        <input
          type="checkbox"
          checked={consentConfirmed}
          onChange={(event) => {
            setSavedFeaturedStreamerId(null);
            setConsentConfirmed(event.target.checked);
          }}
          className="mt-1 accent-purple-500"
        />
        <span>
          He confirmado que el creador autoriza la publicación de su ficha,
          presentación e imagen principal.
        </span>
      </label>

      <div className="space-y-3">
        <label htmlFor="streamer-start" className="block text-sm font-medium">
          Semana de publicación
        </label>

        {calendarLoading ? (
          <p role="status" className="text-sm text-zinc-400">
            Consultando semanas disponibles…
          </p>
        ) : calendarError ? (
          <p role="alert" className="rounded-xl border border-red-500/30 bg-red-950/30 p-3 text-sm text-red-300">
            {calendarError}
          </p>
        ) : availableWeeks.length > 0 ? (
          <select
            id="streamer-start"
            value={startDate}
            onChange={(event) => handleStartDate(event.target.value)}
            className="min-h-12 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-4 text-sm"
          >
            {availableWeeks.map((week) => (
              <option key={week.startDate} value={week.startDate}>
                {new Date(`${week.startDate}T12:00:00`).toLocaleDateString('es-ES')} – {new Date(`${week.endDate}T12:00:00`).toLocaleDateString('es-ES')}
              </option>
            ))}
          </select>
        ) : (
          <p className="rounded-xl border border-zinc-700 bg-zinc-950 p-3 text-sm text-zinc-400">
            No hay semanas libres dentro de los próximos tres meses.
          </p>
        )}

        <p className="text-xs leading-5 text-zinc-500">
          Se muestran semanas completas disponibles, de lunes a domingo.
          Puedes elegir cualquier semana libre del periodo consultado.
          Guardar la ficha crea un registro real, pero no garantiza su
          publicación inmediata.
        </p>
      </div>

      <div className="border-t border-zinc-700 pt-6">
        <p className="mb-4 text-sm font-semibold text-zinc-300">
          Vista previa de la ficha
        </p>

        <article className="overflow-hidden rounded-2xl border border-purple-500/30 bg-zinc-950">
          {displayImage ? (
            <img
              src={displayImage}
              alt={`Imagen principal de ${streamer?.displayName || 'el streamer'}`}
              className="max-h-[420px] w-full bg-black object-contain"
              onError={() =>
                setMessage('No se pudo cargar la imagen. Comprueba el enlace o selecciona otro archivo.')
              }
            />
          ) : (
            <div className="flex min-h-48 items-center justify-center bg-zinc-900 p-6 text-center text-sm text-zinc-500">
              Aquí aparecerá la imagen principal proporcionada por el creador.
            </div>
          )}

          <div className="p-5 sm:p-6">
            <div className="flex items-center gap-3">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-full border border-purple-400/50 bg-purple-950 text-xl font-bold text-purple-200">
                {streamer?.profileImageUrl ? (
                  <img
                    src={streamer.profileImageUrl}
                    alt=""
                    className="h-full w-full object-cover"
                  />
                ) : (
                  avatarLetter
                )}
              </div>

              <div className="min-w-0 flex-1">
                <p className="text-sm text-purple-300">
                  Streamer que destacamos esta semana
                </p>
                <h3 className="mt-1 break-words text-2xl font-bold">
                  {streamer?.displayName || 'Nombre del streamer'}
                </h3>
              </div>

              <img
                src={emblemStreamPulse}
                alt="Emblema de StreamPulse"
                className="h-14 w-14 shrink-0 object-contain sm:h-20 sm:w-20"
              />
            </div>

            <p className="mt-5 whitespace-pre-wrap break-words text-sm leading-6 text-zinc-300">
              {description || 'Aquí aparecerá la presentación autorizada del creador.'}
            </p>

            <a
              href={streamer?.channelUrl || 'https://www.twitch.tv/'}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-5 inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#9146FF] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#772CE8]"
            >
              ↗ Ver canal en Twitch
            </a>

            <p className="mt-3 text-xs text-zinc-500">
              {startDate
                ? `Inicio: ${startDate}. Duración prevista: 7 días.`
                : 'Periodo de publicación pendiente de definir.'}
            </p>
          </div>
        </article>
      </div>

      <button
        type="button"
        onClick={handlePrepare}
        disabled={uploadingImage}
        className="min-h-12 rounded-xl bg-purple-600 px-5 py-3 text-sm font-bold text-white transition hover:bg-purple-500 disabled:cursor-wait disabled:opacity-60"
      >
        {uploadingImage ? 'Guardando ficha...' : 'Guardar ficha programada'}
      </button>

      {savedFeaturedStreamerId && (
        <div className="space-y-3 rounded-xl border border-purple-500/30 bg-purple-950/20 p-4">
          <h3 className="font-semibold text-purple-200">
            Material de cortesía para el creador
          </h3>

          <p className="text-sm leading-6 text-zinc-400">
            Genera una copia PDF de la ficha pública y descarga el emblema
            de StreamPulse en PNG transparente.
          </p>

          <button
            type="button"
            onClick={handleDownloadCourtesyPdf}
            disabled={courtesyLoading}
            className="min-h-12 w-full rounded-xl bg-purple-600 px-5 py-3 text-sm font-bold text-white transition hover:bg-purple-500 disabled:cursor-wait disabled:opacity-60"
          >
            {courtesyLoading ? 'Generando PDF...' : 'Generar y descargar PDF de cortesía'}
          </button>

          <a
            href={emblemStreamPulse}
            download="Emblema-StreamPulse.png"
            className="inline-block text-sm text-purple-300 underline"
          >
            Descargar emblema StreamPulse (PNG)
          </a>

          {courtesyMessage && (
            <p role="status" aria-live="polite" className="text-sm text-zinc-300">
              {courtesyMessage}
            </p>
          )}
        </div>
      )}

      {message && (
        <p
          role="status"
          aria-live="polite"
          className="rounded-xl bg-zinc-950 p-4 text-sm leading-6 text-zinc-300"
        >
          {message}
        </p>
      )}
      </div>

      {activeTab === 'invitations' && (
        <StreamerInvitationsPanel />
      )}

      <div
        ref={courtesyCardRef}
        aria-hidden="true"
        style={{
          position: 'fixed',
          display: 'flow-root',
          left: '-10000px',
          top: '0',
          width: '720px',
          backgroundColor: '#09090b',
          zIndex: -1,
        }}
      >
        {courtesyCardData && (
          <FeaturedStreamerCard
            featured={courtesyCardData}
            imageLoading="eager"
            imageFit="contain"
          />
        )}
      </div>
    </section>
  );
}
