# StreamPulse

**Un espacio independiente para descubrir Twitch, explorar el mundo de los videojuegos y dar visibilidad a sus creadores.**

[![Aplicación](https://img.shields.io/badge/Aplicación-En%20producción-7c3aed)](https://streampulsedashboard.vercel.app/)
[![React](https://img.shields.io/badge/React-Vite-61dafb)](https://react.dev/)
[![Node.js](https://img.shields.io/badge/Node.js-24-339933)](https://nodejs.org/)

**Aplicación:** https://streampulsedashboard.vercel.app/

StreamPulse es un proyecto independiente que reúne información sobre directos de Twitch, videojuegos, próximos lanzamientos y creadores de contenido en una misma aplicación.

El proyecto nace con una idea sencilla: ofrecer una forma accesible de explorar el ecosistema de Twitch y su entorno, combinando información procedente de distintas fuentes con algunas decisiones editoriales propias.

No pretende competir con las plataformas originales ni sustituir sus servicios. Busca construir una experiencia complementaria, con una identidad propia y margen para evolucionar.

---

## Contenido

- [Características](#características)
- [Criterios y filosofía del proyecto](#criterios-y-filosofía-del-proyecto)
- [Tecnologías](#tecnologías)
- [Arquitectura general](#arquitectura-general)
- [Instalación y desarrollo local](#instalación-y-desarrollo-local)
- [Variables de entorno](#variables-de-entorno)
- [Despliegue](#despliegue)
- [Privacidad y seguridad](#privacidad-y-seguridad)
- [Limitaciones conocidas](#limitaciones-conocidas)
- [Evolución y posibles bifurcaciones](#evolución-y-posibles-bifurcaciones)

## Características

### Dashboard de Twitch

Consulta de información sobre directos y categorías mediante Twitch Helix.

- Exploración de categorías populares.
- Consulta de canales en directo.
- Búsqueda de canales y contenido.
- Filtros por idioma.
- Información sobre espectadores y actividad observada.
- Actualización periódica de los datos.

### Juegos y streamers

Secciones destinadas a descubrir qué juegos y canales destacan entre los datos consultados.

Los rankings se construyen a partir de la información disponible en las muestras obtenidas, no de una base de datos histórica propia de toda la actividad de Twitch.

### Próximos lanzamientos

Información sobre próximos lanzamientos de videojuegos mediante RAWG.

### El mentidero gamer

Sección de noticias y actualidad alimentada por hasta cinco fuentes RSS/Atom de Google Alerts.

Incluye búsqueda, filtros y deduplicación de entradas. Los resultados se presentan como información procedente de sus fuentes originales, no como noticias cuya veracidad haya sido certificada por StreamPulse.

### Comunidad

Espacio de participación mediante encuestas y propuestas de los visitantes.

La encuesta utiliza mecanismos para limitar la participación repetida desde un mismo navegador durante el periodo establecido. No requiere crear una cuenta de usuario.

### Streamer de la semana

Espacio editorial dedicado a descubrir y dar visibilidad a creadores de Twitch.

La selección se realiza manualmente, siguiendo criterios propios del proyecto. Los creadores invitados pueden participar mediante un proceso de autorización que contempla el uso de los materiales y datos incluidos en su ficha.

La publicación no depende de votaciones, sorteos ni de un ranking automático de popularidad.

### Administración y autorizaciones

El proyecto incorpora herramientas privadas para gestionar el calendario editorial, las fichas, las autorizaciones y determinados procesos relacionados con las imágenes.

Las funciones administrativas están separadas de la experiencia pública.

---

## Criterios y filosofía del proyecto

StreamPulse combina decisiones técnicas y decisiones editoriales. Es importante distinguir unas de otras.

Por ejemplo, la selección manual de Streamer de la semana no es una limitación de Twitch ni una obligación técnica. Es una elección de diseño: el proyecto prefiere mantener un criterio editorial propio en lugar de convertir ese espacio en una competición por cifras o popularidad.

Otro desarrollador podría preferir automatizar la selección, incorporar votaciones o combinar métricas con revisión humana. Son planteamientos diferentes y perfectamente válidos.

La intención es que las decisiones de StreamPulse sean comprensibles y que su implementación pueda servir como punto de partida para explorar otras soluciones.

**El proyecto tiene una identidad propia, pero no pretende establecer un único modo correcto de construir una aplicación de este tipo.**

---

## Tecnologías

| Tecnología | Uso |
|---|---|
| React | Interfaz de usuario |
| Vite | Desarrollo y compilación |
| Tailwind CSS | Estilos |
| Recharts | Representación de datos |
| Node.js | Entorno de ejecución del servidor |
| Vercel | Despliegue y funciones API |
| Twitch Helix | Información de Twitch |
| RAWG | Información sobre videojuegos |
| Supabase | Persistencia de datos |
| Google Apps Script | Integraciones y procesos auxiliares |

---

## Arquitectura general

StreamPulse utiliza una arquitectura basada en una aplicación React y funciones de servidor.

De forma simplificada:

- **Frontend:** aplicación React compilada mediante Vite.
- **API:** funciones alojadas en Vercel para las operaciones que requieren lógica de servidor o acceso a credenciales.
- **Twitch:** consulta de información mediante Twitch Helix.
- **RAWG:** consulta de información sobre videojuegos.
- **Supabase:** almacenamiento y consulta de información utilizada por determinadas funcionalidades.
- **Google Apps Script:** integración con procesos de recepción de solicitudes, comunicaciones y gestión de autorizaciones.

Las credenciales privadas permanecen en el entorno del servidor. El frontend no debe recibir claves de servicio ni secretos de integración.

---

## Instalación y desarrollo local

### Requisitos

- Node.js 24.x recomendado.
- npm.
- Git.
- Credenciales y servicios externos necesarios para las funcionalidades que se quieran ejecutar.

### 1. Obtener el proyecto

```bash
git clone <URL_DEL_REPOSITORIO>
cd StreamPulse-Dashboard
```

### 2. Instalar dependencias

```bash
npm install
```

### 3. Preparar las variables de entorno

Copia `.env.example` y crea tu archivo local `.env`.

En PowerShell:

```powershell
Copy-Item .env.example .env
```

En sistemas Unix:

```bash
cp .env.example .env
```

Completa las variables necesarias con tus propias credenciales y direcciones de servicios.

No compartas el archivo `.env` ni lo añadas al repositorio.

### 4. Arrancar el servidor API

En una primera terminal:

```bash
npm run dev:api
```

El servidor local utiliza el archivo `.env` mediante la opción `--env-file` de Node.js.

### 5. Arrancar la aplicación

En una segunda terminal:

```bash
npm run dev
```

Abre la dirección local que indique Vite en la terminal.

### 6. Compilar el proyecto

```bash
npm run build
```

Para visualizar localmente la compilación:

```bash
npm run preview
```

### Scripts disponibles

| Comando | Descripción |
|---|---|
| `npm run dev` | Servidor de desarrollo de Vite |
| `npm run dev:api` | Servidor API local |
| `npm run build` | Compilación de producción |
| `npm run preview` | Vista previa de la compilación |

---

## Variables de entorno

El archivo `.env.example` contiene los nombres de las variables utilizadas por el proyecto, sin incluir credenciales reales.

| Variable | Finalidad |
|---|---|
| `VITE_TWITCH_CLIENT_ID` | Identificador público de la aplicación Twitch |
| `TWITCH_CLIENT_SECRET` | Secreto de la aplicación Twitch |
| `RAWG_API_KEY` | Acceso a la API de RAWG |
| `GOOGLE_ALERTS_RSS_1`, `GOOGLE_ALERTS_RSS_2`, `GOOGLE_ALERTS_RSS_3`, `GOOGLE_ALERTS_RSS_4`, `GOOGLE_ALERTS_RSS_5` | Fuentes RSS/Atom de Google Alerts |
| `SUPABASE_URL` | Dirección del proyecto Supabase |
| `SUPABASE_SERVICE_ROLE_KEY` | Clave privada de servicio de Supabase |
| `STREAMPULSE_ADMIN_ALLOWED_ORIGINS` | Orígenes autorizados para la administración |
| `STREAMPULSE_ADMIN_PASSWORD_HASH` | Hash de la contraseña administrativa |
| `STREAMPULSE_ADMIN_SESSION_SECRET` | Secreto para las sesiones administrativas |
| `STREAMPULSE_SCRIPT_URL` | Dirección del servicio de Google Apps Script |
| `STREAMPULSE_SECRET` | Secreto compartido para la integración con Apps Script |
| `STREAMER_CRON_SECRET` | Protección del proceso automático semanal |

Algunas funcionalidades necesitan varias de estas variables para funcionar correctamente.

**Importante:** las variables `VITE_*` se incorporan al código accesible desde el navegador durante la compilación. Solo deben contener valores que puedan ser públicos. Nunca deben utilizarse para almacenar contraseñas, claves privadas o secretos.

`SUPABASE_SERVICE_ROLE_KEY`, `TWITCH_CLIENT_SECRET`, `STREAMPULSE_SECRET` y los secretos administrativos deben permanecer exclusivamente en el entorno del servidor.

Las variables de pruebas locales no forman parte de la configuración ordinaria de producción.

---

## Despliegue

La aplicación está preparada para desplegarse en Vercel.

De forma general, el proceso requiere:

1. Importar el repositorio en Vercel.
2. Configurar las variables de entorno necesarias para el proyecto.
3. Comprobar que las integraciones externas están correctamente configuradas.
4. Ejecutar una compilación de producción.
5. Desplegar y comprobar las funcionalidades públicas y administrativas.

Las variables de entorno deben configurarse desde los ajustes del proyecto en Vercel, no incorporarse al repositorio.

La configuración concreta de cada servicio externo debe realizarse utilizando credenciales y recursos propios.

---

## Privacidad y seguridad

StreamPulse intenta mantener separadas las funcionalidades públicas y los procesos privados de administración.

Entre sus criterios de implementación se encuentran:

- No publicar credenciales ni secretos.
- Mantener las operaciones sensibles en el servidor.
- Proteger las funciones administrativas.
- Solicitar autorización antes de publicar las fichas de creadores invitados.
- Limitar la información personal expuesta en las funcionalidades públicas.
- No incorporar al repositorio archivos locales de configuración ni credenciales.

El archivo `.gitignore` excluye `.env`, archivos de configuración locales y directorios generados durante el desarrollo.

`.env.example` es la excepción intencionada: documenta la configuración necesaria sin contener valores privados.

---

## Limitaciones conocidas

### Datos de Twitch

Los rankings y estadísticas dependen de las muestras que devuelve la API de Twitch.

La suma de espectadores observados en una consulta no representa la audiencia total de Twitch ni permite establecer por sí sola una clasificación universal de canales o categorías.

### Fuentes de actualidad

El contenido de El mentidero gamer depende de la disponibilidad y calidad de las fuentes RSS/Atom configuradas.

La clasificación de las entradas es orientativa y no constituye una verificación editorial de cada afirmación.

### Servicios externos

El funcionamiento de determinadas secciones depende de la disponibilidad, configuración y condiciones de uso de Twitch, RAWG, Supabase y Google Apps Script.

---

## Evolución y posibles bifurcaciones

StreamPulse puede servir como base para explorar diferentes enfoques de descubrimiento de creadores y contenido.

Algunas posibles líneas de evolución serían:

- Sistemas automáticos de selección basados en métricas.
- Modelos híbridos que combinen descubrimiento automático y revisión editorial.
- Participación comunitaria en la propuesta de creadores.
- Nuevas formas de representar los datos y tendencias.
- Integraciones adicionales con otras fuentes de información.

Estas posibilidades no forman parte necesariamente de la versión actual ni constituyen compromisos de desarrollo.

La intención es documentar el funcionamiento y las decisiones del proyecto para que otros desarrolladores puedan comprenderlo, estudiarlo y, si lo desean, proponer caminos diferentes.

---

**StreamPulse es un proyecto independiente y no está afiliado, patrocinado ni respaldado por Twitch Interactive, Inc.**
