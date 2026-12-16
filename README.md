# Centro Agatha

> Propuesta desarrollada para **Centro Agatha** en 2024 junto a **Innovo Soluciones**, reconstruida con mi stack actual.
> **Proyecto de portafolio — no es el sitio oficial del centro.**

Aplicación full stack para un centro de psicología: sitio institucional bilingüe, directorio de terapeutas, sistema de *match* terapeuta–paciente, agenda en línea, blog y panel de administración. Corre completa sobre **Cloudflare**: un Worker sirve la web y la API, y los datos viven en **D1**.

🚧 **Estado:** en desarrollo (fase 8 de 9).

- **Listo:** sitio público completo en ES/EN — Inicio, Terapeutas y perfiles, *Encuentra TU terapeuta*, agenda en línea, blog, contacto y aviso de privacidad; **panel de administración** con sesión segura; retención automática de datos personales; base de datos D1 con integridad garantizada; 184 tests y CI.
- **Siguiente:** calidad final (tests E2E, Lighthouse, optimización del bundle) y capturas.

## Contexto: de 2024 a 2026

En 2024 el centro gestionaba todo con Instagram, Linktree y Google Calendar. La propuesta original fue un sitio en WordPress + Elementor que nunca llegó a lanzarse. Esta versión conserva su identidad visual: paleta, logo, textos institucionales y la frase de Viktor Frankl. La diferencia es que la reconstruye como una aplicación real, con datos, reglas de negocio y pruebas automatizadas.

## Stack

| Capa | Tecnologías |
|---|---|
| Frontend | React 19, TypeScript, Vite, Tailwind CSS 4, React Router, TanStack Query, Framer Motion, Lucide, i18next (ES/EN) |
| API | Hono sobre Cloudflare Workers, TypeScript, Zod |
| Base de datos | Cloudflare D1 (SQLite) + Drizzle ORM, con migraciones SQL versionadas |
| Contratos | Esquemas Zod compartidos entre web y API (monorepo pnpm) |
| Calidad | Vitest, React Testing Library, D1 local con Wrangler/Miniflare, ESLint, Prettier, GitHub Actions |
| Infraestructura | Cloudflare Workers (assets + API) · D1 · Workers Rate Limiting · Cloudflare Builds |

## Arquitectura

```
                ┌──────────────── Cloudflare Worker: centro-agatha ────────────────┐
 Navegador ───▶ │  /*      → assets estáticos (React SPA, generado por Vite)       │
                │  /api/*  → Hono (apps/api) ──▶ Drizzle ──▶ D1 (SQLite)           │
                │  /admin  → panel (misma SPA; la API exige sesión en /api/admin) │
                │                          └──▶ Rate Limiting (formularios/login)  │
 Cron diario ─▶ │  scheduled() → retención: anonimiza datos personales antiguos    │
                └──────────────────────────────────────────────────────────────────┘
```

- La web y la API comparten dominio: no hace falta CORS y la cookie del panel es de primera parte.
- En local, el plugin de Cloudflare para Vite ejecuta el mismo Worker con un D1 local. `pnpm dev` levanta todo, sin Docker.

```
apps/web         React + Vite, y el Worker (worker/index.ts, wrangler.jsonc)
apps/api         API Hono: rutas, servicios, esquema Drizzle, migraciones D1, seed
packages/shared  Contratos Zod, tipos y lógica compartida (horarios, zona horaria)
```

## Cómo correrlo en local

Requisitos: Node.js 22 y pnpm 10 (`npm install -g pnpm@10`).

```bash
pnpm install
pnpm db:migrate   # crea las tablas en el D1 local (apps/web/.wrangler)
pnpm db:seed      # carga los datos de demostración
pnpm admin:create # crea tu cuenta del panel (pide correo, nombre y contraseña)
pnpm dev          # http://localhost:5173 (web + API + D1) · panel en /admin
```

