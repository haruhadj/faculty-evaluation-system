import type { Session } from "@supabase/supabase-js";
import type { Role } from "@shared/schemas";
import {
  createContext,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { api } from "@/lib/api";
import { supabase } from "@/lib/supabase";

export type ClientProfile = {
  id: string;
  full_name: string;
  role: Role;
};

export type AuthContextValue = {
  session: Session | null;
  profile: ClientProfile | null;
  initializing: boolean;
  loading: boolean;
  error: string | null;
  recoveryMode: boolean;
  mustChangePassword: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  sendPasswordReset: (email: string) => Promise<void>;
  updatePassword: (password: string) => Promise<void>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
};

export const AuthContext = createContext<AuthContextValue | null>(null);

function getErrorMessage(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

function isRecoverySession() {
  if (typeof window === "undefined") return false;

  const recoveryType = new URLSearchParams(window.location.hash.slice(1)).get(
    "type"
  );
  return recoveryType === "recovery" || recoveryType === "invite";
}

async function getInitialSession() {
  const timeout = new Promise<null>(resolve => {
    window.setTimeout(() => resolve(null), 2_000);
  });
  const result = await Promise.race([supabase.auth.getSession(), timeout]);

  if (!result) return null;
  if (result.error) throw result.error;
  return result.data.session;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<ClientProfile | null>(null);
  const [initializing, setInitializing] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [recoveryMode, setRecoveryMode] = useState(false);
  const [mustChangePassword, setMustChangePassword] = useState(false);
  const profileRequest = useRef(0);

  const loadProfile = useCallback(async (nextSession: Session | null) => {
    const requestId = ++profileRequest.current;
    setSession(nextSession);

    if (!nextSession) {
      setProfile(null);
      setMustChangePassword(false);
      setLoading(false);
      return;
    }

    try {
      const result = await api<{
        profile: ClientProfile;
        password_change_required: boolean;
      }>("/auth/me");
      if (requestId !== profileRequest.current) return;

      setProfile(result.profile);
      setMustChangePassword(result.password_change_required);
      setError(null);
    } catch (cause) {
      if (requestId !== profileRequest.current) return;

      setProfile(null);
      setError(getErrorMessage(cause, "Your profile could not be loaded"));
    } finally {
      if (requestId === profileRequest.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    let isActive = true;
    setRecoveryMode(isRecoverySession());

    const restoreSession = async () => {
      try {
        await loadProfile(await getInitialSession());
      } catch (cause) {
        if (isActive) {
          setError(
            getErrorMessage(cause, "Your session could not be restored")
          );
        }
        await loadProfile(null);
      } finally {
        if (isActive) setInitializing(false);
      }
    };

    void restoreSession();
    const { data } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (event === "INITIAL_SESSION") return;
      if (event === "PASSWORD_RECOVERY") setRecoveryMode(true);
      queueMicrotask(() => void loadProfile(nextSession));
    });

    return () => {
      isActive = false;
      profileRequest.current += 1;
      data.subscription.unsubscribe();
    };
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
      setError(getErrorMessage(cause, "Password reset could not be requested"));
      throw cause;
    } finally {
      setLoading(false);
    }
  }, []);

  const updatePassword = useCallback(
    async (password: string) => {
      setLoading(true);
      setError(null);

      try {
        await api("/auth/password", {
          method: "PATCH",
          body: JSON.stringify({ password }),
        });
        const signedOut = await supabase.auth.signOut({ scope: "global" });
        if (
          signedOut.error &&
          !/session.*(missing|not found|invalid)/i.test(signedOut.error.message)
        ) {
          throw signedOut.error;
        }
        await loadProfile(null);
        setRecoveryMode(false);
      } catch (cause) {
        setError(getErrorMessage(cause, "Password could not be changed"));
        throw cause;
      } finally {
        setLoading(false);
      }
    },
    [loadProfile]
  );

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
    await loadProfile(null);
    setRecoveryMode(false);
  }, [loadProfile]);

  const refreshProfile = useCallback(async () => {
    if (!session) return;

    const result = await api<{
      profile: ClientProfile;
      password_change_required: boolean;
    }>("/auth/me");
    setProfile(result.profile);
    setMustChangePassword(result.password_change_required);
  }, [session]);

  const value = useMemo(
    () => ({
      session,
      profile,
      initializing,
      loading,
      error,
      recoveryMode,
      mustChangePassword,
      signIn,
      sendPasswordReset,
      updatePassword,
      signOut,
      refreshProfile,
    }),
    [
      session,
      profile,
      initializing,
      loading,
      error,
      recoveryMode,
      mustChangePassword,
      signIn,
      sendPasswordReset,
      updatePassword,
      signOut,
      refreshProfile,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
