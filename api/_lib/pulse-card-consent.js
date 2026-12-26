
import { createHash } from 'node:crypto';

export const PULSE_CARD_BASIC_CONSENT_VERSION =
  'PULSE-CARD-BASIC-v1.0';

export const PULSE_CARD_BASIC_CONSENT_TEXT = `
1. ¿Qué es Pulse Card?

Pulse Card es una herramienta gratuita de StreamPulse que permite a los creadores de Twitch generar una tarjeta visual con información pública de su canal, tanto si están retransmitiendo en directo como si están desconectados.

La tarjeta está pensada para que puedas presentar tu actividad y compartirla en tus redes o comunidades.

2. Verificación de tu cuenta

Para generar una tarjeta propia necesitamos comprobar que eres quien controla el canal de Twitch que deseas utilizar.

Esta comprobación se realiza mediante la autorización oficial de Twitch. StreamPulse no solicita tu contraseña ni necesita acceso a tus mensajes, chat, moderación o gestión de retransmisiones.

3. ¿Qué información consultamos?

Una vez verificada tu identidad, consultamos los datos públicos necesarios para elaborar la tarjeta, como:

- Nombre público, alias e imagen de perfil.
- Estado de retransmisión.
- Título, categoría y espectadores actuales, cuando estés en directo.
- Información de tus últimos vídeos guardados y sus estadísticas disponibles.
- Otros datos públicos necesarios para contextualizar las estadísticas mostradas.

No publicaremos datos inventados ni presentaremos como actuales estadísticas que no hayan podido verificarse.

4. ¿Cómo utilizamos tus datos?

Los datos se utilizan para generar tu tarjeta, mostrarte una vista previa y permitirte descargarla.

Para mantener tu sesión, los tokens técnicos que proporciona Twitch se almacenan cifrados en nuestros servidores. No se guardan en el almacenamiento local del navegador.

La sesión tiene una duración máxima de ocho horas y se renueva por actividad, con un límite de dos horas de inactividad.

5. Tu tarjeta y su difusión

La generación y descarga de tu Pulse Card no implica que StreamPulse pueda publicar tu tarjeta, utilizarla como promoción o incorporarla a su escaparate público.

Si deseas aparecer en el escaparate de creadores de StreamPulse, podrás conceder esa autorización por separado, de forma opcional. Puedes utilizar Pulse Card sin aceptar esa promoción.

6. Tu decisión y la retirada de autorización

Tu participación es voluntaria. Puedes retirar tu autorización básica cuando quieras.

Si decides hacerlo, dejaremos de permitir nuevas generaciones, cerraremos tu sesión y retiraremos tu participación del escaparate y de la cola promocional, si existiera.

Si más adelante deseas volver a utilizar Pulse Card, podrás iniciar de nuevo el proceso, verificar tu cuenta y conceder una nueva autorización.

Si únicamente retiras el permiso promocional, podrás seguir utilizando Pulse Card y descargando tus tarjetas con normalidad.

7. Privacidad y conservación

StreamPulse conserva únicamente la información necesaria para prestar el servicio, mantener la seguridad y acreditar las autorizaciones otorgadas y retiradas.

Los registros de consentimiento podrán conservarse durante el tiempo que resulte necesario para atender obligaciones legales o posibles reclamaciones. Los datos operativos que dejen de ser necesarios se eliminarán conforme a los procedimientos del servicio.

Puedes consultar la información completa sobre el tratamiento de datos en la política de privacidad de StreamPulse.
`.trim();

export const PULSE_CARD_BASIC_CONSENT_SHA256 =
  createHash('sha256')
    .update(PULSE_CARD_BASIC_CONSENT_TEXT, 'utf8')
    .digest('hex');


/*
 * CONSENTIMIENTO PROMOCIONAL HISTÓRICO
 * PULSE-CARD-PROMO-v2.0
 *
 * Se conserva el texto original para mantener la trazabilidad
 * de las autorizaciones registradas con esta versión.
 */