| Comando | Qué hace |
|---|---|
| `pnpm dev` | Web, API y D1 local en http://localhost:5173 |
| `pnpm check` | Lint, formato, tipos y todos los tests (lo mismo que corre el CI) |
| `pnpm test` | Tests de todos los paquetes (la API se prueba contra un D1 real en memoria) |
| `pnpm build` | Build de producción (assets + Worker) |
| `pnpm db:generate` | Genera una migración nueva tras cambiar `apps/api/src/db/schema.ts` |
| `pnpm db:migrate` / `db:migrate:remote` | Aplica migraciones al D1 local / de Cloudflare |
| `pnpm db:seed` / `db:seed:remote` | Carga los datos demo en el D1 local / de Cloudflare |
| `pnpm admin:create` / `admin:create:remote` | Crea una cuenta del panel o cambia su contraseña (cierra sus sesiones) en el D1 local / de Cloudflare |
| `pnpm run deploy` | Build y deploy del Worker con Wrangler (ojo: `run`, porque `pnpm deploy` es otro comando de pnpm) |

## Base de datos (D1)

Tablas: `therapists`, `topics`, `therapist_topics`, `availability_rules`, `availability_exceptions`, `appointments`, `blog_categories`, `blog_posts`, `testimonials`, `contact_messages`, `admins` y `admin_sessions`.

**Cero dobles reservas, garantizado por la propia base de datos:**

- Un índice único parcial impide dos citas activas (`pending` o `confirmed`) del mismo terapeuta con el mismo inicio.
- Unos **triggers** rechazan cualquier **solapamiento** (`APPOINTMENT_OVERLAP`), aunque las citas empiecen a horas distintas, tanto al crear como al mover una cita. Las citas canceladas liberan el bloque.
- SQLite no tiene las restricciones de exclusión de PostgreSQL, así que se implementó con triggers y se probó caso por caso.

**Otras reglas en la base de datos:**

- Restricciones `CHECK` para enums, horarios `HH:MM` con inicio antes del término, pesos de temas entre 1 y 3, y artículos publicados con fecha.
- Triggers que validan los arreglos JSON (grupos etarios y modalidades).
- Claves foráneas activas.

El seed es idempotente y genera **SQL**. Así el mismo seed sirve para los tests, el D1 local y el D1 en Cloudflare. No modifica admins ni mensajes de contacto.

## API pública

