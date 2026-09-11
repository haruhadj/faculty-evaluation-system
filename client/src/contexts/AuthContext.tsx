import type { Session } from "@supabase/supabase-js";
import type { Role } from "@shared/schemas";
import {
  createContext,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { api } from "@/lib/api";
import { supabase } from "@/lib/supabase";

export type ClientProfile = { id: string; full_name: string; role: Role };

type AuthContextValue = {
  session: Session | null;
  profile: ClientProfile | null;
  loading: boolean;
  error: string | null;
  recoveryMode: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  sendPasswordReset: (email: string) => Promise<void>;
  updatePassword: (password: string) => Promise<void>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
};

export const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<ClientProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [recoveryMode, setRecoveryMode] = useState(false);

  const loadProfile = useCallback(async (nextSession: Session | null) => {
    setSession(nextSession);
    if (!nextSession) {
      setProfile(null);
      setLoading(false);
      return;
    }
    try {
      const result = await api<{ profile: ClientProfile }>("/auth/me");
      setProfile(result.profile);
      setError(null);
    } catch (cause) {
      setProfile(null);
      setError(
        cause instanceof Error
          ? cause.message
          : "Your profile could not be loaded"
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (
      typeof window !== "undefined" &&
      ["recovery", "invite"].includes(new URLSearchParams(window.location.hash.slice(1)).get("type") ?? "")
    ) {
      setRecoveryMode(true);
    }
    supabase.auth.getSession().then(({ data }) => loadProfile(data.session));
    const { data } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (event === "PASSWORD_RECOVERY") setRecoveryMode(true);
      queueMicrotask(() => loadProfile(nextSession));
    });
    return () => data.subscription.unsubscribe();
  }, [loadProfile]);

  const signIn = useCallback(
    async (email: string, password: string) => {
      setLoading(true);
      setError(null);
      setRecoveryMode(false);
      const { data, error: signInError } =
        await supabase.auth.signInWithPassword({ email, password });
      if (signInError) {
        setLoading(false);
        setError(signInError.message);
        throw signInError;
      }
      await loadProfile(data.session);
    },
    [loadProfile]
  );

  const sendPasswordReset = useCallback(async (email: string) => {
    setLoading(true);
    setError(null);
    try {
      await api("/auth/password-reset/check", {
        method: "POST",
        body: JSON.stringify({ email: email.trim() }),
      });
      const redirectTo =
        typeof window === "undefined"
          ? undefined
          : `${window.location.origin}/login`;
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(
        email.trim(),
        { redirectTo }
      );
      if (resetError) throw resetError;
    } catch (cause) {
      const message =
        cause instanceof Error
          ? cause.message
          : "Password reset could not be requested";
      setError(message);
      throw cause;
    } finally {
      setLoading(false);
    }
  }, []);

  const updatePassword = useCallback(async (password: string) => {
    setLoading(true);
    setError(null);
    const { error: updateError } = await supabase.auth.updateUser({ password });
    setLoading(false);
    if (updateError) {
      setError(updateError.message);
      throw updateError;
    }
    setRecoveryMode(false);
  }, []);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
    setSession(null);
    setProfile(null);
    setRecoveryMode(false);
  }, []);

  const refreshProfile = useCallback(async () => {
    if (!session) return;
    const result = await api<{ profile: ClientProfile }>("/auth/me");
    setProfile(result.profile);
  }, [session]);

  const value = useMemo(
    () => ({
      session,
      profile,
      loading,
      error,
      recoveryMode,
      signIn,
      sendPasswordReset,
      updatePassword,
      signOut,
      refreshProfile,
    }),
    [
      session,
      profile,
      loading,
      error,
      recoveryMode,
      signIn,
      sendPasswordReset,
      updatePassword,
      signOut,
      refreshProfile,
    ]
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