export const PULSE_CARD_PROMO_CONSENT_V2_0_TEXT = `
# Autorización promocional de Pulse Card

Esta autorización es opcional e independiente de la autorización básica de Pulse Card.

## 1. Finalidad de StreamPulse

StreamPulse es una plataforma dedicada exclusivamente al descubrimiento y difusión de creadores de contenido relacionado con videojuegos y gaming.

## 2. Participación en el escaparate

Si aceptas estas condiciones y posteriormente envías tu tarjeta vertical, autorizas a StreamPulse a recibirla, almacenarla y utilizar esa versión concreta para revisar tu solicitud y, si resulta admitida, mostrar tu canal en el escaparate público de Pulse Card.

La participación es gratuita. El escaparate tendrá un máximo de doce tarjetas visibles y las solicitudes admitidas seguirán un orden de entrada FIFO. La admisión será siempre manual y editorial.

El envío no garantiza la publicación ni una posición determinada en el escaparate.

## 3. Imagen y elementos personalizados

La autorización comprende la tarjeta vertical que hayas diseñado y enviado, incluidos su composición, textos, fondo personalizado, imágenes y demás elementos gráficos incorporados.

Confirmas que dispones de los derechos, licencias o permisos necesarios para utilizar esos materiales, o que existe otra base legítima que permite su utilización para la finalidad descrita en este documento.

La imagen enviada para revisión no podrá ser sustituida ni modificada después de su autorización y envío. Si deseas presentar otra tarjeta, deberás retirar o cancelar la solicitud anterior y enviar una nueva.

## 4. Ámbito temático y criterios editoriales de publicación

StreamPulse está dedicado exclusivamente al gaming y los videojuegos.

Solo se admitirán canales cuyo contenido se ajuste a esta temática.

No se publicarán tarjetas que incorporen mensajes de carácter político, electoral, partidista o de propaganda ideológica, ni mensajes de promoción o proselitismo religioso.

También se excluirán contenidos de polémica, provocación, confrontación, hostigamiento o ataques dirigidos a personas o colectivos.

No se admitirán tarjetas cuyo texto, imágenes, símbolos o elementos gráficos contradigan la finalidad temática y el carácter de comunidad de StreamPulse.

La revisión será manual y se atenderá al contenido concreto y a su relación con la finalidad de la plataforma. StreamPulse podrá rechazar las solicitudes que incumplan estos criterios.

## 5. Presentación, difusión y publicidad de terceros

La tarjeta admitida podrá mostrarse públicamente en el escaparate de StreamPulse para facilitar el descubrimiento de tu canal.

La tarjeta incluirá un acceso a tu canal de Twitch.

Esta autorización no permite utilizar tu imagen en campañas comerciales de terceros, cederla a otras empresas para sus propias promociones ni emplearla para fines ajenos al escaparate de Pulse Card.

Tampoco se admitirán tarjetas que incorporen campañas publicitarias, patrocinios o promociones comerciales de terceros ajenos a la finalidad de Pulse Card, ni contenidos destinados a publicitar productos o servicios por cuenta de terceros.

La mera mención de un videojuego, plataforma o marca, o la inclusión de elementos gráficos cuyo uso esté autorizado o resulte legítimo, no constituirá por sí sola publicidad de terceros. Se atenderá a la finalidad y al contexto concreto de su inclusión en la tarjeta.

## 6. Permanencia

Las tarjetas admitidas tendrán una permanencia mínima efectiva de siete días en el escaparate, salvo retirada voluntaria o revocación de la autorización.

La salida se gestionará conforme al funcionamiento de la cola editorial. Si no existen nuevas solicitudes admitidas, no se retirará una tarjeta únicamente por haber transcurrido un plazo arbitrario.

## 7. Retirada y revocación

Puedes retirar tu solicitud o revocar esta autorización cuando quieras.

Si todavía está pendiente de revisión o en cola, dejará de participar en el proceso. Si ya está publicada, se retirará del escaparate.

La retirada de esta autorización promocional no afecta a tu autorización básica ni a tu posibilidad de seguir utilizando Pulse Card para generar, previsualizar y descargar tarjetas personales.

## 8. Conservación de la imagen

La imagen promocional se conservará en almacenamiento privado mientras sea necesaria para gestionar la solicitud y su publicación.

Una vez que la tarjeta abandone el escaparate, la imagen PNG se eliminará del almacenamiento promocional el tercer día posterior a su salida, conforme al procedimiento de conservación del servicio.

## 9. Propiedad intelectual y responsabilidad sobre los materiales

Esta autorización no transfiere a StreamPulse la propiedad de tu imagen, identidad, canal ni materiales originales, ni supone una cesión general de derechos de propiedad intelectual o industrial.

Confirmas que los textos, fotografías, ilustraciones, imágenes, logotipos, tipografías y demás recursos gráficos incorporados a tu tarjeta son propios, están debidamente autorizados o pueden utilizarse legítimamente para la finalidad prevista en esta autorización.

Eres responsable de contar con los derechos, licencias o permisos necesarios para esos usos. StreamPulse no adquiere derechos sobre los materiales más allá de la utilización concreta autorizada en este documento.

Cuando existan indicios razonables de que algún material podría estar utilizándose sin los derechos necesarios, StreamPulse podrá solicitar aclaraciones o documentación justificativa. También podrá rechazar la solicitud o retirar una tarjeta publicada cuando se constate un incumplimiento de estas condiciones o se reciba una reclamación suficientemente fundamentada sobre los derechos de terceros.

## 10. Privacidad

Los datos necesarios para identificar tu canal, registrar esta autorización, gestionar la solicitud y mostrar la tarjeta admitida serán tratados conforme a la política de privacidad de StreamPulse.

Los registros de consentimiento podrán conservarse durante el tiempo necesario para acreditar las autorizaciones y atender las obligaciones legales o posibles reclamaciones.

## Confirmación

Al aceptar estas condiciones confirmas que las has leído y comprendido.

La aceptación permite continuar con la preparación de tu tarjeta. La autorización concreta para utilizar y publicar la imagen que hayas diseñado se materializará cuando revises y envíes expresamente esa versión vertical.

Esta autorización es voluntaria, específica para Pulse Card y revocable.
`.trim();

