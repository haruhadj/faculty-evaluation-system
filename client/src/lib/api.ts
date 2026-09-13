import { supabase } from "./supabase";
import { progress } from "./progress";

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number
  ) {
    super(message);
  }
}

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  progress.startRequest();
  try {
    const { data } = await supabase.auth.getSession();
    const response = await fetch(`/api${path}`, {
      ...init,
      headers: {
        ...(init?.body ? { "Content-Type": "application/json" } : {}),
        ...(data.session
          ? { Authorization: `Bearer ${data.session.access_token}` }
          : {}),
        ...init?.headers,
      },
    });
    if (!response.ok) {
      const body = (await response.json().catch(() => null)) as {
        message?: string;
      } | null;
      throw new ApiError(
        body?.message ?? "The request could not be completed",
        response.status
      );
    }
    if (response.status === 204) return undefined as T;
    return (await response.json()) as T;
  } finally {
    progress.finishRequest();
  }
}
