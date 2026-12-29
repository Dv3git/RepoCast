# 🎙️ RepoCast

**Escucha cualquier repositorio de GitHub como si fuera un podcast.**

RepoCast lee el código de un repositorio público y lo convierte en un **programa de radio de dos voces**, un **mapa interactivo de su arquitectura**, una **visita guiada por el código** y un **chat** que responde citando ficheros y líneas.

> Trabajo Fin de Máster · Máster de Desarrollo con IA (BIG school)
>
> **Autor:** Francisco Luis Campos Franco

| Recurso | Enlace |
|---|---|
| 🌐 Aplicación desplegada | **https://repocast.82-223-202-30.sslip.io** |
| 💻 Repositorio | [github.com/Dv3git/RepoCast](https://github.com/Dv3git/RepoCast) |
| 📊 Presentación | [docs/RepoCast-presentacion.pptx](docs/RepoCast-presentacion.pptx) |
| 🎬 Vídeo explicativo | **[youtu.be/OA4lhU44qxo](https://youtu.be/OA4lhU44qxo)** (10 min) · [guion](docs/guion-video.md) |
| 👤 Usuario de prueba | `demo@repocast.app` · contraseña `RepoCast-demo-2026` |
| 🛠️ Panel de administración | [/admin](https://repocast.82-223-202-30.sslip.io/admin): la cuenta demo entra como **auditor** (todo visible, en modo lectura) |

En la pantalla de entrar hay un botón **"Probar con la cuenta demo"** que la rellena sola. Con esa misma cuenta, el enlace **Panel** de la cabecera abre el panel de administración en modo lectura.

![Episodio de RepoCast: reproductor, transcripción sincronizada y mapa de arquitectura](docs/screenshots/05-episodio-mapa.png)

<table>
  <tr>
    <td><img src="docs/screenshots/07-visita-guiada.png" alt="Visita guiada por el código"></td>
    <td><img src="docs/screenshots/08-chat.png" alt="Chat con el repositorio"></td>
  </tr>
  <tr>
    <td align="center">Visita guiada</td>
    <td align="center">Chat con citas</td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/14-flujo.png" alt="Diagrama de secuencia del flujo principal"></td>
    <td><img src="docs/screenshots/16-guia.png" alt="Guía escrita imprimible"></td>
  </tr>
  <tr>
    <td align="center">Flujo principal y capítulos</td>
    <td align="center">Guía escrita (PDF y Markdown)</td>
  </tr>
</table>

---

## Índice

1. [Descripción general](#1-descripción-general)
2. [Funcionalidades principales](#2-funcionalidades-principales)
3. [Stack tecnológico](#3-stack-tecnológico)
4. [Arquitectura](#4-arquitectura)
5. [Instalación y ejecución](#5-instalación-y-ejecución)
6. [Estructura del proyecto](#6-estructura-del-proyecto)
7. [Despliegue](#7-despliegue)
8. [Costes, límites y seguridad](#8-costes-límites-y-seguridad)
9. [Panel de administración](#9-panel-de-administración)
10. [Tests y calidad](#10-tests-y-calidad)
11. [Uso de IA en el proyecto](#11-uso-de-ia-en-el-proyecto)

---

## 1. Descripción general

Llegar a un proyecto que no conoces cuesta: hay que encontrar el punto de entrada, entender cómo se reparten las responsabilidades y saber qué ficheros merece la pena leer primero. RepoCast lo hace por ti y te lo cuenta **como lo contaría un compañero que ya se ha leído el código**.

Pegas la URL de un repositorio público, eliges idioma (español o inglés), duración (1, 3 o 6 minutos) y estilo (divulgativo, técnico o con humor). En uno o dos minutos tienes:

- un **podcast** donde Lucía pregunta lo que preguntaría cualquiera y Mateo, el experto, lo explica;
- la **transcripción sincronizada** con el audio, que te lleva al fichero del que se está hablando;
- un **mapa de la arquitectura** con los módulos reales del proyecto y cómo se relacionan;
- una **visita guiada** de 5-7 paradas por el código, con las líneas importantes resaltadas;
- un **chat** con el repositorio que cita ficheros y líneas que puedes abrir con un clic;
- un **diagrama de secuencia** del recorrido principal del código y un **glosario** con los conceptos clave;
- **capítulos**, **enlaces a un momento concreto** del audio y **notas privadas** mientras escuchas;
- una **guía escrita** para imprimir, guardar en PDF o descargar en Markdown.

También puede hacer un **podcast de novedades**: eliges dos versiones (tags, ramas o commits) y te cuenta qué ha cambiado entre ellas, como un parte de noticias.

**Para quién es:**
- Programadores que se incorporan a un proyecto.
- Quien evalúa una librería antes de usarla.
- Mantenedores que quieren explicar su proyecto o sus releases con un enlace o una insignia en el README.
- Cualquiera que aprende escuchando: en el coche, en el gimnasio…

---

## 2. Funcionalidades principales

| Funcionalidad | Detalle |
|---|---|
| 🎙️ **Podcast de dos voces** | Guion escrito por Claude y voces de Gemini TTS, con un diálogo natural entre dos presentadores. Elige el idioma (ES/EN), la duración (1/3/6 min) y el estilo (divulgativo, técnico o humor). |
| 📝 **Transcripción sincronizada** | La frase que suena se resalta y la vista la sigue. Pulsa una frase para saltar a ese momento o un fichero para abrirlo. |
| 🗺️ **Mapa de arquitectura** | Diagrama interactivo (React Flow + dagre) con los módulos, su tipo y sus relaciones. Los módulos de los que se está hablando se iluminan mientras suena el audio. |
| 🧭 **Visita guiada** | Recorrido ordenado como lo haría un veterano: del punto de entrada al flujo principal, con el código resaltado por Shiki. |
| 💬 **Chat con el repositorio** | Claude responde con el contexto del repositorio en caché y cita `ruta:líneas`. Las citas se abren en un panel lateral. |
| 📑 **Capítulos y enlaces a un momento** | Claude divide el episodio en capítulos que aparecen sobre la forma de onda, en la transcripción y junto al tiempo. Cualquier momento se comparte con `?t=95` (o `1:35`), también en el reproductor incrustado. |
| 🔀 **Flujo principal** | Diagrama de secuencia propio en SVG del recorrido más importante del código (por ejemplo, "qué pasa al llamar a `create()`"). Cada paso abre su código, los participantes se iluminan cuando el audio habla de su módulo y se puede copiar como Mermaid. |
| 📒 **Notas y marcadores** | Notas privadas en un segundo del audio, o marcadores de un clic. Salen como puntos sobre la forma de onda y se guardan en la cuenta. |
| 📄 **Guía escrita** | El episodio convertido en documento: resumen, stack, módulos, flujo con Mermaid, visita guiada con el código, glosario, capítulos, tus notas y la transcripción. Se imprime o guarda como PDF y se descarga en Markdown. |
| 📰 **Podcast de novedades** | Compara dos versiones con la API de GitHub. Agrupa los cambios por significado (novedad, arreglo, rompe compatibilidad…) y enseña los diffs. |
| 🔗 **Compartir y embeber** | Página pública por episodio, reproductor para incrustar con `<iframe>`, insignia SVG para el README, descarga en MP3 y enlaces para redes. |
| 🔐 **Cuentas** | Registro con email y contraseña, sin confirmación para entrar al momento. Cupo diario por usuario. |
| 🛠️ **Panel de administración** | Indicadores y gráficas, gestión de episodios y usuarios, costes estimados por paso y por modelo, configuración en caliente (registro, pausa, aviso, límites, modelo de IA, presupuesto, tarifas), auditoría de cada cambio, estado de los servicios y exportación a CSV. Roles de administrador y auditor. Ver la [sección 9](#9-panel-de-administración). |
| ♻️ **Caché inteligente** | Si alguien pide un repositorio, commit y ajustes ya generados, recibe el episodio existente sin gastar. El análisis se reutiliza entre estilos y duraciones del mismo commit. |

---

## 3. Stack tecnológico

| Capa | Tecnología | Por qué |
|---|---|---|
| Framework | **Next.js 16.4** (App Router, Cache Components, Partial Prerendering) + **React 19** | Frontend y backend en un solo proyecto. Las páginas sirven al instante un esqueleto estático y los datos llegan en streaming. |
| Lenguaje | **TypeScript** (estricto) | Tipos compartidos entre servidor y cliente. |
| Estilos | **Tailwind CSS 4** | Diseño propio, oscuro, accesible y adaptado al móvil. |
| IA: análisis y guion | **Claude Haiku 5.5** (`@anthropic-ai/sdk`), configurable | Rápido y muy barato (~0,01 $ por repositorio) con calidad de sobra para esta tarea. Con `CLAUDE_MODEL` se cambia a Sonnet u Opus sin tocar código. Usa salidas estructuradas validadas con Zod, caché de prompts en el chat y control de la longitud del guion. |
| IA: voces | **Gemini 3.8 Flash TTS** (API Interactions) | Diálogo a dos voces nativo y dirección de estilo por intervención. Si se agota el cupo, pasa solo a Flash Lite. |
| Base de datos y usuarios | **Supabase** (Postgres + Auth + Storage) | Usuarios con email y contraseña, tablas con RLS y almacenamiento de MP3 y snapshots. |
| Datos de repositorios | **API de GitHub** (REST) | Árbol, ficheros, ramas y tags, y comparación entre versiones. |
| Visualización | **React Flow** + **dagre** · **Shiki** | Mapa interactivo con disposición automática · resaltado de código igual que en VS Code. |
| Audio | Codificador **lamejs** (MP3) | El WAV de Gemini se pasa a MP3 de 64 kbps: unas 6 veces menos peso. |
| Tests | **Vitest** + **Playwright** | Tests unitarios de la lógica pura y prueba E2E en un navegador real que además genera las capturas. |
| Despliegue | **Docker** + **Caddy** en un servidor propio | Un contenedor con `next start` en el puerto 5001; Caddy pone el HTTPS (Let's Encrypt). Se reconstruye con un solo comando. |

---

## 4. Arquitectura

```mermaid
flowchart LR
    U[Navegador] -->|1. POST /api/episodes| API[Next.js Route Handlers]
    API -->|crea episodio, comprueba caché y cupo| DB[(Supabase Postgres)]
    U -->|2. POST /advance en bucle| P[Pipeline por pasos]
    P -->|árbol y ficheros| GH[API de GitHub]
    P -->|snapshot JSON| ST[(Supabase Storage)]
    P -->|análisis y guion estructurados| C[Claude Haiku 5.5]
    P -->|voces por bloques| G[Gemini TTS]
    P -->|MP3 + tiempos + forma de onda| ST
    U -->|3. escucha, mapa, visita| ST
    U -->|chat en streaming| CH[/api/episodes/:id/chat/] --> C
```

### El pipeline

Generar un episodio lleva alrededor de un minuto y medio (en la última prueba E2E con chalk, 82 s, con capítulos, flujo y glosario incluidos). En lugar de un proceso en segundo plano, **cada llamada a `POST /api/episodes/:id/advance` ejecuta un solo paso y termina**. El navegador va pidiendo el siguiente mientras muestra el progreso.

| Paso | Qué hace | Tiempo típico |
|---|---|---|
| `ingesting` | Pide el árbol a GitHub. Puntúa cada fichero (README, manifiestos, puntos de entrada, `src/`; penaliza tests, ejemplos y ficheros enormes) y descarga los mejores hasta un presupuesto de unos 170.000 caracteres. Guarda el snapshot en Storage. | 3-5 s |
| `analyzing` | Claude devuelve un JSON validado con Zod: título, resumen, stack, módulos, relaciones, visita guiada y curiosidades. Después se limpian rutas inventadas, relaciones rotas y líneas fuera de rango. | 15-25 s |
| `scripting` | Claude escribe el diálogo con la duración, el estilo y el idioma pedidos, y marca qué ficheros menciona cada intervención. Si el guion se desvía más de un 20 % de las palabras objetivo, se pide otra versión y se queda la más ajustada. **En paralelo** prepara el diagrama de flujo y el glosario del análisis y, al terminar el guion, lo divide en capítulos. Estos extras son opcionales: si fallan, el episodio sigue y se generan la primera vez que alguien los pide. | 15-35 s |
| `voicing` | El guion se divide en bloques de unas 130 palabras, que Gemini locuta (3 en paralelo). Los WAV se unen, se calculan los tiempos de cada intervención y la forma de onda, y se codifica a MP3. | 15-30 s |

Ventajas de este diseño:
- **Cada paso cabe holgado** en el límite de tiempo de una función serverless.
- **Si falla un paso, solo se reintenta ese**, hasta 3 veces. Si el error es definitivo, el autor puede pulsar "Reintentar" y continúa desde el último paso completado.
- **Un bloqueo optimista** (`locked_until`) impide que dos pestañas ejecuten el mismo paso a la vez.

### Modelo de datos

- `analyses`: el análisis de Claude por repositorio, commit e idioma, y sus extras (diagrama de flujo y glosario). Se reutiliza entre episodios.
- `episodes`: cada podcast con sus ajustes, estado, guion con tiempos, capítulos, ruta del MP3 y forma de onda.
- `notes`: notas y marcadores de cada usuario en un segundo de un episodio. Son privadas.
- `usage_events`: registro para los cupos diarios. Cada pregunta al chat guarda además a qué episodio iba y los tokens que gastó.
- `profiles`: rol de cada usuario (`user`, `auditor`, `admin`), bloqueo con motivo, cupos propios y nota interna.
- `app_settings`: la configuración editable desde el panel, como un documento JSON validado con Zod.
- `audit_log`: registro de auditoría de todo lo que se cambia desde el panel (quién, qué, cuándo y el antes y el después).
- `admin_daily_activity(días)`: función SQL que agrupa por día (hora de Madrid) los episodios, fallos, preguntas al chat y altas para las gráficas.
- Buckets de Storage: `podcasts` (público, MP3) y `snapshots` (privado, código descargado).

Esquema completo en [supabase/migrations/001_schema.sql](supabase/migrations/001_schema.sql). Los permisos están en [002_grants.sql](supabase/migrations/002_grants.sql): los proyectos nuevos de Supabase ya no conceden acceso automático a las tablas creadas por SQL, así que se da solo al rol del servidor (`service_role`). [003_extras_notes.sql](supabase/migrations/003_extras_notes.sql) añade capítulos, extras y notas, y [004_admin.sql](supabase/migrations/004_admin.sql), todo lo del panel de administración.

---

## 5. Instalación y ejecución

### Requisitos
- Node.js 20 o superior y npm.
- Cuentas (todas con capa gratuita o de prepago):
  - [Claude Platform](https://platform.claude.com): clave de API con algo de crédito.
  - [Google AI Studio](https://aistudio.google.com/apikey): clave de Gemini.
  - [GitHub](https://github.com/settings/personal-access-tokens): token fine-grained de solo lectura de repositorios públicos.
  - [Supabase](https://supabase.com): un proyecto. En *Authentication → Sign In / Providers → Email*, desactiva *Confirm email*.

### Pasos

```bash
git clone https://github.com/Dv3git/RepoCast.git repocast
cd repocast
npm install

# 1. Variables de entorno
cp .env.example .env.local      # y rellénalo (ver tabla)
npm run check-keys              # comprueba que cada clave funciona, sin mostrarlas

# 2. Base de datos: tablas, funciones y buckets
npm run db:migrate
npm run db:seed                 # crea la cuenta demo

# 3. (Opcional) Primer administrador del panel
npm run admin -- crear tu@email.com

# 4. Arrancar
npm run dev                     # http://localhost:3000
```

| Variable | Para qué |
|---|---|
| `ANTHROPIC_API_KEY` | Claude: análisis, guion y chat |
| `CLAUDE_MODEL` | Opcional. Modelo inicial (`claude-haiku-5-5`). Después se cambia desde el panel |
| `GEMINI_API_KEY` | Voces del podcast |
| `GITHUB_TOKEN` | Leer repositorios (5.000 peticiones/hora en vez de 60) |
| `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Sesión del usuario |
| `SUPABASE_SECRET_KEY` | Acceso del servidor a la base de datos y Storage |
| `SUPABASE_DB_URL` | Solo para `npm run db:migrate` (cadena *Session pooler*) |
| `NEXT_PUBLIC_SITE_URL` | URL pública. Se usa en los metadatos y Open Graph |
| `LIMIT_EPISODES_PER_DAY`, `LIMIT_CHAT_PER_DAY`, `LIMIT_EPISODES_GLOBAL_PER_DAY` | Opcionales. Cupos iniciales (3, 30 y 60). Después se cambian desde el panel |

### Scripts

| Comando | Qué hace |
|---|---|
| `npm run dev` / `build` / `start` | Desarrollo, compilación y servidor de producción |
| `npm test` | Tests con Vitest |
| `npm run typecheck` / `lint` | TypeScript y ESLint |
| `npm run check-keys` | Verifica las claves de `.env.local` |
| `npm run db:migrate` / `db:seed` | Crea el esquema y la cuenta demo (con rol auditor) |
| `npm run admin -- crear <email>` | Crea el primer administrador (o da ese rol a una cuenta) e imprime su contraseña. También `rol <email> <user\|auditor\|admin>` y `lista` |
| `npm run e2e` | Prueba E2E en Chrome (con la app arrancada) y capturas en `docs/screenshots/` |
| `npm run e2e:admin` | Prueba E2E del panel de administración (necesita `ADMIN_EMAIL` y `ADMIN_PASSWORD`) |
| `npm run gallery` | Genera los episodios de ejemplo de la galería con la cuenta demo |
| `npm run backfill` | Añade capítulos, diagrama de flujo y glosario a episodios generados antes de que existieran |

---

## 6. Estructura del proyecto

```
├── src/
│   ├── app/
│   │   ├── (site)/                  # Páginas con cabecera y pie
│   │   │   ├── page.tsx             # Portada + galería
│   │   │   ├── nuevo/               # Formulario para crear un podcast
│   │   │   ├── e/[slug]/            # Página del episodio
│   │   │   ├── explorar/            # Todos los episodios
│   │   │   ├── mis-podcasts/        # Episodios del usuario y cupos
│   │   │   └── (auth)/              # Entrar, registro y server actions
│   │   ├── (print)/e/[slug]/guia/   # Guía escrita imprimible (sin cabecera)
│   │   ├── admin/                   # Panel: resumen, episodios, usuarios, costes, configuración,
│   │   │                            # auditoría y sistema (cada página comprueba el rol)
│   │   ├── embed/[slug]/            # Reproductor para <iframe>
│   │   ├── api/
│   │   │   ├── episodes/            # Crear, estado, avanzar, reintentar, chat, ficheros, reproducciones,
│   │   │   │                        # extras (flujo y glosario), notas y guía en Markdown
│   │   │   ├── admin/export/        # Exportaciones CSV del panel
│   │   │   ├── github/refs/         # Ramas y tags para el podcast de novedades
│   │   │   └── badge/[slug]/        # Insignia SVG
│   │   └── auth/salir/              # Cerrar sesión
│   ├── components/
│   │   ├── admin/                   # Piezas del panel: tablas, gráficas SVG, formularios y acciones
│   │   └── episode/                 # Reproductor, transcripción, mapa, visita, chat, compartir…
│   ├── lib/
│   │   ├── pipeline.ts              # Máquina de estados del episodio (un paso por llamada)
│   │   ├── claude.ts                # Prompts, esquemas Zod, análisis, guion, capítulos, extras y chat
│   │   ├── extras.ts / flow.ts      # Diagrama de flujo y glosario: generación, limpieza y Mermaid
│   │   ├── chapters.ts              # Capítulos y enlaces ?t= a un momento del audio
│   │   ├── guide.ts / guide-data.ts # Guía escrita en Markdown y los datos que necesita
│   │   ├── notes.ts                 # Notas y marcadores del usuario
│   │   ├── tts.ts / audio.ts        # Gemini TTS, WAV, MP3, tiempos y forma de onda
│   │   ├── github.ts / snapshot.ts  # Lectura del repositorio y snapshot para Claude
│   │   ├── select-files.ts          # Qué ficheros leer (puntuación + presupuesto)
│   │   ├── episodes.ts / quota.ts   # Datos, caché de episodios, cupos, bloqueos y pausas
│   │   ├── admin/                   # Consultas, acciones (server actions) y comprobaciones del panel
│   │   ├── settings*.ts             # Configuración: esquema Zod con valores por defecto y caché
│   │   ├── profiles.ts / audit.ts   # Roles y control de acceso · registro de auditoría
│   │   ├── costs.ts / spend.ts      # Coste por tokens y segundos de audio · gasto del mes
│   │   ├── privacy.ts / csv.ts      # Emails enmascarados para el auditor · CSV para Excel
│   │   ├── provider-status.ts       # Último error real de Claude, Gemini y GitHub
│   │   └── supabase/server.ts       # Clientes de Supabase (sesión y servidor)
│   └── proxy.ts                     # Refresca la sesión en cada navegación
├── supabase/migrations/             # Esquema SQL
├── scripts/                         # Migración, cuenta demo, comprobación de claves, pruebas de humo
├── tests/                           # Tests de Vitest
└── docs/                            # Presentación, guion del vídeo y capturas
```

---

## 7. Despliegue

La app corre en un **servidor propio (Ubuntu) con Docker**. El contenedor escucha en el puerto 5001 y delante tiene **Caddy**, que consigue y renueva solo el certificado HTTPS de Let's Encrypt para un nombre de [sslip.io](https://sslip.io) (un DNS que traduce `repocast.82-223-202-30.sslip.io` a la IP del servidor), así que no hace falta comprar dominio:

- [`Dockerfile`](Dockerfile): build en varias etapas sobre `node:22-slim`. El `.env` se monta como *secreto* durante el build (las variables `NEXT_PUBLIC_*` se incrustan en el JavaScript del navegador), así que las claves nunca quedan dentro de la imagen.
- [`docker-compose.yml`](docker-compose.yml): un único servicio con reinicio automático que publica el puerto `5001 → 3000` y lee las claves de `.env`.
- [`scripts/deploy.sh`](scripts/deploy.sh): sube el código por SSH y reconstruye el contenedor.
- Quien entre por la dirección sin HTTPS (`http://IP:5001`) se redirige a la oficial, conservando la ruta (lo hace [`src/proxy.ts`](src/proxy.ts)).

```bash
bash scripts/deploy.sh --env   # primera vez: crea el .env del servidor a partir de .env.local
bash scripts/deploy.sh         # cada cambio: sube el código y reconstruye
```

El `.env` del servidor lleva las variables de la tabla anterior salvo `SUPABASE_DB_URL`, que solo usan las migraciones, y `NEXT_PUBLIC_SITE_URL` apunta a la URL pública. Las tablas, la cuenta demo y el primer administrador se crean una sola vez desde local con `npm run db:migrate`, `npm run db:seed` y `npm run admin -- crear <email>`. Para cambiar solo una clave (por ejemplo, la de Claude) basta con editar `.env.local` y ejecutar `bash scripts/deploy.sh --env`.

Como el pipeline va por pasos cortos (cada uno es una petición), también funcionaría en plataformas *serverless* como Vercel: las rutas largas declaran `maxDuration`.

**URL de producción:** https://repocast.82-223-202-30.sslip.io

---

## 8. Costes, límites y seguridad

### Coste por episodio (aproximado)

| Paso | Consumo típico | Coste |
|---|---|---|
| Análisis (Claude Haiku 5.5) | ~85.000 tokens de entrada y ~3.000 de salida | ~0,01 $ |
| Guion y capítulos (Claude Haiku 5.5) | ~6.000 de entrada y ~2.500 de salida | < 0,01 $ |
| Flujo y glosario (Claude Haiku 5.5) | ~90.000 de entrada y ~2.000 de salida, una vez por análisis | ~0,01 $ |
| Voces (Gemini 3.8 Flash TTS) | ~25 tokens de audio por segundo (3 min ≈ 4.500) | ~0,04 $ |

- Pedir **otro estilo o duración del mismo commit** reutiliza el análisis y cuesta unos 0,04 $.
- **Repetir un episodio ya existente** cuesta 0.
- **En el chat**, el contexto del repositorio va en la caché de prompts de Claude: la primera pregunta paga el contexto y las siguientes lo leen de caché a una décima parte del precio.
- Desde el panel se puede subir la calidad del análisis: con Sonnet 5.6 un repositorio nuevo cuesta unos 0,48 $ y con Opus 5.6, unos 0,92 $ (voces incluidas).
- El panel calcula el coste real estimado de cada paso con los tokens que devuelve Claude y los segundos de audio, y lo compara con un **presupuesto mensual**.

### Límites para proteger el saldo
- **3 podcasts nuevos al día por usuario**, **30 preguntas al chat** y **60 podcasts nuevos al día en total**. Se cambian en caliente desde el panel, y cada usuario puede tener un cupo propio.
- **Presupuesto mensual** (20 $ por defecto): avisa al 80 % y, si se quiere, pausa los podcasts nuevos al llegar al 100 %.
- Si Claude falla antes de responder en el chat, la pregunta no cuenta para el cupo.
- Gemini usa dos modelos de voz con cupos independientes y cambia de uno a otro si uno se agota.
- Los proveedores tienen topes de gasto: prepago en Claude y límite de inversión en Google Cloud.

### Seguridad
- **Las claves solo existen en el servidor**. El navegador nunca ve la de Claude, la de Gemini, la de GitHub ni la secreta de Supabase.
- **RLS activado en todas las tablas sin políticas públicas**: solo el servidor, con la clave secreta, puede leer o escribir. Las rutas comprueban la sesión (`getClaims`) en cada operación que gasta dinero.
- **Inyección de prompts**: el código del repositorio se trata como datos no fiables. El prompt de sistema prohíbe seguir instrucciones que aparezcan en él.
- **Validación de entradas** con Zod en todas las rutas.
- Las redirecciones tras el login solo aceptan rutas internas.
- El HTML de Shiki se genera en el servidor a partir de texto escapado. El markdown del chat se convierte en componentes de React, nunca en HTML.
- **Cabeceras de seguridad**: `X-Frame-Options`/`frame-ancestors` (salvo en `/embed`), `nosniff`, `Referrer-Policy`, `Permissions-Policy` y HSTS.
- Solo se analizan **repositorios públicos**.
- **Panel de administración**: cada página y cada acción del servidor comprueban el rol (no basta con esconder botones). Los auditores ven los emails enmascarados, también en los CSV. Las acciones peligrosas piden escribir el nombre de lo que se borra, no se puede quitar el último administrador ni cambiarse el rol a uno mismo, y todo queda en la auditoría. Los CSV neutralizan fórmulas (inyección de CSV). El panel no se indexa (`noindex`).

---

## 9. Panel de administración

En [/admin](https://repocast.82-223-202-30.sslip.io/admin). Para entrar hace falta una cuenta con rol de **administrador** o de **auditor**. La cuenta demo es auditora, así que el tribunal puede recorrer todo el panel sin riesgo de cambiar nada.

| Rol | Qué puede hacer |
|---|---|
| **Usuario** | Usar la aplicación dentro de su cupo. No ve el panel. |
| **Auditor** | Ver todo el panel en modo lectura. Los emails de los usuarios aparecen enmascarados (`an•@g••••.com`), también en las exportaciones. |
| **Administrador** | Todo: gestionar episodios y usuarios, cambiar la configuración y exportar. |

<table>
  <tr>
    <td><img src="docs/screenshots/20-admin-resumen.png" alt="Resumen del panel"></td>
    <td><img src="docs/screenshots/25-admin-costes.png" alt="Uso y costes"></td>
  </tr>
  <tr>
    <td align="center">Resumen</td>
    <td align="center">Uso y costes</td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/26-admin-configuracion.png" alt="Configuración"></td>
    <td><img src="docs/screenshots/28-admin-sistema.png" alt="Estado del sistema"></td>
  </tr>
  <tr>
    <td align="center">Configuración</td>
    <td align="center">Sistema</td>
  </tr>
</table>

| Sección | Qué incluye |
|---|---|
| 📊 **Resumen** | Usuarios, episodios, reproducciones y cupo global del día. Gráfica de actividad de 30 días, gasto del mes frente al presupuesto, reparto por idioma, estilo, duración y tipo, los más escuchados, lo que se está generando, los fallos y los últimos cambios. Avisos destacados si algo está en pausa, se acerca el presupuesto o un proveedor falla. |
| 🎙️ **Episodios** | Búsqueda, filtros (estado, tipo, visibilidad) y orden por fecha, escuchas o coste. Destacar en la galería, ocultar (deja de verse en la galería y su enlace da 404 salvo a su autor y al equipo) y reintentar los fallidos. La ficha de cada uno muestra el error, el coste por pasos, los modelos usados, el chat, las notas y su historial. Borrado con confirmación escrita (quita también el MP3). |
| 👥 **Usuarios** | Alta, último acceso, podcasts y uso de hoy. En la ficha: cambiar el rol, bloquear con un motivo (también se bloquea el inicio de sesión en Supabase Auth), cupo propio, liberar el cupo de hoy, nota interna y borrar la cuenta (sus episodios públicos se conservan). |
| 💶 **Uso y costes** | Gasto de 7, 30 o 90 días por día y por paso (análisis, guion, capítulos, flujo y glosario, voces y chat), tokens por modelo, minutos de audio y los episodios más caros. |
| ⚙️ **Configuración** | Abrir o cerrar el registro, pausar la creación de podcasts con un mensaje, activar el chat, un aviso para toda la web, los límites diarios, el **modelo de Claude** (Haiku 5.5, Sonnet 5.6 u Opus 5.6, con el coste estimado de cada uno), qué idiomas, duraciones y estilos se ofrecen, el presupuesto mensual y las tarifas. Avisa de los cambios sin guardar y se puede volver a los valores de fábrica. |
| 📜 **Auditoría** | Cada cambio hecho desde el panel con quién, cuándo y el antes y el después de cada ajuste. |
| 🩺 **Sistema** | Comprobación en vivo de la base de datos, las migraciones, el almacenamiento, la autenticación, Claude, Gemini y GitHub (cupo de peticiones), sin gastar tokens. Como eso no detecta, por ejemplo, que la cuenta de Anthropic se haya quedado sin saldo, también enseña el **último error real** de cada proveedor. Datos del servidor y qué variables de entorno están definidas (nunca sus valores). |

Todas las listas se exportan a **CSV** preparado para Excel en español (`;`, coma decimal y UTF-8).

**Cómo está hecho:**
- **Control de acceso en el servidor.** Cada página pasa por `StaffGate`, que comprueba la sesión y el rol antes de consultar nada, y cada *server action* vuelve a comprobarlo con `requireAdmin()`. Esconder un botón no basta, y la prueba E2E verifica que el auditor no tiene ningún botón activo.
- **Configuración en caliente.** Se guarda como un documento JSON que valida un esquema de Zod con valores por defecto. Un documento antiguo o incompleto nunca rompe la app: lo que falte se rellena. Se lee con una caché en memoria de 15 s que se invalida al guardar, así que los cambios se aplican al momento. Las opciones desactivadas tampoco se aceptan si alguien llama a la API directamente.
- **Costes medidos, no supuestos.** Cada paso guarda los tokens que devuelve Claude (con el modelo) y los segundos de audio. El panel los multiplica por las tarifas configurables, incluido el recargo de Haiku 5.5 por encima de 100.000 tokens de prompt.
- **Primer administrador** desde la terminal: `npm run admin -- crear tu@email.com` crea la cuenta con una contraseña aleatoria. A partir de ahí, los roles se gestionan desde el propio panel.

---

## 10. Tests y calidad

```bash
npm test          # 107 tests de Vitest
npm run typecheck # TypeScript estricto
npm run lint      # ESLint (reglas de Next.js y React Hooks)
npm run e2e       # Prueba E2E en Chrome contra http://localhost:3000
```

Qué cubren los tests:
- **Selección de ficheros:** qué se ignora, la puntuación y que se respete el presupuesto.
- **Audio:** lectura de WAV, unión con silencios, división en bloques, reparto de tiempos, forma de onda y que el MP3 sea válido.
- **URLs de GitHub:** todas las variantes que puede pegar un usuario y las entradas maliciosas.
- **Markdown del chat:** citas, bloques de código y que el HTML no se interprete.
- **Cupos:** medianoche de Madrid en horario de invierno y de verano.
- **Capítulos y enlaces:** limpieza de lo que devuelve Claude, capítulo activo y todas las formas de `?t=` (`95`, `1:35`, `1m35s`).
- **Diagrama de flujo:** participantes repetidos o sin uso, pasos rotos, rutas inventadas, ids válidos y Mermaid sin caracteres que lo rompan.
- **Guía escrita:** secciones, enlaces a GitHub en el commit exacto, tablas escapadas, notas ordenadas y versión en inglés.
- **Configuración del panel:** valores por defecto, documentos parciales o inválidos, opciones vacías, modelos no permitidos y el cálculo de diferencias para la auditoría.
- **Costes:** tarifas por modelo, caché, contexto largo de Haiku, episodios sin modelo guardado, voces, presupuesto y formato español de los importes (`1.234,50 $`).
- **Privacidad y CSV:** emails enmascarados (también dentro de textos), separador y decimales para Excel y fórmulas neutralizadas.
- **Fechas:** inicio del mes en Madrid aunque haya cambio de hora, días de Madrid frente a UTC y tiempos relativos.
- **Errores de proveedores:** mensaje legible, cuáles bloquean (saldo, clave) y a qué proveedor culpar.

La **prueba E2E** ([scripts/e2e.mts](scripts/e2e.mts)) usa Playwright con el Chrome instalado y recorre la app como un usuario:
1. Registro de una cuenta nueva y cierre de sesión.
2. Login con la cuenta demo.
3. Creación de un podcast y espera a que se genere.
4. Reproducción, visita guiada, pregunta al chat y pestaña de compartir.
5. Capítulos, diagrama de flujo, una nota guardada, descarga de la guía en Markdown (con la nota) y guía imprimible. Después comprueba que, al salir del episodio con un enlace, el audio se para.
6. Página pública sin sesión, reproductor embebido e insignia.
7. Mis podcasts, explorar y vista móvil.

Por el camino guarda las capturas de [docs/screenshots/](docs/screenshots/).

La **prueba E2E del panel** ([scripts/e2e-admin.mts](scripts/e2e-admin.mts)) hace 31 comprobaciones:
1. Sin sesión, `/admin` lleva a entrar y la exportación responde 403. Un usuario normal ve «Acceso restringido».
2. Como administrador recorre las siete secciones, destaca y quita un episodio, pone un cupo propio y bloquea a un usuario, activa un aviso, comprueba que sale en la portada y lo quita.
3. Comprueba que todo queda en la auditoría, que todos los servicios responden y que los cuatro CSV se descargan.
4. Como auditor (cuenta demo) verifica el modo lectura: ningún botón activo, emails enmascarados en pantalla y en el CSV, y la configuración bloqueada.
5. Revisa las siete secciones en un móvil, sin scroll horizontal.
6. Borra el usuario de prueba desde el panel, con su diálogo de confirmación.

Además hay dos **pruebas de humo** contra las APIs reales: `scripts/smoke-pipeline.mts` (GitHub → Claude → Gemini) y `scripts/smoke-tts.mts` (solo voces).

---

## 11. Uso de IA en el proyecto

**Dentro del producto:**
- **Claude Haiku 5.5** analiza la arquitectura, escribe el guion, lo divide en capítulos, dibuja el flujo principal, redacta el glosario y responde en el chat. Usa salidas estructuradas (JSON Schema a partir de Zod), *effort* adaptado a cada tarea (medio para análisis y guion, bajo para el chat) y caché de prompts. Con Sonnet u Opus añade además fallback automático en el servidor.
- **Gemini 3.8 Flash TTS** pone las dos voces, con dirección de estilo por intervención (tono, acento de España…).
- La IA nunca trabaja a ciegas: la app **elige qué leer**, **valida y limpia** lo que devuelve el modelo (rutas que existen, líneas en rango, relaciones entre módulos reales, diagramas con participantes y pasos coherentes) y **mide** el consumo de cada paso.

**En el desarrollo:**
- El proyecto se ha desarrollado con **Claude Code** como asistente. Se usó para generar ideas, diseñar la arquitectura, escribir y revisar código, leer la documentación de Next.js 16, preparar los tests y documentar.
- Las decisiones de producto y alcance fueron del autor: qué funcionalidades incluir, el tono del podcast, los límites de gasto y los proveedores. Todo se ha verificado con tests, compilación de producción y pruebas reales contra las APIs.
