import { Hono } from "hono";
import { handle } from "hono/vercel";
import { api } from "../../../server/app";

const app = new Hono();
app.route("/api", api);

const handler = handle(app);

export const GET = handler;
export const POST = handler;
export const PUT = handler;
export const PATCH = handler;
export const DELETE = handler;
export const OPTIONS = handler;
