/**
 * Entrada del Worker. La API vive en el paquete @centro-agatha/api (Hono);
 * los assets estáticos los sirve Cloudflare directamente según wrangler.jsonc.
 */
import { createApp, createDb, type Env, runRetention } from "@centro-agatha/api";

const app = createApp();

export default {
  fetch: app.fetch,

  /** Cron diario (ver "triggers" en wrangler.jsonc): política de retención de datos personales. */
  async scheduled(_controller, env, ctx) {
    ctx.waitUntil(
      runRetention(createDb(env.DB)).then((result) => {
        console.log("[retención]", JSON.stringify(result));
      }),
    );
  },
} satisfies ExportedHandler<Env>;
