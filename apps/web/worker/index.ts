/**
 * Entrada del Worker. La API vive en el paquete @centro-agatha/api (Hono);
 * los assets estáticos los sirve Cloudflare directamente según wrangler.jsonc.
 */
import { createApp, type Env } from "@centro-agatha/api";

const app = createApp();

export default {
  fetch: app.fetch,
} satisfies ExportedHandler<Env>;
