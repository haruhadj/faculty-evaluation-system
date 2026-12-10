import type { Session } from "@supabase/supabase-js";
import { useQueryClient } from "@tanstack/react-query";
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
import { ApiError, api } from "@/lib/api";
import { supabase } from "@/lib/supabase";

export type ClientProfile = {
  id: string;
  full_name: string;
  role: Role;
};

export type GoogleIdentity = { provider: "google"; email: string | null };

export type AuthContextValue = {
  session: Session | null;
  profile: ClientProfile | null;
  initializing: boolean;
  loading: boolean;
  error: string | null;
  recoveryMode: boolean;
  backupRecoveryCode: string | null;
  mustChangePassword: boolean;
  googleIdentity: GoogleIdentity | null;
  signIn: (email: string, password: string) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  linkGoogleIdentity: () => Promise<void>;
  unlinkGoogleIdentity: () => Promise<void>;
  sendPasswordReset: (email: string) => Promise<void>;
  recoverRosterPassword: (
    id: string,
    code: string,
    password: string
  ) => Promise<void>;
  updatePassword: (password: string) => Promise<{
    signInRequired: boolean;
    recoveryCode?: string;
  }>;
  dismissBackupRecoveryCode: () => void;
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

function getOAuthCallbackError() {
  if (typeof window === "undefined") return null;
  const search = new URLSearchParams(window.location.search);
  const hash = new URLSearchParams(window.location.hash.slice(1));
  const error = search.get("error") ?? hash.get("error");
  if (!error) return null;

  // Never show the provider's raw description: it can contain a one-time
  // authorization code. The message explains the next safe action instead.
  if (error === "server_error")
    return "Google could not complete sign-in. Verify the Google client ID, client secret, and Supabase callback URL, then try again.";
  return "Google sign-in could not be completed. Try again or contact an administrator.";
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

async function synchronizeGoogleIdentity() {
  return api<{ google_identity: GoogleIdentity | null }>(
    "/auth/identity-state",
    { method: "PUT" }
  );
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const cacheOwner = useRef<string | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<ClientProfile | null>(null);
  const [initializing, setInitializing] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [recoveryMode, setRecoveryMode] = useState(false);
  const [backupRecoveryCode, setBackupRecoveryCode] = useState<string | null>(
    null
  );
  const [mustChangePassword, setMustChangePassword] = useState(false);
  const [googleIdentity, setGoogleIdentity] = useState<GoogleIdentity | null>(
    null
  );
  const profileRequest = useRef(0);

  const loadProfile = useCallback(
    async (nextSession: Session | null) => {
      const requestId = ++profileRequest.current;
      const nextOwner = nextSession?.user.id ?? null;
      if (cacheOwner.current !== nextOwner) {
        queryClient.clear();
        cacheOwner.current = nextOwner;
        setProfile(null);
        setMustChangePassword(false);
        setGoogleIdentity(null);
      }
      setSession(nextSession);

      if (!nextSession) {
        setProfile(null);
        setMustChangePassword(false);
        setGoogleIdentity(null);
        setLoading(false);
        return;
      }

      try {
        const result = await api<{
          profile: ClientProfile;
          password_change_required: boolean;
          google_identity: GoogleIdentity | null;
        }>("/auth/me");
        if (requestId !== profileRequest.current) return;

        setProfile(result.profile);
        setMustChangePassword(result.password_change_required);
        setGoogleIdentity(result.google_identity);
        setError(null);
        if (result.google_identity && !result.password_change_required) {
          void synchronizeGoogleIdentity()
            .then(state => {
              if (requestId === profileRequest.current) {
                setGoogleIdentity(state.google_identity);
              }
            })
            .catch(() => undefined);
        }
      } catch (cause) {
        if (requestId !== profileRequest.current) return;

        if (cause instanceof ApiError && [401, 403].includes(cause.status)) {
          // OAuth can return an Auth session for a Google account that has no
          // application profile. It must never remain signed in to the client.
          profileRequest.current += 1;
          setSession(null);
          setProfile(null);
          setMustChangePassword(false);
          setGoogleIdentity(null);
          queryClient.clear();
          cacheOwner.current = null;
          setError(
            cause.status === 401
              ? "Your session has expired. Sign in again to continue."
              : "This account is not configured for the Faculty Evaluation System. Ask an administrator for access."
          );
          setLoading(false);
          await supabase.auth.signOut({ scope: "local" });
          return;
        }

        setProfile(null);
        setError(getErrorMessage(cause, "Your profile could not be loaded"));
      } finally {
        if (requestId === profileRequest.current) setLoading(false);
      }
    },
    [queryClient]
  );

  useEffect(() => {
    let isActive = true;
    setRecoveryMode(isRecoverySession());
    const oauthError = getOAuthCallbackError();
    if (oauthError) {
      setError(oauthError);
      window.history.replaceState({}, "", window.location.pathname);
    }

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

      try {
        const identifier = email.trim();
        let result;
        if (identifier.includes("@")) {
          result = await supabase.auth.signInWithPassword({
            email: identifier,
            password,
          });
        } else {
          const response = await fetch("/api/auth/id-login", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ id: identifier, password }),
          });
          const body = await response.json();
          if (!response.ok) throw new Error(body.message ?? "Sign-in failed");
          result = await supabase.auth.setSession(body);
        }
        if (result.error) throw result.error;
        await loadProfile(result.data.session);
      } catch (cause) {
        setLoading(false);
        setError(cause instanceof Error ? cause.message : "Sign-in failed");
        throw cause;
      }
    },
    [loadProfile]
  );

  const signInWithGoogle = useCallback(async () => {
    setLoading(true);
    setError(null);
    setRecoveryMode(false);
    const redirectTo = `${window.location.origin}/login`;
    const { error: signInError } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo },
    });
    if (signInError) {
      setLoading(false);
      setError(signInError.message);
      throw signInError;
    }
  }, []);

  const syncGoogleIdentity = useCallback(async () => {
    const result = await synchronizeGoogleIdentity();
    setGoogleIdentity(result.google_identity);
  }, []);

  const linkGoogleIdentity = useCallback(async () => {
    setLoading(true);
    setError(null);
    const redirectTo = `${window.location.origin}/login`;
    const { error: linkError } = await supabase.auth.linkIdentity({
      provider: "google",
      options: { redirectTo },
    });
    if (linkError) {
      setLoading(false);
      setError(linkError.message);
      throw linkError;
    }
  }, []);

  const unlinkGoogleIdentity = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const identity = session?.user.identities?.find(
        candidate => candidate.provider === "google"
      );
      if (!identity) throw new Error("No Google account is connected");
      const { error: unlinkError } =
        await supabase.auth.unlinkIdentity(identity);
      if (unlinkError) throw unlinkError;
      await syncGoogleIdentity();
    } catch (cause) {
      setError(getErrorMessage(cause, "Google could not be disconnected"));
      throw cause;
    } finally {
      setLoading(false);
    }
  }, [session, syncGoogleIdentity]);

  const sendPasswordReset = useCallback(async (email: string) => {
    if (email.trim().toLowerCase().endsWith("@accounts.invalid")) return;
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

  const recoverRosterPassword = useCallback(
    async (id: string, code: string, password: string) => {
      setLoading(true);
      setError(null);
      try {
        const result = await api<{ recovery_code: string }>("/auth/recover", {
          method: "POST",
          body: JSON.stringify({ id, code, password }),
        });
        setBackupRecoveryCode(result.recovery_code);
      } catch (cause) {
        setError(getErrorMessage(cause, "Password recovery failed"));
        throw cause;
      } finally {
        setLoading(false);
      }
    },
    []
  );

  const refreshProfile = useCallback(async () => {
    if (!session) return;

    const result = await api<{
      profile: ClientProfile;
      password_change_required: boolean;
      google_identity: GoogleIdentity | null;
    }>("/auth/me");
    setProfile(result.profile);
    setMustChangePassword(result.password_change_required);
    setGoogleIdentity(result.google_identity);
  }, [session]);

  const updatePassword = useCallback(
    async (password: string) => {
      setLoading(true);
      setError(null);

      try {
        const result = await api<{
          sign_out_required: boolean;
          recovery_code?: string;
        }>("/auth/password", {
          method: "PATCH",
          body: JSON.stringify({ password }),
        });
        if (result.sign_out_required) {
          if (result.recovery_code) {
            setBackupRecoveryCode(result.recovery_code);
          }
          const signedOut = await supabase.auth.signOut({ scope: "global" });
          if (
            signedOut.error &&
            !/session.*(missing|not found|invalid)/i.test(
              signedOut.error.message
            )
          ) {
            throw signedOut.error;
          }
          await loadProfile(null);
          setRecoveryMode(false);
          return {
            signInRequired: true,
            ...(result.recovery_code
              ? { recoveryCode: result.recovery_code }
              : {}),
          };
        }

        await refreshProfile();
        setRecoveryMode(false);
        return { signInRequired: false };
      } catch (cause) {
        setError(getErrorMessage(cause, "Password could not be changed"));
        throw cause;
      } finally {
        setLoading(false);
      }
    },
    [loadProfile, refreshProfile]
  );

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
    await loadProfile(null);
    setRecoveryMode(false);
  }, [loadProfile]);

  const dismissBackupRecoveryCode = useCallback(() => {
    setBackupRecoveryCode(null);
  }, []);

  const value = useMemo(
    () => ({
      session,
      profile,
      initializing,
      loading,
      error,
      recoveryMode,
      backupRecoveryCode,
      mustChangePassword,
      googleIdentity,
      signIn,
      signInWithGoogle,
      linkGoogleIdentity,
      unlinkGoogleIdentity,
      sendPasswordReset,
      recoverRosterPassword,
      updatePassword,
      dismissBackupRecoveryCode,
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
      backupRecoveryCode,
      mustChangePassword,
      googleIdentity,
      signIn,
      signInWithGoogle,
      linkGoogleIdentity,
      unlinkGoogleIdentity,
      sendPasswordReset,
      recoverRosterPassword,
      updatePassword,
      dismissBackupRecoveryCode,
      signOut,
      refreshProfile,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
