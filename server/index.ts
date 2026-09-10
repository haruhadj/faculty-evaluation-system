import "dotenv/config";
import { serve } from "@hono/node-server";
import { serveStatic } from "@hono/node-server/serve-static";
import { Hono } from "hono";
import { logger } from "hono/logger";
import { secureHeaders } from "hono/secure-headers";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { api } from "./app";

const app = new Hono();
app.use(logger());
app.use(secureHeaders());
app.route("/api", api);

if (process.env.NODE_ENV === "production") {
  const root = path.resolve(
    path.dirname(fileURLToPath(import.meta.url)),
    "public"
  );
  app.use("/*", serveStatic({ root }));
  app.get("*", serveStatic({ path: path.join(root, "index.html") }));
}

const port = Number(process.env.PORT ?? 3001);
serve({ fetch: app.fetch, port }, info => {
  console.log(
    `Faculty Evaluation API listening on http://localhost:${info.port}`
  );
});

export type ServerApp = typeof app;