export const PULSE_CARD_PROMO_CONSENT_V2_0_SHA256 =
  createHash('sha256')
    .update(PULSE_CARD_PROMO_CONSENT_V2_0_TEXT, 'utf8')
    .digest('hex');


/*
 * NUEVO CONSENTIMIENTO PROMOCIONAL
 * PULSE-CARD-PROMO-v2.1
 */

export const PULSE_CARD_PROMO_CONSENT_V2_TEXT = `
# Autorización promocional de Pulse Card

Esta autorización es opcional e independiente de la autorización básica de Pulse Card.

## 1. Finalidad de StreamPulse

StreamPulse es una plataforma dedicada al descubrimiento y difusión de creadores de contenido relacionado con videojuegos y gaming.

Su objetivo es facilitar el descubrimiento de creadores y ofrecer un espacio abierto a personas con sensibilidades, opiniones y valores diferentes, manteniendo el respeto hacia las personas y colectivos.

La apertura a la diversidad no implica la aceptación automática de cualquier contenido para su promoción. StreamPulse asume la responsabilidad editorial sobre los materiales que decide mostrar bajo su identidad.

## 2. Participación en el escaparate

Si aceptas estas condiciones y posteriormente envías tu tarjeta vertical, autorizas a StreamPulse a recibirla, almacenarla y utilizar esa versión concreta para revisar tu solicitud y, si resulta admitida, mostrar tu canal en el escaparate público de Pulse Card.

La participación es gratuita. El escaparate tendrá un máximo de doce tarjetas visibles y las solicitudes admitidas seguirán un orden de entrada FIFO. La admisión será siempre manual y editorial.

El envío no garantiza la publicación ni una posición determinada en el escaparate.

## 3. Imagen y elementos personalizados

La autorización comprende la tarjeta vertical que hayas diseñado y enviado, incluidos su composición, textos, fondo personalizado, imágenes y demás elementos gráficos incorporados.

Confirmas que dispones de los derechos, licencias o permisos necesarios para utilizar esos materiales, o que existe otra base legítima que permite su utilización para la finalidad descrita en este documento.

La imagen enviada para revisión no podrá ser sustituida ni modificada después de su autorización y envío. Si deseas presentar otra tarjeta, deberás retirar o cancelar la solicitud anterior y enviar una nueva.

## 4. Ámbito temático, criterios editoriales y convivencia

StreamPulse es una plataforma dedicada al descubrimiento y difusión de creadores de contenido relacionado con videojuegos y gaming.

La participación en el escaparate de Pulse Card está sujeta a criterios editoriales destinados a preservar la finalidad temática de la plataforma, la convivencia y el respeto hacia las personas y colectivos.

Solo se admitirán canales cuyo contenido se ajuste a la temática de StreamPulse y tarjetas cuyo conjunto de textos, imágenes, símbolos y elementos gráficos resulte compatible con estos principios.

En particular, no se admitirán tarjetas ni materiales promocionales que:

- Promuevan o hagan apología de actividades delictivas, o ensalcen conductas que constituyan una amenaza para la seguridad o los derechos de otras personas.
- Inciten a la violencia, las amenazas o las agresiones, o justifiquen su ejercicio contra personas o colectivos.
- Promuevan el odio, el acoso, el hostigamiento o la discriminación, o contengan ataques dirigidos a personas o colectivos.
- Difundan propaganda política, electoral, partidista o ideológica, o mensajes destinados al proselitismo religioso.
- Fomenten la intimidación, la confrontación o la alteración deliberada de la convivencia, mediante mensajes o elementos destinados a provocar enfrentamientos o degradar a otras personas.
- Contradigan la finalidad temática de StreamPulse, mediante contenidos ajenos al gaming o incompatibles con el carácter de su comunidad.
- Promocionen juegos de azar, apuestas, casinos, máquinas de juego o servicios relacionados con estas actividades.
- Promocionen contenido sexual explícito o canales cuya finalidad principal sea la exhibición sexual.
- Incorporen publicidad, patrocinios o promociones comerciales de terceros ajenos a la finalidad de Pulse Card, conforme a lo establecido en el apartado 5.

La revisión tendrá en cuenta el contenido concreto, su contexto y la finalidad promocional del conjunto. Se valorarán tanto los textos como las imágenes, símbolos y demás elementos gráficos incorporados a la tarjeta.

La mera expresión de opiniones, la crítica, el humor o la referencia a temas controvertidos no constituirán por sí solos un motivo de rechazo. La decisión deberá fundamentarse en la existencia de contenidos que entren dentro de los criterios de exclusión anteriores.

La presencia ocasional de mecánicas aleatorias propias de un videojuego no supondrá por sí sola que un canal promocione juegos de azar o apuestas. Se atenderá a la finalidad y al contexto del contenido.

StreamPulse podrá rechazar solicitudes que incumplan estos criterios, así como retirar tarjetas publicadas cuando se constate posteriormente un incumplimiento.

La admisión será siempre manual y editorial. La presentación de una solicitud no genera derecho a publicación ni obliga a StreamPulse a promocionar un contenido determinado.

## 5. Presentación, difusión y publicidad de terceros

La tarjeta admitida podrá mostrarse públicamente en el escaparate de StreamPulse para facilitar el descubrimiento de tu canal.

La tarjeta incluirá un acceso a tu canal de Twitch.

Esta autorización no permite utilizar tu imagen en campañas comerciales de terceros, cederla a otras empresas para sus propias promociones ni emplearla para fines ajenos al escaparate de Pulse Card.

Tampoco se admitirán tarjetas que incorporen campañas publicitarias, patrocinios o promociones comerciales de terceros ajenos a la finalidad de Pulse Card, ni contenidos destinados a publicitar productos o servicios por cuenta de terceros.

La mera mención de un videojuego, plataforma o marca, o la inclusión de elementos gráficos cuyo uso esté autorizado o resulte legítimo, no constituirá por sí sola publicidad de terceros. Se atenderá a la finalidad y al contexto concreto de su inclusión en la tarjeta.

## 6. Permanencia

Las tarjetas admitidas tendrán una permanencia mínima efectiva de siete días en el escaparate, salvo retirada voluntaria o revocación de la autorización.

La salida se gestionará conforme al funcionamiento de la cola editorial. Si no existen nuevas solicitudes admitidas, no se retirará una tarjeta únicamente por haber transcurrido un plazo arbitrario.

## 7. Retirada y revocación

Puedes retirar tu solicitud o revocar esta autorización cuando quieras.

Si todavía está pendiente de revisión o en cola, dejará de participar en el proceso. Si ya está publicada, se retirará del escaparate.

La retirada de esta autorización promocional no afecta a tu autorización básica ni a tu posibilidad de seguir utilizando Pulse Card para generar, previsualizar y descargar tarjetas personales.

## 8. Conservación de la imagen

La imagen promocional se conservará en almacenamiento privado mientras sea necesaria para gestionar la solicitud y su publicación.

Una vez que la tarjeta abandone el escaparate, la imagen PNG se eliminará del almacenamiento promocional el tercer día posterior a su salida, conforme al procedimiento de conservación del servicio.

## 9. Propiedad intelectual y responsabilidad sobre los materiales

Esta autorización no transfiere a StreamPulse la propiedad de tu imagen, identidad, canal ni materiales originales, ni supone una cesión general de derechos de propiedad intelectual o industrial.

Confirmas que los textos, fotografías, ilustraciones, imágenes, logotipos, tipografías y demás recursos gráficos incorporados a tu tarjeta son propios, están debidamente autorizados o pueden utilizarse legítimamente para la finalidad prevista en esta autorización.

Eres responsable de contar con los derechos, licencias o permisos necesarios para esos usos. StreamPulse no adquiere derechos sobre los materiales más allá de la utilización concreta autorizada en este documento.

Cuando existan indicios razonables de que algún material podría estar utilizándose sin los derechos necesarios, StreamPulse podrá solicitar aclaraciones o documentación justificativa. También podrá rechazar la solicitud o retirar una tarjeta publicada cuando se constate un incumplimiento de estas condiciones o se reciba una reclamación suficientemente fundamentada sobre los derechos de terceros.

## 10. Privacidad

Los datos necesarios para identificar tu canal, registrar esta autorización, gestionar la solicitud y mostrar la tarjeta admitida serán tratados conforme a la política de privacidad de StreamPulse.

Los registros de consentimiento podrán conservarse durante el tiempo necesario para acreditar las autorizaciones y atender las obligaciones legales o posibles reclamaciones.

## Confirmación

Al aceptar estas condiciones confirmas que las has leído y comprendido.

La aceptación permite continuar con la preparación de tu tarjeta. La autorización concreta para utilizar y publicar la imagen que hayas diseñado se materializará cuando revises y envíes expresamente esa versión vertical.

Esta autorización es voluntaria, específica para Pulse Card y revocable.
`.trim();

export const PULSE_CARD_PROMO_CONSENT_V2_VERSION =
  'PULSE-CARD-PROMO-v2.1';

export const PULSE_CARD_PROMO_CONSENT_V2_SHA256 =
  createHash('sha256')
    .update(PULSE_CARD_PROMO_CONSENT_V2_TEXT, 'utf8')
    .digest('hex');


/*
 * Alias de compatibilidad para posibles consumidores antiguos.
 * La versión vigente es v2.1.
 */

export const PULSE_CARD_PROMO_CONSENT_VERSION =
  PULSE_CARD_PROMO_CONSENT_V2_VERSION;
