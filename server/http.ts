import type { Role } from "@shared/schemas";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { type Context, Hono, type MiddlewareHandler } from "hono";
import { HTTPException } from "hono/http-exception";
import { authenticate, createAdminClient, type AuthProfile } from "./supabase";

export type ApiVariables = {
  user: User;
  profile: AuthProfile;
  supabase: SupabaseClient;
};

export type ApiEnvironment = { Variables: ApiVariables };
export type ApiContext = Context<ApiEnvironment>;

const publicPaths = new Set([
  "/health",
  "/auth/id-login",
  "/auth/activate",
  "/auth/recover",
]);

export function registerAuthentication(api: Hono<ApiEnvironment>) {
  api.use("*", async (context, next) => {
    context.header("Cache-Control", "private, no-store");
    const requestPath = context.req.path.replace(/^\/api(?=\/)/, "");
    if (publicPaths.has(requestPath)) {
      await next();
      return;
    }

    const token = context.req
      .header("Authorization")
      ?.replace(/^Bearer\s+/i, "");
    if (!token)
      throw new HTTPException(401, { message: "Sign in to continue" });

    try {
      const auth = await authenticate(token);
      context.set("user", auth.user);
      context.set("profile", auth.profile);
      context.set("supabase", auth.supabase);
    } catch (error) {
      throwAuthenticationError(error);
    }

    if (
      context.get("profile").must_change_password &&
      !["/auth/me", "/auth/password"].includes(requestPath)
    ) {
      return context.json(
        {
          code: "PASSWORD_CHANGE_REQUIRED",
          message: "Change your temporary password to continue",
        },
        403
      );
    }

    await next();
  });
}

export function requireRole(
  ...roles: Role[]
): MiddlewareHandler<ApiEnvironment> {
  return async (context, next) => {
    if (!roles.includes(context.get("profile").role)) {
      throw new HTTPException(403, {
        message: "You do not have access to this action",
      });
    }

    await next();
  };
}

export function unwrap<T>(result: {
  data: T | null;
  error: { message: string } | null;
}): T {
  if (result.error) {
    throw new HTTPException(400, { message: result.error.message });
  }

  return result.data as T;
}

export function adminClientOrThrow() {
  const client = createAdminClient();
  if (!client) {
    throw new HTTPException(503, {
      message: "User administration requires SUPABASE_SERVICE_ROLE_KEY",
    });
  }

  return client;
}

function throwAuthenticationError(error: unknown): never {
  if (error instanceof Error && error.message === "PROFILE_NOT_FOUND") {
    throw new HTTPException(403, {
      message: "Your account profile is not configured",
    });
  }

  throw new HTTPException(401, {
    message: "Your session is invalid or expired",
  });
}
