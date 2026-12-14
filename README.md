# Centro Agatha

> Propuesta desarrollada para **Centro Agatha** en 2024 junto a **Innovo Soluciones**, reconstruida con mi stack actual.
> **Proyecto de portafolio — no es el sitio oficial del centro.**

Aplicación full stack para un centro de psicología: sitio institucional, sistema de *match* terapeuta–paciente, agenda en línea, blog y panel de administración.

🚧 **Estado:** fase 3 de 9 (base de datos, API pública y sitio: Inicio y Terapeutas, en ES/EN). El README completo, con capturas y arquitectura, llega en la fase 9.

## Stack

| Capa | Tecnologías |
|---|---|
| Frontend | React 19, TypeScript, Vite, Tailwind CSS 4, React Router, TanStack Query, Framer Motion, Lucide, i18next (ES/EN) |
| Backend | Node.js 22, Express 5, TypeScript, Zod, Drizzle ORM (JWT desde la fase 6) |
| Base de datos | PostgreSQL 17 |
| Calidad | Vitest, Supertest, React Testing Library, ESLint, Prettier, GitHub Actions |
| Infraestructura | pnpm workspaces, Docker Compose · Vercel + Render + Supabase |

## Estructura

```
apps/web         Frontend (React + Vite)
apps/api         API REST (Express)
packages/shared  Esquemas Zod y tipos compartidos entre web y api
```

## Requisitos

- Node.js 22 o superior y pnpm 10 (`corepack enable`)
- Docker (Docker Desktop o Docker Engine en WSL)

## Cómo correrlo

### Opción A — todo en Docker

```bash
cp .env.example .env
docker compose up -d --build
```

- Web: http://localhost:8080
- API: http://localhost:4001/api/health (puerto 4001 para no chocar con `pnpm dev`)

La API aplica las migraciones al arrancar. Para cargar los datos de demostración:

```bash
docker compose exec api node dist/seed.js
```

### Opción B — desarrollo con recarga en caliente

```bash
pnpm install
cp .env.example .env
pnpm db:up        # solo PostgreSQL en Docker (puerto 5433 en tu PC)
pnpm db:migrate   # aplica las migraciones
pnpm db:seed      # carga los datos de demostración
pnpm dev
```

- Web: http://localhost:5173 (Vite redirige `/api` a la API)
- API: http://localhost:4000/api/health

## API pública

