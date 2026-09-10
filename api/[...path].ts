import { handle } from "hono/vercel";
import { Hono } from "hono";
import { api } from "../server/app";

const app = new Hono();

// Vercel normally forwards the original /api/* path to this catch-all
// function. Mounting the API at both prefixes also keeps local previews and
// framework rewrites compatible if the platform strips the function prefix.
app.route("/api", api);
app.route("/", api);

export default { fetch: handle(app) };
