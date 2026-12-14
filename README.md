# Centro Agatha

> Propuesta desarrollada para **Centro Agatha** en 2024 junto a **Innovo Soluciones**, reconstruida con mi stack actual.
> **Proyecto de portafolio — no es el sitio oficial del centro.**

Aplicación full stack para un centro de psicología: sitio institucional, sistema de *match* terapeuta–paciente, agenda en línea, blog y panel de administración.

🚧 **Estado:** fase 0 de 9 (estructura base). El README completo, con capturas y arquitectura, llega en la fase 9.

## Stack

| Capa | Tecnologías |
|---|---|
| Frontend | React 19, TypeScript, Vite, Tailwind CSS 4 (Framer Motion, Lucide e i18n desde la fase 3) |
| Backend | Node.js 22, Express 5, TypeScript, Zod (Drizzle ORM y JWT desde las fases 1 y 6) |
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
- API: http://localhost:4000/api/health

### Opción B — desarrollo con recarga en caliente

```bash
pnpm install
cp .env.example .env
docker compose up -d db
pnpm dev
```

- Web: http://localhost:5173 (Vite redirige `/api` a la API)
- API: http://localhost:4000/api/health

## Scripts

| Comando | Qué hace |
|---|---|
| `pnpm dev` | API y web en modo desarrollo |
| `pnpm test` | Tests de todos los paquetes |
| `pnpm lint` / `pnpm format` | ESLint / Prettier |
| `pnpm typecheck` | Revisión de tipos en todo el monorepo |
| `pnpm check` | Lint + formato + tipos + tests (lo mismo que corre el CI) |
| `pnpm build` | Build de producción |

## Privacidad y datos de demostración

- Los terapeutas, testimonios y artículos son **ficticios** y están marcados como datos de demostración.
- El sitio pide solo datos mínimos de contacto. No guarda diagnósticos ni historia clínica, y las respuestas del cuestionario de *match* no se almacenan.

## Autor

**Luis Roque — RØQUE** · [luisroque.cl](https://www.luisroque.cl) · [LinkedIn](https://www.linkedin.com/in/roque-dev/) · [GitHub](https://github.com/L-R0QU3)
