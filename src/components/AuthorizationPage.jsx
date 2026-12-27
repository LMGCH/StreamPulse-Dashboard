
    import { useEffect, useRef, useState } from 'react';
    export default function AuthorizationPage() {
      const [activeTab, setActiveTab] = useState('materiales');
      const [datosValidados, setDatosValidados] = useState(false);
      const [errorFormulario, setErrorFormulario] = useState('');
      const [tipoMensaje, setTipoMensaje] = useState('error');
      const mensajeResultadoRef = useRef(null);
      const verificacionTwitchIdRef = useRef(0);
      const [verificandoTwitch, setVerificandoTwitch] = useState(false);
      const [canalVerificado, setCanalVerificado] = useState(null);
      const [errorTwitch, setErrorTwitch] = useState('');
      const [form, setForm] = useState({
        alias: '',
        canal: '',
        email: '',
        nombreLegal: '',
        enlaceCanal: false,
        presentacion: false,
        avatar: false,
        fotografia: false,
        comentarios: '',
        mayorEdad: false,
        acepta: false,
        enlaceAvatar: '',
        enlaceImagen: '',
        descripcion: '',
      });

        const actualizar = (campo, valor) => {
          setForm((anterior) => ({
            ...anterior,
            [campo]: valor,
          }));

          if (campo === 'enlaceImagen') {
            if (valor.trim()) {
              setOrigenImagen('url');
              setUploadId(crypto.randomUUID());
            } else if (imagenSeleccionada) {
              setOrigenImagen('local');
            } else {
              setOrigenImagen(null);
              setUploadId(null);
            }

            setImagenPreviaCargada(false);
            setErrorImagen('');
          }

          const camposQueRequierenValidacion = [
            'alias',
            'canal',
            'email',
            'nombreLegal',
            'enlaceImagen',
            'descripcion',
          ];

          if (camposQueRequierenValidacion.includes(campo)) {
            setDatosValidados(false);
            setErrorFormulario('');
            setMensaje('');
          }
        };

      async function verificarCanalTwitch() {
        const idVerificacion = ++verificacionTwitchIdRef.current;

        setErrorTwitch('');
        setCanalVerificado(null);

        const canalIntroducido = form.canal.trim();

        let url;

        try {
          url = new URL(canalIntroducido);
        } catch {
          setErrorTwitch('Introduce una URL válida de Twitch.');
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
          setErrorTwitch('Introduce la URL directa de tu canal de Twitch.');
          return;
        }

        setVerificandoTwitch(true);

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

          if (idVerificacion !== verificacionTwitchIdRef.current) {
            return;
          }

          if (!response.ok || !result.found || !result.channel) {
            setErrorTwitch(
              result.error || 'No se ha podido verificar el canal en Twitch.'
            );
            return;
          }

          let loginVerificado = '';

          try {
            const urlCanal = new URL(result.channel.channelUrl);
            loginVerificado = urlCanal.pathname
              .split('/')
              .filter(Boolean)[0]
              ?.toLowerCase() || '';
          } catch {
            setErrorTwitch('No se ha podido identificar el canal verificado.');
            return;
          }

          if (
            !twitchLoginInvitado ||
            loginVerificado !== twitchLoginInvitado.toLowerCase()
          ) {
            setErrorTwitch(
              'El canal de Twitch no coincide con la invitación recibida.'
            );
            return;
          }

          setCanalVerificado(result.channel);

          setForm((anterior) => ({
            ...anterior,
            canal: result.channel.channelUrl,
            alias: result.channel.displayName,
            enlaceAvatar: result.channel.profileImageUrl || '',
          }));

          setDatosValidados(false);
          setErrorFormulario('');
          setMensaje('');
        } catch {
          if (idVerificacion === verificacionTwitchIdRef.current) {
            setErrorTwitch(
              'No se ha podido conectar con el servicio de verificación de Twitch.'
            );
          }
        } finally {
          if (idVerificacion === verificacionTwitchIdRef.current) {
            setVerificandoTwitch(false);
          }
        }
      }

      const campoTexto = (id, etiqueta, tipo = 'text', requerido = false) => (
        <label key={id} className="block space-y-2">
          <span className="text-sm font-medium text-zinc-200">
            {etiqueta}{requerido ? ' *' : ''}
          </span>
          <input
            id={id}
            name={id}
            type={tipo}
            required={requerido}
            value={form[id]}
            onChange={(event) => actualizar(id, event.target.value)}
            className="w-full rounded-xl border border-white/10 bg-black/20 px-4 py-3 text-white outline-none transition focus:border-cyan-400"
          />
        </label>
      );

      const campoArea = (id, etiqueta, ayuda, filas = 4, requerido = false) => (
        <label key={id} className="block space-y-2">
          <span className="text-sm font-medium text-zinc-200">
            {etiqueta}{requerido ? ' *' : ''}
          </span>
          <textarea
            id={id}
            name={id}
            rows={filas}
            value={form[id]}
            onChange={(event) => actualizar(id, event.target.value)}
            placeholder={ayuda}
            required={requerido}
            className="w-full rounded-xl border border-white/10 bg-black/20 px-4 py-3 text-white outline-none transition placeholder:text-zinc-500 focus:border-cyan-400"
          />
        </label>
      );

      const casilla = (id, texto, requerido = false) => (
        <label key={id} className="flex items-start gap-3 text-sm leading-6 text-zinc-300">
          <input
            type="checkbox"
            checked={form[id]}
            required={requerido}
            onChange={(event) => actualizar(id, event.target.checked)}
            className="mt-1 size-4 shrink-0 accent-cyan-400"
          />
          <span>{texto}</span>
        </label>
      );

      function validarDatos() {
        if (
          !canalVerificado ||
          form.canal.trim() !== canalVerificado.channelUrl ||
          form.alias !== canalVerificado.displayName
        ) {
          const error =
            'Debes verificar tu canal de Twitch antes de enviar el formulario.';
          setErrorFormulario(error);
          setDatosValidados(false);
          return error;
        }

        const obligatorios = [
          ['alias', 'el alias'],
          ['canal', 'el canal de Twitch'],
          ['email', 'el correo electrónico'],
          ['nombreLegal', 'el nombre legal'],
          ['descripcion', 'la presentación'],
        ];

        for (const [campo, etiqueta] of obligatorios) {
          if (!String(form[campo] ?? '').trim()) {
            const error = `Debes completar ${etiqueta}.`;
            setErrorFormulario(error);
            setDatosValidados(false);
            return error;
          }
        }

        const emailValido = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(
          form.email.trim()
        );

        if (!emailValido) {
          const error = 'Introduce un correo electrónico válido.';
          setErrorFormulario(error);
          setDatosValidados(false);
          return error;
        }

        const twitchValido =
          /^https:\/\/(?:www\.)?twitch\.tv\/[a-zA-Z0-9_]{1,25}\/?$/i.test(
            form.canal.trim()
          );

        if (!twitchValido) {
          const error =
            'Introduce una URL válida de tu canal de Twitch, comenzando por https://.';
          setErrorFormulario(error);
          setDatosValidados(false);
          return error;
        }

        // Validar la imagen que está activa en la vista previa.
        if (!origenImagen || !imagenVistaPrevia || !imagenPreviaCargada) {
          const error =
            'Debes seleccionar una imagen y esperar a que se muestre correctamente en la vista previa.';
          setErrorFormulario(error);
          setDatosValidados(false);
          return error;
        }

        if (origenImagen === 'local') {
          if (!imagenSeleccionada) {
            const error = 'Selecciona de nuevo el archivo de imagen.';
            setErrorFormulario(error);
            setDatosValidados(false);
            return error;
          }

          const tiposPermitidos = [
            'image/jpeg',
            'image/png',
            'image/webp',
          ];

          if (!tiposPermitidos.includes(imagenSeleccionada.type)) {
            const error = 'Selecciona una imagen JPG, PNG o WebP.';
            setErrorFormulario(error);
            setDatosValidados(false);
            return error;
          }

          if (imagenSeleccionada.size > 2 * 1024 * 1024) {
            const error = 'La imagen no puede superar los 2 MB.';
            setErrorFormulario(error);
            setDatosValidados(false);
            return error;
          }
        }

        if (origenImagen === 'url') {
          try {
            const imagen = new URL(imagenVistaPrevia);

            if (imagen.protocol !== 'https:') {
              throw new Error('URL no segura');
            }
          } catch {
            const error =
              'La imagen debe tener una URL válida que comience por https://.';
            setErrorFormulario(error);
            setDatosValidados(false);
            return error;
          }
        }
        setDatosValidados(true);
        return true;
      }

      const [enviando, setEnviando] = useState(false);
      const [mensaje, setMensaje] = useState('');
      const [requestId, setRequestId] = useState(null);
      const [invitacionId, setInvitacionId] = useState(null);
      const [sesionActiva, setSesionActiva] = useState(false);
      const [comprobandoSesion, setComprobandoSesion] = useState(true);
      const [contrasenaInvitacion, setContrasenaInvitacion] = useState('');
      const [verificandoInvitacion, setVerificandoInvitacion] = useState(false);
      const [errorInvitacion, setErrorInvitacion] = useState('');
      const [twitchLoginInvitado, setTwitchLoginInvitado] = useState('');
      const [invitacionNoDisponible, setInvitacionNoDisponible] = useState(false);
      const [autorizacionRegistrada, setAutorizacionRegistrada] = useState(false);
      const [errorTemporalSesion, setErrorTemporalSesion] = useState(false);
      const [imagenSeleccionada, setImagenSeleccionada] = useState(null);
      const [uploadId, setUploadId] = useState(null);
      const [vistaPreviaImagen, setVistaPreviaImagen] = useState('');
      const [errorImagen, setErrorImagen] = useState('');
      const [origenImagen, setOrigenImagen] = useState(null);
      const [imagenPreviaCargada, setImagenPreviaCargada] = useState(false);

      useEffect(() => {
        if (!imagenSeleccionada) {
          setVistaPreviaImagen('');
          return;
        }

        const url = URL.createObjectURL(imagenSeleccionada);
        setVistaPreviaImagen(url);

        return () => {
          URL.revokeObjectURL(url);
        };
      }, [imagenSeleccionada]);

      useEffect(() => {
        let cancelado = false;

        const comprobarSesion = async () => {
          const parametros = new URLSearchParams(window.location.search);
          const idInvitacion = parametros.get('invitation');

          if (!idInvitacion) {
            setErrorInvitacion('No se ha encontrado un enlace de invitación válido.');
            setComprobandoSesion(false);
            return;
          }

          setInvitacionId(idInvitacion);
          setRequestId(idInvitacion);

          try {
            const response = await fetch('/api/streamer-invitation-session', {
              method: 'GET',
              cache: 'no-store',
            });

            const result = await response.json();

            if (cancelado) return;

            if (
              response.ok &&
              result.ok === true &&
              result.request_id === idInvitacion
            ) {
              setSesionActiva(true);
              setTwitchLoginInvitado(result.twitch_login);
              setErrorInvitacion('');
              setInvitacionNoDisponible(false);
              setErrorTemporalSesion(false);
              return;
            }

            if (
              result.code === 'STREAMER_SESSION_REQUIRED' ||
              result.code === 'STREAMER_SESSION_INVALID'
            ) {
              setSesionActiva(false);
              setErrorInvitacion('');
              return;
            }

            if (result.code === 'STREAMER_INVITATION_UNAVAILABLE') {
              setSesionActiva(false);
              setInvitacionNoDisponible(true);
              setErrorInvitacion(
                'Esta invitación ya no está disponible. Contacta con StreamPulse si necesitas ayuda.'
              );
              return;
            }

            setSesionActiva(false);
            setErrorTemporalSesion(true);
            setErrorInvitacion(
              'No se ha podido comprobar tu invitación temporalmente. Inténtalo de nuevo más tarde.'
            );
          } catch {
            if (!cancelado) {
              setSesionActiva(false);
              setErrorTemporalSesion(true);
              setErrorInvitacion(
                'No se ha podido conectar para comprobar tu invitación. Inténtalo de nuevo más tarde.'
              );
            }
          } finally {
            if (!cancelado) {
              setComprobandoSesion(false);
            }
          }
        };

        comprobarSesion();

        return () => {
          cancelado = true;
        };
      }, []);


      const verificarInvitacion = async (event) => {
        event.preventDefault();

        if (!invitacionId || !contrasenaInvitacion.trim()) {
          setErrorInvitacion('Introduce la contraseña de tu invitación.');
          return;
        }

        setVerificandoInvitacion(true);
        setErrorInvitacion('');

        try {
          const response = await fetch('/api/verify-streamer-invitation', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              request_id: invitacionId,
              password: contrasenaInvitacion,
            }),
          });

          const result = await response.json();

          if (!response.ok || result.ok !== true) {
            if (response.status === 429) {
              setErrorInvitacion(
                result.error || 'Demasiados intentos. Espera a que termine el bloqueo temporal.'
              );
            } else if (response.status >= 500) {
              setErrorTemporalSesion(true);
              setErrorInvitacion(
                'No se ha podido verificar la invitación por un problema temporal del servidor. Inténtalo más tarde.'
              );
            } else {
              setErrorInvitacion(
                result.error || 'No se ha podido validar la invitación.'
              );
            }

            return;
          }

          setRequestId(invitacionId);
          setTwitchLoginInvitado(result.twitch_login);
          setSesionActiva(true);
          setInvitacionNoDisponible(false);
          setErrorTemporalSesion(false);
          setContrasenaInvitacion('');
          setErrorInvitacion('');
        } catch {
          setErrorTemporalSesion(true);
          setErrorInvitacion(
            'No se ha podido conectar para validar la invitación. Inténtalo más tarde.'
          );
        } finally {
          setVerificandoInvitacion(false);
        }
      };
      const enviarFormulario = async (event) => {
        event.preventDefault();

        if (
          !sesionActiva ||
          !invitacionId ||
          requestId !== invitacionId
        ) {
          setTipoMensaje('error');
          setMensaje(
            'Tu sesión de invitación no está activa. Vuelve a validar tu contraseña antes de enviar.'
          );
          return;
        }

        const resultadoValidacion = validarDatos();

        if (resultadoValidacion !== true) {
          setActiveTab('materiales');
          setTipoMensaje('error');
          setMensaje(
            resultadoValidacion === false
              ? 'Revisa los campos obligatorios y corrige los errores indicados.'
              : String(resultadoValidacion)
          );
          return;
        }

        if (
          !form.enlaceCanal ||
          !form.presentacion ||
          !form.avatar ||
          !form.fotografia ||
          !form.mayorEdad ||
          !form.acepta
        ) {
          setActiveTab('autorizacion');
          setTipoMensaje('error');
          setMensaje(
            'Para participar debes declarar que tienes 18 años o más, aceptar las cuatro autorizaciones y las condiciones.'
          );
          return;
        }

        // Capturar los datos y materiales que se enviarán.
        // Los cambios posteriores del formulario no modificarán esta solicitud.
        const datosSolicitud = { ...form };
        const imagenArchivo = imagenSeleccionada;
        const origenImagenSolicitud = origenImagen;
        const imagenVistaPreviaSolicitud = imagenVistaPrevia;
        const uploadIdSolicitud = uploadId;

        const idSolicitud = invitacionId;

        setEnviando(true);
        setTipoMensaje('error');
        setMensaje('');

        try {
          let imagenOriginalId = '';
          const enlaceImagen = datosSolicitud.enlaceImagen.trim();
          const uploadIdActivo = uploadIdSolicitud || crypto.randomUUID();

          setUploadId(uploadIdActivo);

          if (origenImagenSolicitud === 'local') {
            if (!imagenArchivo) {
              throw new Error('INVALID_UPLOAD_ID');
            }

            const uploadResponse = await fetch(
              '/api/upload-streamer-original',
              {
                method: 'POST',
                headers: {
                  'Content-Type': imagenArchivo.type,
                  'X-Request-ID': idSolicitud,
                  'X-Upload-ID': uploadIdActivo,
                },
                body: imagenArchivo,
              }
            );

            const uploadResult = await uploadResponse.json();

            if (!uploadResponse.ok || !uploadResult.ok) {
              throw new Error(
                uploadResult.code || 'ORIGINAL_IMAGE_UPLOAD_FAILED'
              );
            }

            if (
              uploadResult.requestId !== idSolicitud ||
              uploadResult.uploadId !== uploadIdActivo ||
              !uploadResult.imagenOriginalId
            ) {
              throw new Error('INVALID_UPLOAD_RESPONSE');
            }

            imagenOriginalId = uploadResult.imagenOriginalId;

          } else if (origenImagenSolicitud === 'url') {
            const importResponse = await fetch(
              '/api/import-streamer-original',
              {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  'X-Request-ID': idSolicitud,
                  'X-Upload-ID': uploadIdActivo,
                },
                body: JSON.stringify({
                  requestId: idSolicitud,
                  uploadId: uploadIdActivo,
                  imageUrl: imagenVistaPreviaSolicitud,
                }),
              }
            );

            const importResult = await importResponse.json();

            if (!importResponse.ok || !importResult.ok) {
              throw new Error(
                importResult.code || 'ORIGINAL_IMAGE_UPLOAD_FAILED'
              );
            }

            if (
              importResult.requestId !== idSolicitud ||
              importResult.uploadId !== uploadIdActivo ||
              !importResult.imagenOriginalId
            ) {
              throw new Error('INVALID_UPLOAD_RESPONSE');
            }

            imagenOriginalId = importResult.imagenOriginalId;

          } else {
            throw new Error('ORIGINAL_IMAGE_UPLOAD_FAILED');
          }

          // Registrar la solicitud una vez confirmada la imagen.
          const response = await fetch(
            '/api/submit-streamer-application',
            {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({
                requestId: idSolicitud,
                alias: datosSolicitud.alias,
                canal: datosSolicitud.canal,
                email: datosSolicitud.email,
                nombreLegal: datosSolicitud.nombreLegal,

                permisos: {
                  enlaceCanal: datosSolicitud.enlaceCanal,
                  presentacion: datosSolicitud.presentacion,
                  avatar: datosSolicitud.avatar,
                  fotografia: datosSolicitud.fotografia,
                },

                comentarios: datosSolicitud.comentarios,
                mayorEdad: datosSolicitud.mayorEdad,
                acepta: datosSolicitud.acepta,
                enlaceAvatar: datosSolicitud.enlaceAvatar,
                enlaceImagen,
                imagenOriginalId,
                uploadId: imagenOriginalId ? uploadIdActivo : '',
                descripcion: datosSolicitud.descripcion,
                website: '',
              }),
            }
          );

          const result = await response.json();

          if (result?.authorization_registered === true) {
            setAutorizacionRegistrada(true);
            setSesionActiva(false);

            const identificador = result.requestId || idSolicitud;

            if (result.code === 'AUTHORIZATION_REGISTERED_COMPLETION_PENDING') {
              setTipoMensaje('warning');
              setMensaje(
                `La autorización ${identificador} ha quedado registrada, pero no se ha podido cerrar automáticamente la invitación. No vuelvas a enviarla; contacta con StreamPulse indicando este identificador.`
              );
            } else if (result.deliveryStatus === 'pending_review') {
              setTipoMensaje('warning');
              setMensaje(
                `La autorización ${identificador} ha quedado registrada. El envío del justificante necesita una revisión manual. No vuelvas a enviar la solicitud; contacta con StreamPulse indicando este identificador.`
              );
            } else {
              setTipoMensaje('success');
              setMensaje(
                `La autorización ha quedado registrada y el justificante se ha enviado correctamente. Identificador: ${identificador}`
              );
            }

            return;
          }

          if (!response.ok || !result.ok) {
            throw new Error(result.code || 'SEND_FAILED');
          }

          setTipoMensaje('success');
          setMensaje(
            `Solicitud recibida. Guarda tu identificador: ${result.requestId}`
          );

        } catch (error) {
          const codigo = error instanceof Error ? error.message : '';

          if (
            codigo === 'STREAMER_SESSION_REQUIRED' ||
            codigo === 'STREAMER_SESSION_INVALID'
          ) {
            setSesionActiva(false);
            setErrorInvitacion(
              'Tu sesión ha caducado. Introduce de nuevo la contraseña de tu invitación para continuar.'
            );
          } else if (codigo === 'STREAMER_INVITATION_UNAVAILABLE') {
            setSesionActiva(false);
            setInvitacionNoDisponible(true);
            setErrorInvitacion(
              'Esta invitación ya no está disponible. Contacta con StreamPulse si necesitas ayuda.'
            );
          } else if (codigo === 'STREAMER_SESSION_VERIFICATION_UNAVAILABLE') {
            setSesionActiva(false);
            setErrorTemporalSesion(true);
            setErrorInvitacion(
              'No se ha podido comprobar tu sesión temporalmente. Vuelve a intentarlo más tarde.'
            );
          } else if (codigo === 'PDF_RETRY_ALLOWED') {
            setMensaje(
              `No se ha podido generar el justificante de tu solicitud ${idSolicitud}. Puedes intentarlo una vez más. Conserva el mismo identificador y no cambies los datos ni la imagen.`
            );
          } else if (codigo === 'MANUAL_REVIEW_REQUIRED') {
            setMensaje(
              `La solicitud ${idSolicitud} necesita una revisión manual. No la vuelvas a enviar; contacta con StreamPulse indicando este identificador.`
            );
          } else if (codigo === 'REQUEST_ID_CONFLICT') {
            setMensaje(
              `No se ha podido verificar la solicitud ${idSolicitud}. No la vuelvas a enviar; contacta con StreamPulse indicando este identificador.`
            );
          } else if (
            codigo === 'DAILY_LIMIT_REACHED' ||
            codigo === 'MAIL_QUOTA_EXHAUSTED'
          ) {
            setMensaje(
              'Se ha alcanzado temporalmente el límite de solicitudes o de correo. Inténtalo más tarde.'
            );
          } else if (codigo === 'UPLOAD_ID_CONFLICT') {
            setMensaje(
              'No se ha podido verificar la imagen seleccionada. Vuelve a seleccionarla e inténtalo de nuevo.'
            );
          } else if (
            codigo === 'INVALID_UPLOAD_ID' ||
            codigo === 'INVALID_UPLOAD_RESPONSE'
          ) {
            setMensaje(
              'No se ha podido verificar la identidad de la imagen. Vuelve a seleccionarla e inténtalo de nuevo.'
            );
          } else if (
            codigo === 'EXISTING_IMAGE_CONFLICT' ||
            codigo === 'IMAGE_STORAGE_FAILED'
          ) {
            setMensaje(
              'No se ha podido verificar o guardar correctamente la imagen. Selecciona otra imagen o utiliza otra URL.'
            );
          } else if (
            codigo === 'UPLOAD_SERVICE_UNAVAILABLE' ||
            codigo === 'ORIGINAL_IMAGE_UPLOAD_FAILED' ||
            codigo === 'ORIGINAL_IMAGE_STORAGE_FAILED' ||
            codigo === 'IMAGE_IMPORT_FAILED'
          ) {
            setMensaje(
              `No se ha podido confirmar el almacenamiento de la imagen. No repitas el envío todavía. Conserva el identificador ${idSolicitud} y contacta con StreamPulse para comprobar su estado.`
            );
          } else if (
            [
              'INVALID_IMAGE_URL',
              'IMAGE_HOST_NOT_ALLOWED',
              'IMAGE_HOST_UNAVAILABLE',
              'UNSUPPORTED_IMAGE_TYPE',
              'IMAGE_TOO_LARGE',
              'SANITIZED_IMAGE_TOO_LARGE',
              'IMAGE_SANITIZATION_FAILED',
              'EMPTY_IMAGE',
              'IMAGE_DOWNLOAD_TIMEOUT',
              'IMAGE_DOWNLOAD_REJECTED',
            ].includes(codigo)
          ) {
            setMensaje(
              'No se ha podido importar la imagen desde esa URL. Comprueba el enlace o selecciona otro archivo.'
            );
          } else {
            setMensaje(
              'No se ha podido confirmar el registro. Conserva el identificador de solicitud y contacta con StreamPulse antes de volver a enviarla.'
            );
          }

        } finally {
          setEnviando(false);

          requestAnimationFrame(() => {
            mensajeResultadoRef.current?.focus();
            mensajeResultadoRef.current?.scrollIntoView({
              behavior: 'smooth',
              block: 'center',
            });
          });
        }
      };

      const imagenVistaPrevia =
      origenImagen === 'local'
        ? vistaPreviaImagen
        : origenImagen === 'url'
          ? form.enlaceImagen.trim()
          : '';
          if (comprobandoSesion) {
            return (
              <main className="mx-auto w-full max-w-3xl py-8 text-center">
                <p className="text-zinc-300">
                  Comprobando tu invitación...
                </p>
              </main>
            );
          }

          if (autorizacionRegistrada) {
            return (
              <main className="mx-auto w-full max-w-3xl py-8">
                <div className="rounded-2xl border border-emerald-400/30 bg-emerald-400/10 p-6 text-center">
                  <h1 className="text-2xl font-bold text-white">
                    Autorización registrada
                  </h1>
                  <p className="mt-4 text-sm leading-6 text-emerald-100" role="status" aria-live="polite">
                    {mensaje}
                  </p>
                </div>
              </main>
            );
          }

          if (!invitacionId) {
            return (
              <main className="mx-auto w-full max-w-3xl py-8">
                <div className="rounded-2xl border border-red-500/30 bg-red-500/10 p-6">
                  <h2 className="text-lg font-semibold text-white">
                    Invitación no válida
                  </h2>
                  <p className="mt-2 text-sm text-zinc-300">
                    {errorInvitacion || 'Necesitas acceder mediante el enlace privado que te ha facilitado StreamPulse.'}
                  </p>
                </div>
              </main>
            );
          }

          if (invitacionNoDisponible) {
            return (
              <main className="mx-auto w-full max-w-3xl py-8">
                <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-6 text-center">
                  <h1 className="text-2xl font-bold text-white">
                    Invitación no disponible
                  </h1>
                  <p className="mt-4 text-sm text-zinc-400" role="alert">
                    {errorInvitacion}
                  </p>
                </div>
              </main>
            );
          }

          if (errorTemporalSesion) {
            return (
              <main className="mx-auto w-full max-w-3xl py-8">
                <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-6 text-center">
                  <h1 className="text-2xl font-bold text-white">
                    No se ha podido comprobar la invitación
                  </h1>
                  <p className="mt-4 text-sm text-zinc-400" role="alert">
                    {errorInvitacion}
                  </p>
                  <button
                    type="button"
                    onClick={() => window.location.reload()}
                    className="mt-6 rounded-xl bg-cyan-500 px-4 py-3 font-semibold text-slate-950 transition hover:bg-cyan-400"
                  >
                    Volver a comprobar
                  </button>
                </div>
              </main>
            );
          }


          if (!sesionActiva) {
            return (
              <main className="mx-auto w-full max-w-3xl py-8">
                <header className="mb-8 text-center">
                  <p className="mb-3 text-sm font-semibold uppercase tracking-[0.25em] text-cyan-400">
                    StreamPulse
                  </p>
                  <h1 className="text-3xl font-bold text-white">
                    Acceso a la autorización
                  </h1>
                  <p className="mt-3 text-sm text-zinc-400">
                    Introduce la contraseña recibida en tu invitación privada.
                  </p>
                </header>

                <section className="space-y-5">
                  <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-6">
                    <h2 className="text-xl font-semibold text-white">
                      Antes de comenzar
                    </h2>

                    <p className="mt-3 text-sm leading-6 text-zinc-300">
                      Para preparar tu ficha de Streamer de la semana,
                      necesitarás aportar:
                    </p>

                    <ul className="mt-4 list-disc space-y-2 pl-5 text-sm leading-6 text-zinc-300">
                      <li>Una imagen representativa de ti como creador.</li>
                      <li>
                        Una breve presentación, saludo o invitación a tu canal
                        de Twitch, escrita con tus propias palabras.
                      </li>
                      <li>
                        Los datos necesarios para completar el formulario
                        de autorización de uso de esos materiales.
                      </li>
                    </ul>
                  </div>

                  <div className="rounded-2xl border border-cyan-400/20 bg-cyan-400/5 p-6">
                    <h2 className="text-lg font-semibold text-white">
                      Tus tres accesos
                    </h2>

                    <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-6 text-zinc-300">
                      <li>
                        Dispones de hasta tres entradas correctas al formulario
                        de autorización.
                      </li>
                      <li>
                        Cada contraseña correcta que te permita entrar consume
                        un acceso.
                      </li>
                      <li>
                        Una contraseña incorrecta no consume ningún acceso.
                        El sistema puede aplicar un bloqueo temporal si detecta
                        demasiados intentos fallidos.
                      </li>
                      <li>
                        Puedes entrar para revisar el formulario, leer las condiciones,
                        informarte y decidir con tranquilidad. Puedes salir sin enviar
                        la solicitud y regresar mientras conserves accesos.
                      </li>
                      <li>
                        Cada sesión dura 60 minutos para que puedas examinar el
                        formulario, leer las condiciones y preparar tu participación
                        sin prisas. Completarlo suele llevar menos de cinco minutos,
                        pero no necesitas hacerlo con rapidez. Si la sesión caduca,
                        necesitarás consumir otro acceso para volver a entrar.
                      </li>
                      <li>
                        <strong className="text-white">
                          Cuando envíes tu solicitud de autorización, se consumirán
                          todos los accesos que todavía tengas disponibles.
                          La invitación quedará cerrada y no podrás volver a entrar
                          ni presentar otra solicitud con esta invitación.
                        </strong>
                      </li>
                      <li>
                        La invitación está vinculada exclusivamente al canal de Twitch
                        nominado. Los accesos no pueden utilizarse para presentar
                        otros canales.
                      </li>
                    </ul>
                  </div>

                  <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-6">
                    <h2 className="text-lg font-semibold text-white">
                      Sobre la publicación
                    </h2>

                    <p className="mt-3 text-sm leading-6 text-zinc-300">
                      Si aceptas la invitación y concedes las autorizaciones
                      solicitadas, StreamPulse tiene previsto publicar tu ficha.
                      La semana concreta se comunicará por separado. Hasta que
                      recibas esa confirmación, no tendrás asignada una semana.
                      Si hay más participantes que semanas disponibles, podrá
                      existir una lista de espera.
                    </p>
                  </div>

                  <form
                    onSubmit={verificarInvitacion}
                    className="space-y-5 rounded-2xl border border-white/10 bg-white/[0.03] p-6"
                  >
                    <h2 className="text-xl font-semibold text-white">
                      Acceder a tu invitación
                    </h2>

                    <label
                      htmlFor="invitacion-password"
                      className="block text-sm font-medium text-zinc-200"
                    >
                      Contraseña de invitación
                    </label>

                    <input
                      id="invitacion-password"
                      type="password"
                      value={contrasenaInvitacion}
                      onChange={(event) => setContrasenaInvitacion(event.target.value)}
                      maxLength={128}
                      autoComplete="current-password"
                      required
                      className="w-full rounded-xl border border-white/10 bg-black/30 p-3 text-white"
                    />

                    {errorInvitacion && (
                      <p className="text-sm text-red-400" role="alert">
                        {errorInvitacion}
                      </p>
                    )}

                    <button
                      type="submit"
                      disabled={verificandoInvitacion}
                      className="w-full rounded-xl bg-cyan-500 px-4 py-3 font-semibold text-slate-950 transition hover:bg-cyan-400 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {verificandoInvitacion
                        ? 'Verificando...'
                        : 'Acceder a la autorización'}
                    </button>
                  </form>
                </section>
              </main>
            );
          }

      return (
        <main className="mx-auto w-full max-w-3xl py-8">
          <header className="mb-8 text-center">
            <p className="mb-3 text-sm font-semibold uppercase tracking-[0.25em] text-cyan-400">
              StreamPulse
            </p>

            <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
              Streamer de la semana
            </h1>

            <p className="mt-3 text-sm leading-6 text-zinc-400">
              Completa la autorización y aporta los materiales para preparar tu ficha.
            </p>
          </header>

          <div className="mb-6 grid grid-cols-2 gap-3" role="tablist" aria-label="Formulario de participación">
            <button
              type="button"
              role="tab"
              id="tab-materiales"
              aria-selected={activeTab === 'materiales'}
              aria-controls="panel-materiales"
              onClick={() => setActiveTab('materiales')}
              className={`rounded-xl border p-4 text-left transition ${
                activeTab === 'materiales'
                  ? 'border-cyan-400 bg-cyan-400/10 text-white'
                  : 'border-white/10 bg-white/[0.03] text-zinc-400 hover:bg-white/[0.06]'
              }`}
            >
              <span className="block text-sm font-semibold">1. Datos y materiales</span>
              <span className="mt-1 block text-xs">Datos, imagen y presentación</span>
            </button>

            <button
              type="button"
              role="tab"
              id="tab-autorizacion"
              aria-selected={activeTab === 'autorizacion'}
              aria-controls="panel-autorizacion"
              onClick={() => {
                const resultado = validarDatos();

                if (resultado === true) {
                  setMensaje('');
                  setActiveTab('autorizacion');
                } else {
                  setMensaje(String(resultado));
                  setActiveTab('materiales');
                }
              }}
              className={`rounded-xl border p-4 text-left transition ${
                activeTab === 'autorizacion'
                  ? 'border-cyan-400 bg-cyan-400/10 text-white'
                  : 'border-white/10 bg-white/[0.03] text-zinc-400 hover:bg-white/[0.06]'
              }`}
            >
              <span className="block text-sm font-semibold">2. Autorización</span>
              <span className="mt-1 block text-xs">Permisos y condiciones</span>
            </button>
          </div>

          <form onSubmit={enviarFormulario} className="space-y-6">

          {mensaje && (
            <div
              ref={mensajeResultadoRef}
              tabIndex={-1}
              role="status"
              aria-live="polite"
              className={`rounded-xl border p-4 text-sm leading-6 ${
                tipoMensaje === 'success'
                  ? 'border-emerald-400/40 bg-emerald-400/10 text-emerald-100'
                  : 'border-amber-400/40 bg-amber-400/10 text-amber-100'
              }`}
            >
              <p className="font-semibold">
                {tipoMensaje === 'success'
                  ? 'Solicitud recibida'
                  : 'Revisa tu solicitud'}
              </p>
              <p className="mt-1">{mensaje}</p>
            </div>
          )}


    {errorFormulario && (
      <div
        role="alert"
        className="rounded-xl border border-red-400/40 bg-red-400/10 p-4 text-sm leading-6 text-red-100"
      >
        {errorFormulario}
      </div>
    )}

            {activeTab === 'autorizacion' ? (
              <div id="panel-autorizacion" role="tabpanel" aria-labelledby="tab-autorizacion" className="space-y-6">


                <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-5 sm:p-7">
                  <h2 className="mb-3 text-xl font-semibold text-white">3. Finalidad</h2>
                  <p className="text-sm leading-7 text-zinc-300">
                    La participación es voluntaria y gratuita. StreamPulse busca
                    dar visibilidad a creadores mediante una ficha temporal.
                    La publicación no garantiza un aumento de audiencia, seguidores
                    ni resultados.
                  </p>
                </section>

                <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-5 sm:p-7">
                <h2 className="mb-3 text-xl font-semibold text-white">
                  4. Permisos de publicación
                </h2>

                <p className="mb-5 text-sm leading-7 text-zinc-300">
                  Para participar en «Streamer de la semana» es necesario autorizar
                  los cuatro usos indicados a continuación. Cada autorización se
                  refiere a un uso específico de tus datos o materiales. Las cuatro
                  son obligatorias para poder preparar y publicar la ficha.
                </p>

                <div className="space-y-4">
                  {casilla(
                    'enlaceCanal',
                    'Publicar el enlace a mi canal de Twitch en la ficha.',
                    true
                  )}
                  {casilla(
                    'presentacion',
                    'Publicar el texto de presentación facilitado para mi ficha.',
                    true
                  )}
                  {casilla(
                    'avatar',
                    'Utilizar el avatar de mi canal de Twitch en la ficha.',
                    true
                  )}
                  {casilla(
                    'fotografia',
                    'Utilizar la fotografía que he facilitado para mi ficha.',
                    true
                  )}
                </div>

                <p className="mt-5 text-sm leading-7 text-zinc-300">
                  Declaro que dispongo de los derechos o permisos necesarios para
                  autorizar el uso de los materiales que facilito. No aportaré
                  materiales de terceros sobre los que no tenga autorización suficiente.
                </p>

                <p className="mt-3 text-sm leading-7 text-zinc-300">
                  La autorización será gratuita, no exclusiva y limitada a la preparación,
                  publicación, difusión y archivo de mi ficha en «Streamer de la semana»
                  de StreamPulse. Solo se realizarán los ajustes técnicos necesarios para
                  mostrar correctamente los materiales, sin alterar sustancialmente su
                  significado ni utilizarlos de forma engañosa.
                </p>

                <p className="mt-3 text-sm leading-7 text-zinc-300">
                  Esta autorización no permite utilizar mi imagen o mis materiales en
                  campañas publicitarias comerciales, para vender productos, para entrenar
                  sistemas de inteligencia artificial ni para fines ajenos a esta iniciativa.
                </p>

                <p className="mt-5 text-sm leading-7 text-zinc-300">
                  La falta de aceptación de cualquiera de estas autorizaciones impedirá
                  completar la solicitud y publicar la ficha.
                </p>
                </section>

                <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-5 sm:p-7">
                  <h2 className="mb-3 text-xl font-semibold text-white">
                    5. Revisión y duración
                  </h2>

                  <h3 className="mb-3 text-base font-semibold text-white">
                  Una vez recibida tu solicitud y concedidas las autorizaciones correspondientes,
                  prepararemos tu ficha para su publicación.
                  </h3>

                  <p className="text-sm leading-7 text-zinc-300">
                  Antes de publicarla, te enviaremos por correo electrónico, como cortesía,
                  una captura de cómo quedará presentada en StreamPulse.

                  Esta vista previa tiene dos objetivos: que puedas ver cómo se mostrará tu ficha y
                  que tengas la oportunidad de comunicarnos cualquier error que detectes en tus datos,
                  tu presentación o los materiales utilizados.
                  </p>

                  <p className="mt-3 text-sm leading-7 text-zinc-300">
                  Esta revisión es exclusivamente informativa y no requiere una nueva autorización.
                  Los permisos de uso necesarios ya se han concedido al enviar la solicitud.
                  </p>

                  <p className="mt-3 text-sm leading-7 text-zinc-300">
                    Si detectas algún error, puedes comunicárnoslo para que lo corrijamos antes de la
                    publicación.
                    {" "}<strong className="text-white">
                    Si no recibimos ninguna observación, entenderemos que no has señalado ningún error y
                    la ficha continuará su proceso de publicación conforme a las autorizaciones concedidas
                    inicialmente.
                    </strong>{" "}
                  </p>

                  <p className="mt-3 text-sm leading-7 text-zinc-300">
                    La ficha destacada tendrá una duración prevista de siete días.
                    El archivo histórico podrá conservarse hasta un año desde la primera
                    publicación, mientras se mantenga la autorización correspondiente.
                  </p>

                  <p className="mt-4 text-sm leading-7 text-zinc-300">
                    Puedes solicitar la retirada de la autorización mediante{" "}
                    streampulse.contacto@proton.me. La retirada no garantiza la
                    eliminación de copias realizadas por terceros o conservadas en
                    cachés externas.
                  </p>
                </section>


                <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-5 sm:p-7">
                  <h2 className="mb-3 text-xl font-semibold text-white">
                    6. Comentarios y condiciones
                  </h2>

                  {campoArea(
                    'comentarios',
                    'Información adicional (opcional)',
                    '¿Hay algún dato, aclaración o circunstancia sobre tu participación o los materiales facilitados que debamos conocer?'
                  )}
                </section>

                <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-5 sm:p-7">
                  <h2 className="mb-3 text-xl font-semibold text-white">
                    7. Privacidad y aceptación
                  </h2>

                    <div className="space-y-4 text-sm leading-7 text-zinc-300">
                    <p>
                        <strong className="text-white">Responsable del tratamiento:</strong>{' '}
                        Luis Miguel Galacho Cherino.
                        <br />
                        <strong className="text-white">Contacto:</strong>{' '}
                        streampulse.contacto@proton.me
                    </p>

                    <p>
                        <strong className="text-white">Finalidad:</strong> gestionar la
                        participación, preparar y revisar la ficha, publicar exclusivamente
                        los datos y materiales autorizados, atender consultas y solicitudes
                        de retirada y conservar la evidencia de la autorización cuando
                        resulte necesario.
                    </p>

                    <p>
                        <strong className="text-white">Datos tratados:</strong> datos
                        identificativos y de contacto, alias público, enlace al canal,
                        materiales aportados, presentación propuesta y documentación
                        relacionada con la autorización.
                    </p>

                    <p>
                        <strong className="text-white">Base jurídica:</strong> las actuaciones
                        previas solicitadas por el participante, cuando corresponda; el
                        consentimiento para los usos que lo requieran; y el cumplimiento de
                        obligaciones legales o la defensa de reclamaciones cuando resulte
                        aplicable.
                    </p>

                    <p>
                        <strong className="text-white">Destinatarios:</strong> la ficha
                        autorizada será accesible públicamente por internet. Los proveedores
                        tecnológicos que intervengan en la gestión, el alojamiento y las
                        comunicaciones se identificarán conforme a los servicios que se
                        utilicen efectivamente.
                    </p>

                    <p>
                        <strong className="text-white">Conservación:</strong> la ficha pública
                        seguirá los plazos indicados en este documento. Los datos de contacto
                        y las autorizaciones se conservarán durante el tiempo necesario para
                        gestionar la participación y atender las obligaciones o
                        responsabilidades que correspondan.
                    </p>

                    <p>
                        <strong className="text-white">Derechos:</strong> puedes solicitar
                        acceso, rectificación, supresión, limitación u oposición cuando
                        corresponda, así como retirar el consentimiento para los tratamientos
                        basados en él, escribiendo a streampulse.contacto@proton.me. También
                        puedes presentar una reclamación ante la Agencia Española de
                        Protección de Datos.
                    </p>

                    <p>
                        La información completa estará disponible en la{' '}
                        <a
                        href="/privacidad"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-cyan-400 underline underline-offset-4 hover:text-cyan-300"
                        >
                        política de privacidad de StreamPulse
                        </a>.
                    </p>
                    </div>
                </section>

                <div className="my-5 border-t border-white/10" />

                <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
                  <p className="mb-3 text-sm leading-7 text-zinc-300">
                    «Streamer de la semana» está dirigida exclusivamente a personas
                    mayores de edad. Para participar, debes tener al menos 18 años.
                  </p>

                  {casilla(
                    'mayorEdad',
                    'Declaro que tengo 18 años o más.',
                    true
                  )}
                </div>

                <h3 className="mb-3 text-lg font-semibold text-white">
                Declaración y aceptación
                </h3>

                <p className="mb-4 text-sm leading-7 text-zinc-300">
                  Declaro que he leído y comprendido las condiciones de participación
                  y que otorgo las cuatro autorizaciones específicas descritas en este
                  documento. Comprendo que todas son necesarias para completar la
                  solicitud y publicar mi ficha, que mi participación es voluntaria y
                  gratuita y que recibiré una vista previa informativa antes de la publicación.
                </p>

                {casilla(
                'acepta',
                'He leído y acepto las condiciones de participación y las cuatro autorizaciones descritas.',
                true
                )}

                <h3>Justificante de autorización</h3>
                <p className="mt-4 text-xs leading-5 text-amber-200/80">
                  Una vez recibida tu solicitud, te enviaremos por correo electrónico un
                  justificante en PDF con el identificador de la solicitud, la fecha y
                  hora de recepción, la versión de las condiciones y las cuatro autoriza-
                  ciones otorgadas y registradas. Este documento confirma el registro de
                  tu solicitud y te permite conservar una copia de las condiciones y los
                  permisos declarados.
                  No implica que la ficha se haya publicado ni constituye una aprobación
                  del contenido final.
                </p>

                <button
                  type="button"
                  onClick={() => setActiveTab('materiales')}
                  className="w-full rounded-xl bg-cyan-400 px-5 py-3 font-semibold text-slate-950 transition hover:bg-cyan-300"
                >
                  Volver a datos y materiales
                </button>
              </div>
            ) : (
              <div id="panel-materiales" role="tabpanel" aria-labelledby="tab-materiales" className="space-y-6">
                            <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-5 sm:p-7">
                  <h2 className="mb-5 text-xl font-semibold text-white">
                    1. Datos del participante
                  </h2>

                  <div className="grid gap-5 sm:grid-cols-2">
                    <div className="space-y-3">
                      <label className="block space-y-2">
                        <span className="text-sm font-medium text-zinc-200">
                          Enlace del canal de Twitch *
                        </span>

                        <input
                          id="canal"
                          name="canal"
                          type="url"
                          required
                          value={form.canal}
                          onChange={(event) => {
                            verificacionTwitchIdRef.current += 1;
                            setVerificandoTwitch(false);

                            const valor = event.target.value;

                            actualizar('canal', valor);
                            setCanalVerificado(null);
                            setErrorTwitch('');

                            setForm((anterior) => ({
                              ...anterior,
                              canal: valor,
                              alias: '',
                              enlaceAvatar: '',
                            }));



                          }}
                          placeholder="https://www.twitch.tv/nombrecanal"
                          className="w-full rounded-xl border border-white/10 bg-black/20 px-4 py-3 text-white outline-none transition focus:border-cyan-400"
                        />
                      </label>

                    <button
                      type="button"
                      onClick={verificarCanalTwitch}
                      disabled={verificandoTwitch || !form.canal.trim()}
                      className="rounded-xl border border-cyan-400/40 px-4 py-2 text-sm font-semibold text-cyan-300 transition hover:bg-cyan-400/10 disabled:cursor-wait disabled:opacity-50"
                    >
                      {verificandoTwitch ? 'Verificando canal…' : 'Verificar mi canal'}
                    </button>

                    {errorTwitch && (
                      <p role="alert" className="text-sm text-amber-200">
                        {errorTwitch}
                      </p>
                    )}

                    {canalVerificado && (
                      <div className="flex items-center gap-3 rounded-xl border border-emerald-400/30 bg-emerald-400/5 p-3">
                        {canalVerificado.profileImageUrl && (
                          <img
                            src={canalVerificado.profileImageUrl}
                            alt={`Avatar de ${canalVerificado.displayName}`}
                            className="h-12 w-12 rounded-full object-cover"
                          />
                        )}

                        <div className="min-w-0">
                          <p className="font-semibold text-white">
                            {canalVerificado.displayName}
                          </p>

                          <p className="text-sm text-emerald-200">
                            Canal verificado en Twitch
                          </p>
                        </div>
                      </div>
                    )}
                  </div>

                  {campoTexto('alias', 'Nombre público o alias', 'text', true)}
                  {campoTexto('email', 'Correo electrónico de contacto', 'email', true)}
                  {campoTexto('nombreLegal', 'Nombre legal', 'text', true)}
                </div>
              </section>
              <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-5 sm:p-7">

                <h2 className="mb-4 text-xl font-semibold text-white">
                  2. Avatar y fotografía
                </h2>

                <p className="mb-5 text-sm leading-7 text-zinc-300">
                  Puedes aportar el enlace a tu avatar de Twitch y seleccionar una imagen
                  desde tu dispositivo para comprobar cómo se verá en StreamPulse.
                  La imagen no se subirá hasta que envíes la solicitud.
                </p>

                <div className="space-y-5">
                  {campoTexto('enlaceAvatar', 'Enlace al avatar de Twitch', 'url')}

                  <div className="space-y-2">
                    <label
                      htmlFor="imagenSeleccionada"
                      className="block text-sm font-medium text-zinc-200"
                    >
                      Fotografía para la ficha
                    </label>

                      <input
                        id="imagenSeleccionada"
                        name="imagenSeleccionada"
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        disabled={enviando}
                        onChange={(event) => {
                          const archivo = event.target.files?.[0] || null;
                          setErrorImagen('');

                          if (!archivo) {
                            setImagenSeleccionada(null);
                            setUploadId(null);
                            setOrigenImagen(
                              form.enlaceImagen.trim() ? 'url' : null
                            );
                            setImagenPreviaCargada(false);
                            return;
                          }

                          const tiposPermitidos = [
                            'image/jpeg',
                            'image/png',
                            'image/webp',
                          ];

                          if (!tiposPermitidos.includes(archivo.type)) {
                            setImagenSeleccionada(null);
                            setUploadId(null);
                            setOrigenImagen(
                              form.enlaceImagen.trim() ? 'url' : null
                            );
                            setImagenPreviaCargada(false);
                            event.target.value = '';
                            setErrorImagen('Selecciona una imagen JPG, PNG o WebP.');
                            return;
                          }

                          if (archivo.size > 2 * 1024 * 1024) {
                            setImagenSeleccionada(null);
                            setUploadId(null);
                            setOrigenImagen(
                              form.enlaceImagen.trim() ? 'url' : null
                            );
                            setImagenPreviaCargada(false);
                            event.target.value = '';
                            setErrorImagen('La imagen no puede superar los 2 MB.');
                            return;
                          }

                          setUploadId(crypto.randomUUID());
                          setImagenSeleccionada(archivo);
                          setOrigenImagen('local');
                          setImagenPreviaCargada(false);
                          setErrorImagen('');
                          setOrigenImagen('local');
                          setImagenPreviaCargada(false);
                        }}
                        className="block w-full rounded-xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-zinc-200 file:mr-4 file:rounded-lg file:border-0 file:bg-zinc-800 file:px-4 file:py-2 file:text-sm file:font-medium file:text-white hover:file:bg-zinc-700"
                      />

                      {imagenSeleccionada && (
                        <button
                          type="button"
                          disabled={enviando}
                          onClick={() => {
                            setImagenSeleccionada(null);
                            setUploadId(null);
                            setErrorImagen('');
                            setOrigenImagen(
                              form.enlaceImagen.trim() ? 'url' : null
                            );
                            setImagenPreviaCargada(false);

                            const selector = document.getElementById('imagenSeleccionada');
                            if (selector) selector.value = '';
                          }}
                          className="text-sm text-cyan-300 underline hover:text-cyan-200 disabled:opacity-50"
                        >
                          Quitar imagen seleccionada y volver a la URL
                        </button>
                      )}

                    <p className="text-xs leading-5 text-zinc-400">
                      Formatos admitidos: JPG, PNG y WebP. Tamaño máximo: 2 MB.
                    </p>

                    {errorImagen && (
                      <p role="alert" className="text-sm text-red-400">
                        {errorImagen}
                      </p>
                    )}
                  </div>

                  {imagenVistaPrevia && (
                    <div className="border-t border-zinc-700 pt-6">
                      <p className="mb-4 text-sm font-semibold text-zinc-300">
                        Vista previa de la imagen
                      </p>

                      <article className="overflow-hidden rounded-2xl border border-purple-500/30 bg-zinc-950">
                        <img
                          key={imagenVistaPrevia}
                          src={imagenVistaPrevia}
                          alt="Vista previa de la imagen"
                          className="max-h-[420px] w-full bg-black object-contain"
                          onError={(event) => {
                            event.currentTarget.style.display = 'none';
                            setImagenPreviaCargada(false);
                            setErrorImagen(
                              'No se ha podido cargar la imagen. Comprueba la URL o selecciona otro archivo.'
                            );
                          }}
                          onLoad={(event) => {
                            event.currentTarget.style.display = 'block';
                            setImagenPreviaCargada(true);
                            setErrorImagen('');
                          }}
                        />
                      </article>

                      {errorImagen ? (
                        <p role="alert" className="mt-3 text-sm text-red-400">
                          {errorImagen}
                        </p>
                      ) : (
                        <p className="mt-3 text-xs leading-5 text-zinc-400">
                          {origenImagen === 'local'
                            ? 'Vista previa del archivo local. Todavía no se ha subido.'
                            : 'Vista previa de la imagen enlazada. Todavía no se ha importado.'}
                        </p>
                      )}
                    </div>
                  )}

                  {campoTexto(
                    'enlaceImagen',
                    'O utiliza una URL pública para la imagen',
                    'url'
                  )}
                </div>
                </section>

              <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-5 sm:p-7">
                <h2 className="mb-3 text-xl font-semibold text-white">
                  3. Tu presentación
                </h2>

                {campoArea(
                  'descripcion',
                  'Presentación o descripción propuesta',
                  'Cuéntanos quién eres, qué contenido creas y qué te gustaría destacar.',
                  6,
                  true
                )}

                <p className="mt-3 text-xs leading-5 text-zinc-400">
                Recibirás una captura de cortesía para comprobar cómo queda tu presentación
                en la vista previa y comunicar posibles errores antes de la publicación.
                </p>
              </section>

              <div className="flex flex-col gap-3 sm:flex-row">
              <button
                type="button"
                onClick={() => setActiveTab('autorizacion')}
                className="w-full rounded-xl border border-white/15 px-5 py-3 font-medium text-zinc-200 transition hover:bg-white/5"
              >
                Continuar a autorización
              </button>

                  <button
                    type="submit"
                    disabled={enviando}
                    className="w-full rounded-xl bg-cyan-400 px-5 py-3 font-semibold text-slate-950 transition hover:bg-cyan-300 disabled:opacity-50"
                  >
                    {enviando ? 'Enviando solicitud…' : 'Enviar solicitud'}
                  </button>
              </div>
            </div>
          )}
        </form>

        <footer className="mt-8 text-center text-xs text-zinc-500">
          StreamPulse · Autorización de uso limitado para «Streamer de la semana»
        </footer>
      </main>
    );
  }
