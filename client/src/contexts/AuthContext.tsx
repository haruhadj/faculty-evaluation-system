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
  signIn: (email: string, password: string) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
};

export const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<ClientProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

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
    supabase.auth.getSession().then(({ data }) => loadProfile(data.session));
    const { data } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      queueMicrotask(() => loadProfile(nextSession));
    });
    return () => data.subscription.unsubscribe();
  }, [loadProfile]);

  const signIn = useCallback(
    async (email: string, password: string) => {
      setLoading(true);
      setError(null);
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

  const signInWithGoogle = useCallback(async () => {
    setError(null);
    const redirectTo =
      typeof window === "undefined"
        ? undefined
        : `${window.location.origin}/login`;
    const { error: signInError } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo },
    });
    if (signInError) {
      setError(signInError.message);
      throw signInError;
    }
  }, []);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
    setSession(null);
    setProfile(null);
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
      signIn,
      signInWithGoogle,
      signOut,
      refreshProfile,
    }),
    [
      session,
      profile,
      loading,
      error,
      signIn,
      signInWithGoogle,
      signOut,
      refreshProfile,
    ]
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
