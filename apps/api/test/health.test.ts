import { healthResponseSchema } from "@centro-agatha/shared";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app";

const corsOrigins = ["http://localhost:5173"];

describe("GET /api/health", () => {
  it("responde 200 y status ok cuando la BD está arriba", async () => {
    const app = createApp({ checkDb: async () => true, corsOrigins });
    const res = await request(app).get("/api/health");

    expect(res.status).toBe(200);
    const body = healthResponseSchema.parse(res.body);
    expect(body.status).toBe("ok");
    expect(body.db).toBe("up");
  });

  it("responde 503 y status degraded cuando la BD no responde", async () => {
    const app = createApp({ checkDb: async () => false, corsOrigins });
    const res = await request(app).get("/api/health");

    expect(res.status).toBe(503);
    expect(res.body.status).toBe("degraded");
    expect(res.body.db).toBe("down");
  });

  it("incluye cabeceras de seguridad (helmet) y oculta x-powered-by", async () => {
    const app = createApp({ checkDb: async () => true, corsOrigins });
    const res = await request(app).get("/api/health");

    expect(res.headers["x-content-type-options"]).toBe("nosniff");
    expect(res.headers["x-powered-by"]).toBeUndefined();
  });

  it("permite CORS solo a orígenes configurados", async () => {
    const app = createApp({ checkDb: async () => true, corsOrigins });

    const allowed = await request(app).get("/api/health").set("Origin", "http://localhost:5173");
    expect(allowed.headers["access-control-allow-origin"]).toBe("http://localhost:5173");

    const blocked = await request(app).get("/api/health").set("Origin", "https://otro-sitio.com");
    expect(blocked.headers["access-control-allow-origin"]).toBeUndefined();
  });
});

describe("rutas desconocidas y errores", () => {
  it("devuelve 404 en JSON", async () => {
    const app = createApp({ checkDb: async () => true, corsOrigins });
    const res = await request(app).get("/api/no-existe");

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe("NOT_FOUND");
  });

  it("devuelve 400 si el JSON está mal formado", async () => {
    const app = createApp({ checkDb: async () => true, corsOrigins });
    const res = await request(app)
      .post("/api/health")
      .set("Content-Type", "application/json")
      .send("{malo");

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("INVALID_JSON");
  });
});