Todas las respuestas se validan contra contratos Zod compartidos (`packages/shared/src/api.ts`), los mismos que usará el frontend.

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/api/health` | Estado de la API y la base de datos |
| GET | `/api/center` | Dirección, horario, contacto (ficticio) y aviso de portafolio |
| GET | `/api/topics` | Motivos generales de consulta |
| GET | `/api/therapists` | Terapeutas activos. Filtros: `ageGroup`, `modality`, `topic` |
| GET | `/api/therapists/:slug` | Perfil con horario semanal |
| GET | `/api/blog/categories` | Categorías con conteo de artículos |
| GET | `/api/blog/posts` | Artículos publicados, paginados. Filtros: `category`, `page`, `pageSize` |
| GET | `/api/blog/posts/:slug` | Artículo completo |
| GET | `/api/testimonials` | Testimonios (demo) |
| POST | `/api/contact` | Formulario de contacto |

**Formulario de contacto:**

- Exige consentimiento explícito y guarda la fecha y versión del aviso de privacidad.
- Tiene rate limit de 5 envíos cada 15 minutos por IP.
- Incluye un campo trampa invisible contra bots.
- Los mensajes no se envían a nadie: quedan en el panel de administración (fase 6).

Los errores siempre tienen la misma forma: `{ "error": { "code", "message", "details?" } }`.

Hay peticiones de ejemplo en [`apps/api/requests.http`](apps/api/requests.http), para usarlas con la extensión REST Client de VS Code.

## Base de datos

PostgreSQL 17 con **Drizzle ORM**. El esquema está en `apps/api/src/db/schema.ts` y las migraciones SQL versionadas en `apps/api/drizzle/`.

Tablas: `therapists`, `topics`, `therapist_topics`, `availability_rules`, `availability_exceptions`, `appointments`, `blog_categories`, `blog_posts`, `testimonials`, `contact_messages` y `admins`.

**Cero dobles reservas, garantizado por la propia base de datos:**

- Un índice único parcial impide dos citas activas (`pending` o `confirmed`) del mismo terapeuta con el mismo inicio.
- Una restricción de exclusión (`EXCLUDE USING gist` con `tstzrange`) impide además cualquier **solapamiento**, aunque las citas empiecen a horas distintas. Las citas canceladas liberan el bloque.

Otras reglas viven en restricciones `CHECK`: horarios con inicio antes del término, pesos de temas entre 1 y 3 y artículos publicados con fecha.

| Comando | Qué hace |
|---|---|
| `pnpm db:up` | Levanta solo PostgreSQL en Docker |
| `pnpm db:migrate` | Aplica las migraciones pendientes |
| `pnpm db:seed` | Carga los datos de demostración (idempotente; no toca admins ni mensajes) |
| `pnpm db:reset` | Borra todo, migra desde cero y vuelve a cargar los datos (solo desarrollo) |
| `pnpm db:studio` | Abre Drizzle Studio para explorar los datos |
| `pnpm db:generate` | Genera una migración nueva tras cambiar el esquema |

## Scripts

| Comando | Qué hace |
|---|---|
| `pnpm dev` | API y web en modo desarrollo |
| `pnpm test` | Tests unitarios de todos los paquetes |
| `pnpm test:integration` | Tests contra PostgreSQL real (requiere `pnpm db:up`) |
| `pnpm lint` / `pnpm format` | ESLint / Prettier |
| `pnpm typecheck` | Revisión de tipos en todo el monorepo |
| `pnpm check` | Lint + formato + tipos + tests (lo mismo que corre el CI) |
| `pnpm build` | Build de producción |

## Frontend

- **Rutas:** `/`, `/terapeutas` (filtros en la URL: `?edad=teen&modalidad=online&tema=…`), `/terapeutas/:slug`. Las secciones de fases futuras muestran «Muy pronto».
- **Datos:** TanStack Query sobre un cliente que valida cada respuesta con los contratos Zod compartidos.
- **Bilingüe:** todos los textos de la interfaz están en `apps/web/src/i18n` (ES/EN, con claves tipadas). Los perfiles de terapeutas traen título, enfoque y biografía en ambos idiomas. El idioma se detecta del navegador y se recuerda.
- **Accesibilidad:**
  - Enlace para saltar al contenido.
  - Foco visible.
  - Roles ARIA en filtros, pestañas y menú.
  - Animaciones que respetan «reducir movimiento».
  - Contraste AA con la paleta original.

## Créditos y licencias

- **Tipografías:** [Young Serif](https://fonts.google.com/specimen/Young+Serif) y [Ruda](https://fonts.google.com/specimen/Ruda), ambas bajo SIL Open Font License, servidas con Fontsource. La propuesta de 2024 usaba Roca One, una fuente comercial, así que se reemplazó por una alternativa libre de estilo similar.
- **Ilustraciones:**
  - [unDraw](https://undraw.co), con licencia libre.
  - Avatares abstractos y formas decorativas hechos para este proyecto. No hay fotos ni datos de personas reales.
- **Íconos:** [Lucide](https://lucide.dev) (ISC).
- **Logo y paleta:** identidad de Centro Agatha de la propuesta original de 2024. Se usan solo para presentar este proyecto de portafolio.

## Solución de problemas

**`password authentication failed for user "agatha"` al correr `pnpm db:migrate` desde Windows**
Otro PostgreSQL está respondiendo en ese puerto: una instalación nativa de Windows o el contenedor de otro proyecto. Por eso este proyecto expone su base en el **puerto 5433** (`POSTGRES_PORT` en `.env`). Revisa qué ocupa el puerto con `netstat -ano | findstr :5433`.

**`Ruta no encontrada` en endpoints que sí existen**
Probablemente estás hablando con un contenedor de Docker construido con una versión anterior. La API de Docker usa el puerto **4001** y la de `pnpm dev` el **4000**. Para actualizar el contenedor, corre `docker compose up -d --build`.

**Después de cambiar `POSTGRES_PORT`**, recrea el contenedor con `docker compose up -d db`.

## Privacidad y datos de demostración

- Los terapeutas, testimonios y artículos son **ficticios** y están marcados como datos de demostración.
- El sitio pide solo datos mínimos de contacto. No guarda diagnósticos ni historia clínica, y las respuestas del cuestionario de *match* no se almacenan.

## Autor

**Luis Roque — RØQUE** · [luisroque.cl](https://www.luisroque.cl) · [LinkedIn](https://www.linkedin.com/in/roque-dev/) · [GitHub](https://github.com/L-R0QU3)