Todas las respuestas se validan contra contratos Zod compartidos (`packages/shared/src/api.ts`), los mismos que usa el frontend.

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/api/health` | Estado de la API y de D1 |
| GET | `/api/center` | Dirección, horario, contacto (ficticio) y aviso de portafolio |
| GET | `/api/topics` | Motivos generales de consulta |
| GET | `/api/therapists` | Terapeutas activos. Filtros: `ageGroup`, `modality`, `topic` |
| GET | `/api/therapists/:slug` | Perfil bilingüe con horario semanal |
| GET | `/api/blog/categories` | Categorías con conteo de artículos |
| GET | `/api/blog/posts` | Artículos publicados, paginados. Filtros: `category`, `page`, `pageSize` |
| GET | `/api/blog/posts/:slug` | Artículo completo |
| GET | `/api/testimonials` | Testimonios (demo) |
| POST | `/api/match` | Cuestionario *Encuentra TU terapeuta*: devuelve hasta 3 terapeutas con puntaje y motivos. No guarda nada |
| GET | `/api/therapists/:slug/slots` | Horas libres. Parámetros: `from`, `days` (máx. 30), `modality` |
| POST | `/api/appointments` | Solicita una hora; queda `pending` hasta que el centro la confirme |
| POST | `/api/contact` | Formulario de contacto |

**Match explicable:** el puntaje (0–100) suma temas (45), grupo etario (20), modalidad (15), horario (10) y preferencias (10). Grupo etario, modalidad y terapia de pareja son filtros duros; si nadie los cumple, se relajan en orden y la respuesta lo indica con `relaxed: true`. Cada resultado trae los motivos («coincide en: adolescentes, online, ansiedad»).

**Agenda sin doble reserva:** las horas se calculan desde las reglas semanales de cada terapeuta, menos excepciones y citas activas, con 12 h de anticipación mínima y zona horaria `America/Santiago` (incluye cambio de horario). Al reservar, la API recalcula el horario (409 `SLOT_UNAVAILABLE`) y D1 lo garantiza con un índice único y triggers (409 `SLOT_TAKEN`) aunque lleguen dos solicitudes al mismo tiempo.

**Formularios (contacto y agenda):**

- Piden solo datos mínimos y exigen consentimiento explícito; guardan la fecha y versión del aviso de privacidad.
- Tienen rate limit nativo de Workers (`FORM_LIMITER`): 5 envíos por minuto por IP.
- Incluye un campo trampa invisible contra bots.
- Los errores siempre tienen la forma `{ "error": { "code", "message", "details?" } }`.

Hay peticiones de ejemplo en [`apps/api/requests.http`](apps/api/requests.http), para usarlas con la extensión REST Client de VS Code.

## Panel de administración (`/admin`)

Herramienta interna del centro, en español:

- **Resumen:** citas por confirmar, citas de la semana, mensajes sin leer, terapeutas activos y artículos.
- **Citas:** filtros por periodo, estado y terapeuta; búsqueda por paciente o código. Flujo *pendiente → confirmada → realizada*; cancelar exige un motivo y libera el horario en la agenda pública.
- **Terapeutas:** crear y editar perfiles bilingües, temas (con relevancia para el match), modalidades, grupos de edad y visibilidad. Los avatares se eligen entre ilustraciones: no se suben fotos.
- **Horario:** bloques semanales con duración de sesión y pausa (sin solapes) y días sin atención. Si ese día ya hay citas, el panel avisa en vez de cancelarlas solo.
- **Blog:** editor Markdown con vista previa, borrador/publicado, autor y categorías.
- **Mensajes:** bandeja de entrada y archivados; marcar como leído o eliminar.

**Seguridad de la sesión** (sin librerías externas, solo Web Crypto):

- Contraseñas con **PBKDF2-SHA256** (100.000 iteraciones, sal aleatoria) y comparación en tiempo constante. Mismo error y mismo tiempo de respuesta si el correo no existe.
- Sesión en una cookie `__Host-`, `HttpOnly`, `Secure` y `SameSite=Strict`, con un token aleatorio de 256 bits. En la base de datos se guarda **solo su hash SHA-256**, así que un respaldo filtrado no permite entrar. Duración: 8 horas; cerrar sesión la invalida en el servidor.
- Login con rate limit, verificación de `Origin` en toda petición que modifica datos (CSRF) y `Cache-Control: no-store` en todo `/api/admin`.
- Las cuentas se crean por consola (`pnpm admin:create`): no hay registro público. La contraseña se pide oculta y nunca se escribe en disco.
  Si tu consola no permite ocultar la contraseña, puedes pasarla por variables de entorno (PowerShell):
  ```powershell
  $env:ADMIN_EMAIL="tu@correo.cl"; $env:ADMIN_NAME="Tu Nombre"; $env:ADMIN_PASSWORD="una-clave-larga"
  pnpm admin:create
  Remove-Item Env:ADMIN_EMAIL, Env:ADMIN_NAME, Env:ADMIN_PASSWORD
  ```

| Método | Ruta (bajo `/api/admin`) | Descripción |
|---|---|---|
| POST | `/auth/login` · `/auth/logout` | Inicia / cierra sesión |
| GET | `/auth/me` · `/dashboard` | Sesión actual y resumen |
| GET · PATCH | `/appointments` · `/appointments/:id` | Listado con filtros y cambio de estado |
| GET · POST · PUT | `/therapists` · `/therapists/:id` | Perfiles |
| PUT | `/therapists/:id/availability` | Reemplaza el horario semanal |
| POST · DELETE | `/therapists/:id/exceptions[/:exceptionId]` | Días sin atención |
| GET · POST · PUT · DELETE | `/blog/posts[/:id]` · `/blog/categories[/:id]` | Artículos y categorías |
| GET · PATCH · DELETE | `/messages[/:id]` | Mensajes de contacto |

## Frontend

- **Rutas:**
  - `/`, `/terapeutas` (filtros en la URL: `?edad=teen&modalidad=online&tema=…`), `/terapeutas/:slug`.
  - `/encuentra-tu-terapeuta`: cuestionario de 5 pasos con resultados y enlace directo a la agenda.
  - `/agenda?terapeuta=…&modalidad=…`: terapeuta → día y hora → datos, con resumen fijo y aviso si alguien toma la hora antes.
  - `/blog?categoria=…&pagina=…` y `/blog/:slug`: artículos en Markdown (sin HTML incrustado, así que no se puede inyectar código).
  - `/contacto?motivo=enlace-vincular` (precarga la solicitud de asesoría) y `/privacidad`.
  - Cada página secundaria se carga bajo demanda (code splitting).
- **Bilingüe:** las claves de traducción están tipadas, y los perfiles traen título, enfoque y biografía en ES/EN. El idioma se detecta del navegador y se recuerda.
- **Accesibilidad:**
  - Enlace para saltar al contenido y foco visible.
  - Roles ARIA en filtros, pestañas y menú.
  - Animaciones que respetan «reducir movimiento».
  - Contraste AA con la paleta original.

## Deploy en Cloudflare

1. Crea la base de datos y copia el `database_id` que entrega en `apps/web/wrangler.jsonc`:
   ```bash
   pnpm --filter @centro-agatha/web exec wrangler login
   pnpm --filter @centro-agatha/web exec wrangler d1 create centro-agatha
   ```
2. Aplica migraciones y datos demo en la base remota:
   ```bash
   pnpm db:migrate:remote
   pnpm db:seed:remote
   ```
3. Crea tu cuenta del panel en la base remota: `pnpm admin:create:remote`.
4. Despliega, con una de estas dos opciones:
   - **Manual:** `pnpm run deploy`.
   - **Automático:** conecta el repo en **Workers & Pages → Create → Import a repository**:

     | Campo | Valor |
     |---|---|
     | Root directory | `/` |
     | Build command | `pnpm run build` |
     | Deploy command | `pnpm --filter @centro-agatha/web exec wrangler deploy` |

Las migraciones nuevas se aplican con `pnpm db:migrate:remote` antes del deploy que las necesite: el deploy automático no las aplica. El cron diario de retención se registra solo con el deploy (`triggers` en `wrangler.jsonc`).

## Privacidad y datos de demostración

- Los terapeutas, testimonios, artículos y citas de ejemplo son **ficticios** y están marcados como datos de demostración.
- El sitio pide solo datos mínimos de contacto. No guarda diagnósticos ni historia clínica, y las respuestas del cuestionario de *match* no se almacenan.
- El correo y el WhatsApp publicados son ficticios, para que nadie contacte al centro real por error.
- **Retención:** una tarea diaria (Cron Trigger) anonimiza nombre, correo y teléfono de citas terminadas hace más de 180 días y el contenido de mensajes de esa antigüedad; también borra sesiones vencidas.

## Créditos y licencias

- **Tipografías:** [Young Serif](https://fonts.google.com/specimen/Young+Serif) y [Ruda](https://fonts.google.com/specimen/Ruda), ambas bajo SIL Open Font License, servidas con Fontsource. La propuesta de 2024 usaba Roca One, una fuente comercial, así que se reemplazó por una alternativa libre de estilo similar.
- **Ilustraciones:**
  - [unDraw](https://undraw.co), con licencia libre.
  - Avatares abstractos y formas decorativas hechos para este proyecto. No hay fotos ni datos de personas reales.
- **Íconos:** [Lucide](https://lucide.dev) (ISC).
- **Logo y paleta:** identidad de Centro Agatha de la propuesta original de 2024. Se usan solo para presentar este proyecto de portafolio.

## Autor

**Luis Roque — RØQUE** · [luisroque.cl](https://www.luisroque.cl) · [LinkedIn](https://www.linkedin.com/in/roque-dev/) · [GitHub](https://github.com/L-R0QU3)
