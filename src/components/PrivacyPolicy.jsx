import React from 'react';
const Section = ({ number, title, children }) => (
  <section className="scroll-mt-6 border-b border-zinc-800/80 py-6 last:border-b-0">
    <h2 className="text-lg font-bold tracking-tight text-white sm:text-xl">
      <span className="mr-2 text-twitch">{number}.</span>{title}
    </h2>
    <div className="mt-3 space-y-3 text-sm leading-7 text-zinc-300 sm:text-base">
      {children}
    </div>
  </section>
);
const ContactLink = ({ children = 'streampulse.contacto@proton.me' }) => (
  <a
    className="break-words text-violet-300 underline decoration-violet-500/50 underline-offset-4 hover:text-violet-200"
    href="mailto:streampulse.contacto@proton.me"
  >
    {children}
  </a>
);
export default function PrivacyPolicy() {
  return (
    <article className="mx-auto w-full max-w-4xl flex-1">
      <div className="overflow-hidden rounded-2xl border border-zinc-800 bg-darkCard shadow-xl">
        <header className="border-b border-zinc-800 bg-gradient-to-br from-violet-950/50 via-darkCard to-darkCard p-6 sm:p-9">
          <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-violet-500/30 bg-violet-500/10 px-3 py-1 text-xs font-semibold text-violet-200">
            <span aria-hidden="true">🔒</span> Transparencia y privacidad
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
            Política de privacidad de{' '}
            <span className="text-violet-400">StreamPulse</span>
          </h1>
          <p className="mt-4 max-w-2xl text-sm leading-6 text-zinc-400 sm:text-base">
            Información sobre el tratamiento de datos personales al utilizar
            StreamPulse y participar en la iniciativa Streamer de la semana.
          </p>
          <p className="mt-4 text-xs text-zinc-500">
            Última actualización: 15 de noviembre de 2026
          </p>
        </header>
        <div className="px-6 sm:px-9">
          <Section number="1" title="Responsable">
            <p>
              <strong className="text-zinc-100">Responsable:</strong>{' '}
              Luis Miguel Galacho Cherino
            </p>
            <p>
              <strong className="text-zinc-100">Contacto:</strong>{' '}
              <ContactLink />
            </p>
            <p>
              <strong className="text-zinc-100">Web:</strong>{' '}
              <a
                className="break-words text-violet-300 underline decoration-violet-500/50 underline-offset-4 hover:text-violet-200"
                href="https://streampulsedashboard.vercel.app"
                target="_blank"
                rel="noopener noreferrer"
              >
                https://streampulsedashboard.vercel.app
              </a>
            </p>
            <p>
              StreamPulse es un proyecto independiente dedicado al
              descubrimiento de videojuegos y streamers. No está afiliado ni
              patrocinado por Twitch.
            </p>
          </Section>
          <Section number="2" title="¿Qué datos recogemos?">
            <p>
              StreamPulse utiliza únicamente la información necesaria para
              sus funciones y distingue los datos privados de los materiales
              destinados a mostrarse públicamente.
            </p>
            <ul className="list-disc space-y-2 pl-6 marker:text-violet-400">
              <li>
                <strong className="text-zinc-100">Recomendaciones:</strong>{' '}
                enlace público al canal de Twitch y motivo de la recomendación,
                recibidos por correo para su valoración.
              </li>
              <li>
                <strong className="text-zinc-100">
                  Autorizaciones de participación:
                </strong>{' '}
                nombre y apellidos legales, datos de contacto necesarios para
                gestionar la autorización, alias público, enlace al canal y
                documentación que acredita los permisos concedidos.
              </li>
              <li>
                <strong className="text-zinc-100">
                  Materiales de publicación:
                </strong>{' '}
                alias, enlace al canal, presentación aprobada, avatar, logotipo,
                fotografías y otros materiales que la persona participante
                facilite y autorice expresamente.
              </li>
              <li>
                <strong className="text-zinc-100">Comunicaciones:</strong>{' '}
                mensajes y correos relacionados con recomendaciones,
                autorizaciones, consultas y solicitudes de retirada.
              </li>
              <li>
                <strong className="text-zinc-100">Datos técnicos:</strong>{' '}
                datos necesarios para transmitir solicitudes, mantener el
                funcionamiento de la web, diagnosticar errores y proteger el
                servicio frente a usos abusivos o ataques.
              </li>
              <li>
                <strong className="text-zinc-100">Votaciones:</strong>{' '}
                identificador temporal del navegador y fecha del voto,
                utilizados para aplicar el intervalo de participación de
                24 horas.
              </li>
            </ul>
            <p>
              No solicitamos habitualmente DNI, domicilio ni teléfono para
              participar. Si una circunstancia concreta exige información
              adicional, se explicará previamente su finalidad.
            </p>
          </Section>
          <Section number="3" title="¿Para qué utilizamos los datos?">
            <p>Los datos se utilizan para las siguientes finalidades:</p>
            <ul className="list-disc space-y-2 pl-6 marker:text-violet-400">
              <li>Recibir y valorar recomendaciones de canales.</li>
              <li>Contactar con las personas participantes cuando sea necesario.</li>
              <li>Gestionar las autorizaciones y preparar las fichas públicas.</li>
              <li>Publicar los materiales aprobados y mantener su archivo previsto.</li>
              <li>Atender consultas, solicitudes de retirada y ejercicio de derechos.</li>
              <li>Gestionar las votaciones y limitar temporalmente la participación repetida desde un mismo navegador.</li>
              <li>Prevenir spam, automatizaciones abusivas, manipulación e intrusiones.</li>
            </ul>
            <p>
            <strong className="text-zinc-100">
              Compromiso de privacidad:
            </strong>{' '}
            StreamPulse nunca venderá, alquilará ni comercializará datos
            personales obtenidos a través de la plataforma, independientemente
            de que sean públicos o privados. Tampoco elaboramos perfiles
            comerciales de los visitantes ni utilizamos los datos de
            participación para campañas publicitarias ajenas al proyecto.
            </p>
          </Section>
          <Section number="4" title="¿Qué información publicamos?">
            <p>
              En las fichas de Streamer de la semana publicamos exclusivamente
              los materiales autorizados y aprobados por la persona
              participante: alias, enlace al canal, presentación, avatar,
              logotipo, fotografías y otros elementos acordados.
            </p>
            <p>
              La persona participante revisa la ficha antes de su publicación.
              No publicamos nombres legales, datos privados de contacto,
              autorizaciones firmadas ni conversaciones personales.
            </p>
            <p>
              La participación es voluntaria y gratuita. La publicación no
              garantiza un aumento de audiencia ni obliga a la persona
              participante a promocionar StreamPulse.
            </p>
          </Section>
          <Section number="5" title="Base jurídica">
            <p>
              El tratamiento se fundamenta en la base jurídica que corresponde
              a cada finalidad: el consentimiento para publicar fichas y
              utilizar materiales autorizados; la gestión de las solicitudes
              que realiza la persona interesada; y, cuando resulte aplicable,
              el interés legítimo en mantener la seguridad y evitar abusos.
            </p>
            <p>
              Puedes retirar el consentimiento en cualquier momento escribiendo
              a <ContactLink />. La retirada no afecta a la licitud del
              tratamiento realizado antes de retirarlo ni elimina las
              obligaciones legales de conservación que puedan existir.
            </p>
          </Section>
          <Section number="6" title="Dónde se almacenan los datos">
            <p>
              StreamPulse utiliza distintos servicios para gestionar el funcionamiento
              de la web y las autorizaciones:
            </p>
            <ul className="list-disc space-y-3 pl-6 marker:text-violet-400">
              <li>
                <strong className="text-zinc-100">Vercel:</strong>{' '}
                aloja la web y ejecuta sus funciones de servidor.
              </li>
              <li>
                <strong className="text-zinc-100">Proton Mail:</strong>{' '}
                recibe las recomendaciones, autorizaciones firmadas y comunicaciones
                relacionadas con el proyecto.
              </li>
              <li>
                <strong className="text-zinc-100">Equipo privado del responsable:</strong>{' '}
                conserva los documentos de autorización firmados y la documentación
                privada de los participantes. Estos documentos no se suben a Supabase
                ni se incorporan a la base de datos de las fichas.
              </li>
              <li>
                <strong className="text-zinc-100">Google Apps Script y Google Drive:</strong>{' '}
                intervienen en la gestión de las solicitudes y en el procesamiento
                de las imágenes enviadas a través del formulario.
              </li>
              <li>
                <strong className="text-zinc-100">Hojas de cálculo:</strong>{' '}
                contienen registros administrativos preparados por el responsable
                para dejar constancia de las autorizaciones recibidas y de su estado.
                No contienen copias de los documentos firmados.
              </li>
              <li>
                <strong className="text-zinc-100">Supabase:</strong>{' '}
                almacena las imágenes y los materiales autorizados destinados a
                preparar y publicar las fichas de Streamer de la semana.
              </li>
              <li>
                <strong className="text-zinc-100">GitHub:</strong>{' '}
                aloja el código fuente del proyecto, no las autorizaciones ni la
                documentación privada.
              </li>
            </ul>
            <p>
              Los servicios externos pueden intervenir en la tramitación técnica
              de las solicitudes, pero los documentos de autorización firmados
              se conservan de forma privada en el equipo del responsable,
              separados de los materiales destinados a publicación.
            </p>
          </Section>
          <Section number="7" title="Proveedores y transferencias internacionales">
            <p>
              StreamPulse depende de proveedores tecnológicos externos para
              alojar la web, gestionar las comunicaciones, procesar solicitudes
              y almacenar determinados datos.
            </p>
            <p>
              Estos proveedores pueden tener su sede o tratar información
              desde países distintos de España y de la Unión Europea.
              Por ello, algunos tratamientos pueden implicar transferencias
              internacionales de datos personales.
            </p>
            <p>
              Cuando estas transferencias se produzcan, deberán contar con
              las garantías exigidas por la normativa de protección de datos,
              como decisiones de adecuación o cláusulas contractuales tipo,
              según corresponda a cada proveedor.
            </p>
          </Section>
          <Section number="8" title="Conservación de los datos">
            <ul className="list-disc space-y-3 pl-6 marker:text-violet-400">
              <li>
                <strong className="text-zinc-100">Recomendaciones:</strong>{' '}
                se reciben por correo para su valoración. No se crea por este
                motivo un registro permanente de nominaciones en la base de
                datos de publicación. Los correos se conservan en el buzón
                mientras sean necesarios para gestionar la recomendación y
                conforme a las necesidades de conservación de las comunicaciones.
              </li>
              <li>
                <strong className="text-zinc-100">
                  Autorizaciones y datos privados:
                </strong>{' '}
                se conservan en el equipo personal del responsable mientras
                sean necesarios para acreditar los permisos, gestionar una
                retirada y atender posibles obligaciones legales o
                responsabilidades. Después se eliminan de forma segura cuando
                ya no exista una finalidad legítima para conservarlos.
              </li>
              <li>
                <strong className="text-zinc-100">Ficha pública:</strong>{' '}
                puede permanecer en el archivo histórico durante un máximo
                de 365 días desde su primera publicación, siempre que se
                mantenga la autorización correspondiente.
              </li>
              <li>
                <strong className="text-zinc-100">
                  Materiales de publicación en Supabase:
                </strong>{' '}
                se conservan mientras sean necesarios para gestionar la ficha
                y su periodo de archivo. Cuando corresponde retirar una ficha,
                los materiales dejan de estar disponibles públicamente y se
                eliminan del almacenamiento de publicación cuando ya no sean
                necesarios para una finalidad legítima.
              </li>
              <li>
                <strong className="text-zinc-100">Datos de votación:</strong>{' '}
                el identificador temporal del navegador se utiliza durante
                24 horas para gestionar el intervalo de participación. No se
                presenta como una identidad personal verificada ni como una
                garantía de un voto por persona.
              </li>
              <li>
                <strong className="text-zinc-100">Datos técnicos:</strong>{' '}
                se conservan durante el tiempo necesario para resolver
                incidencias, mantener la seguridad y atender las necesidades
                operativas del servicio.
              </li>
            </ul>
            <p>
              Puedes solicitar la retirada de una ficha escribiendo a{' '}
              <ContactLink />. StreamPulse retirará la ficha de los espacios
              públicos que controla y dejará de utilizar los materiales para
              nuevas publicaciones, salvo que exista una base jurídica que
              permita o exija un tratamiento concreto.
            </p>
            <p>
              La retirada no garantiza la desaparición inmediata de copias
              realizadas por terceros, capturas externas o resultados que
              permanezcan temporalmente en cachés de buscadores.
            </p>
          </Section>
          <Section number="9" title="Seguridad">
            <p>
              StreamPulse aplica medidas proporcionadas para proteger la
              información, restringir el acceso a los documentos privados
              y mantener separados los datos confidenciales y los materiales
              públicos.
            </p>
            <p>
              Las medidas de seguridad se orientan especialmente a prevenir
              accesos no autorizados, intrusiones, spam, automatizaciones
              abusivas y manipulaciones de las funciones participativas.
              La seguridad se aplica de forma proporcional al riesgo y no
              implica vigilar indiscriminadamente la actividad cotidiana
              de los visitantes.
            </p>
          </Section>
          <Section number="10" title="Tus derechos">
            <p>
              Puedes solicitar el acceso a tus datos, su rectificación o
              supresión, la limitación de su tratamiento, oponerte al
              tratamiento cuando proceda y ejercer el derecho a la portabilidad
              en los casos previstos por la normativa.
            </p>
            <p>
              Para ejercer tus derechos, escribe a <ContactLink /> e indica
              qué solicitud deseas realizar. Si fuera necesario comprobar
              razonablemente tu identidad para evitar entregar datos a otra
              persona, se te explicará cómo hacerlo de forma proporcionada.
            </p>
            <p>
              También puedes retirar tu consentimiento cuando el tratamiento
              se base en él o presentar una reclamación ante la{' '}
              <a
                className="text-violet-300 underline decoration-violet-500/50 underline-offset-4 hover:text-violet-200"
                href="https://www.aepd.es/"
                target="_blank"
                rel="noopener noreferrer"
              >
                Agencia Española de Protección de Datos
              </a>.
            </p>
          </Section>
          <Section number="11" title="Participación de menores">
            <p>
              La iniciativa Streamer de la semana está dirigida exclusivamente
              a personas mayores de 18 años. Por este motivo, no se aceptan
              solicitudes de participación de menores de edad.
            </p>
          </Section>
          <Section number="12" title="Cambios en esta política">
            <p>
              Esta política se actualizará si cambian las finalidades del
              proyecto, los servicios utilizados o las obligaciones legales.
              La versión vigente estará disponible en la web con su fecha
              de actualización.
            </p>
          </Section>
        </div>
        <div className="border-t border-zinc-800 bg-zinc-950/40 px-6 py-5 text-xs leading-5 text-zinc-500 sm:px-9">
          StreamPulse es un proyecto independiente. Para consultas sobre
          privacidad, utiliza el correo de contacto indicado en esta política.
        </div>
      </div>
    </article>
  );
}