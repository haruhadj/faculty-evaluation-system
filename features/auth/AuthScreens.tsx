import { BookOpen } from "lucide-react";
import { motion } from "framer-motion";
import { useState } from "react";
import { GoogleIcon } from "@/components/GoogleIcon";
import { PasswordInput } from "@/components/PasswordInput";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Logo } from "@/features/app-shell/WorkspaceShell";
import { useAuth } from "@/hooks/useAuth";

export function LoginPage() {
  const {
    signIn,
    signInWithGoogle,
    sendPasswordReset,
    recoverRosterPassword,
    loading,
    error,
  } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [forgotMode, setForgotMode] = useState(false);
  const [backupRecoveryMode, setBackupRecoveryMode] = useState(false);
  const [recoveryId, setRecoveryId] = useState("");
  const [backupCode, setBackupCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [passwordConfirmation, setPasswordConfirmation] = useState("");
  const [resetSent, setResetSent] = useState(false);

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);
    try {
      if (backupRecoveryMode) {
        if (newPassword.length < 8) {
          setFormError("Use a password with at least 8 characters.");
          return;
        }
        if (newPassword !== passwordConfirmation) {
          setFormError("Passwords do not match.");
          return;
        }
        await recoverRosterPassword(recoveryId, backupCode, newPassword);
      } else if (forgotMode) {
        await sendPasswordReset(email);
        setResetSent(true);
      } else {
        await signIn(email, password);
      }
    } catch (cause) {
      setFormError(
        cause instanceof Error
          ? cause.message
          : backupRecoveryMode || forgotMode
            ? "Password reset could not be requested"
            : "Sign in failed"
      );
    }
  };

  const showForgotPassword = () => {
    setForgotMode(true);
    setBackupRecoveryMode(false);
    setResetSent(false);
    setFormError(null);
  };

  const showBackupRecovery = () => {
    setForgotMode(true);
    setBackupRecoveryMode(true);
    setResetSent(false);
    setFormError(null);
  };

  const showEmailRecovery = () => {
    setBackupRecoveryMode(false);
    setFormError(null);
  };

  const showSignIn = () => {
    setForgotMode(false);
    setBackupRecoveryMode(false);
    setResetSent(false);
    setFormError(null);
  };

  return (
    <main className="login-page min-h-screen w-full max-w-full overflow-x-hidden bg-brand text-brand-foreground">
      <div className="login-gradient relative min-h-screen overflow-hidden">
        <div className="login-nav absolute inset-x-0 top-0 z-20 flex items-center justify-between px-5 py-4 sm:px-8 sm:py-7 lg:px-12">
          <Logo inverse href="/login" />
          <div className="flex shrink-0 items-center gap-2 sm:gap-4">
            <ThemeToggle inverse className="h-11 w-11 lg:h-9 lg:w-9" />
            <a
              href="/documentation"
              aria-label="Open documentation"
              title="Documentation"
              className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-brand-foreground/25 text-brand-foreground transition hover:bg-brand-foreground/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-foreground lg:hidden"
            >
              <BookOpen size={18} aria-hidden="true" />
            </a>
            <a
              href="/documentation"
              className="hidden whitespace-nowrap text-[11px] font-bold text-brand-foreground/75 underline decoration-brand-foreground/30 underline-offset-4 hover:text-brand-foreground lg:inline-flex lg:rounded-lg lg:border lg:border-border lg:bg-card lg:px-3 lg:py-2 lg:text-foreground lg:no-underline lg:hover:bg-muted lg:hover:text-foreground"
            >
              Documentation
            </a>
          </div>
        </div>

        <div className="grid min-h-screen w-full grid-flow-dense pt-[76px] lg:grid-cols-[1.1fr_0.9fr] lg:pt-0">
          <section className="order-2 lg:order-none">
            <div className="login-hero relative flex min-h-0 flex-col justify-start overflow-hidden px-5 py-14 sm:px-8 sm:py-16 lg:sticky lg:top-0 lg:min-h-screen lg:justify-center lg:px-12 lg:py-16">
              <div
                className="absolute inset-x-5 top-0 h-px bg-white/15 sm:inset-x-8 lg:top-24 lg:inset-x-12"
                aria-hidden="true"
              />
              <div className="relative z-10 max-w-[760px]">
                <h1 className="font-display max-w-2xl text-[clamp(2.7rem,4.25vw,4.5rem)] font-bold leading-[1.01] tracking-[-0.035em] text-brand-foreground">
                  Feedback that moves{" "}
                  <span className="text-accent">teaching forward.</span>
                </h1>
                <p className="login-copy mt-6 max-w-xl text-[14px] leading-7 text-brand-foreground/75 sm:text-[16px]">
                  A secure evaluation workspace for students to share thoughtful
                  feedback, faculty to understand patterns, and administrators
                  to improve the process.
                </p>
              </div>
              <div className="relative z-10 mt-10 grid max-w-3xl grid-flow-dense divide-y divide-brand-foreground/15 border-y border-brand-foreground/15 text-brand-foreground/70 sm:mt-14 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
                {[
                  ["Students", "Share thoughtful feedback."],
                  ["Faculty", "Read patterns with context."],
                  ["Administrators", "Keep every cycle on track."],
                ].map(([title, detail]) => (
                  <div
                    key={title}
                    className="group min-h-24 px-0 py-4 first:pt-4 sm:px-5 sm:py-2 sm:first:pl-0"
                  >
                    <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-accent">
                      {title}
                    </p>
                    <p className="mt-2 max-w-[15rem] text-[11px] leading-5 text-brand-foreground/60 transition duration-700 group-hover:text-brand-foreground">
                      {detail}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </section>

          <section className="login-panel relative order-1 flex items-start bg-card px-5 py-8 text-foreground sm:px-10 sm:py-12 lg:order-none lg:min-h-screen lg:items-center lg:border-l lg:border-border/70 lg:px-16 lg:py-16 xl:px-20">
            <motion.form
              id="sign-in-form"
              onSubmit={submit}
              className="login-form mx-auto w-full max-w-md scroll-mt-6"
              initial={{ opacity: 0, x: 14 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            >
              <h2 className="font-display text-[clamp(2.2rem,3.7vw,3.5rem)] font-bold leading-[1.04] tracking-[-0.035em] text-foreground">
                {forgotMode
                  ? "Reset your password."
                  : "Sign in to your workspace."}
              </h2>
              <p className="mt-4 max-w-sm text-[13px] leading-6 text-muted-foreground sm:mt-5">
                {forgotMode
                  ? backupRecoveryMode
                    ? "Enter your roster ID, the backup code you saved during setup, and a new password. If you lost the code, sign in with linked Google or contact an administrator."
                    : "Email accounts can request a reset link. Student and faculty accounts can reset with their saved backup code."
                  : "One secure space for student evaluations, faculty insights, and administrative review."}
              </p>

              <div className="mt-7 space-y-4 sm:mt-9 sm:space-y-5">
                <div>
                  <label
                    className="block text-[11px] font-extrabold text-foreground"
                    htmlFor={backupRecoveryMode ? "recovery-id" : "email"}
                  >
                    {backupRecoveryMode
                      ? "Student or faculty ID"
                      : forgotMode
                        ? "Email address"
                        : "Email address or roster ID"}
                  </label>
                  <input
                    id={backupRecoveryMode ? "recovery-id" : "email"}
                    type={forgotMode && !backupRecoveryMode ? "email" : "text"}
                    autoComplete={
                      backupRecoveryMode
                        ? "username"
                        : forgotMode
                          ? "email"
                          : "username"
                    }
                    required
                    value={backupRecoveryMode ? recoveryId : email}
                    onChange={event =>
                      backupRecoveryMode
                        ? setRecoveryId(event.target.value)
                        : setEmail(event.target.value)
                    }
                    className="mt-2 h-12 w-full rounded-lg border border-input bg-background px-3 text-[14px] text-foreground outline-none placeholder:text-subtle focus:border-brand focus:ring-2 focus:ring-info-muted"
                    placeholder={
                      backupRecoveryMode
                        ? "Student or faculty ID"
                        : forgotMode
                          ? "Email address"
                          : "Student ID, faculty ID, or email"
                    }
                  />
                </div>
                {backupRecoveryMode && (
                  <>
                    <div>
                      <label
                        className="block text-[11px] font-extrabold text-foreground"
                        htmlFor="backup-code"
                      >
                        Backup recovery code
                      </label>
                      <input
                        id="backup-code"
                        type="text"
                        autoComplete="one-time-code"
                        autoCapitalize="characters"
                        spellCheck={false}
                        required
                        value={backupCode}
                        onChange={event => setBackupCode(event.target.value)}
                        className="mt-2 h-12 w-full rounded-lg border border-input bg-background px-3 font-mono text-[14px] uppercase tracking-wider text-foreground outline-none focus:border-brand focus:ring-2 focus:ring-info-muted"
                        placeholder="XXXX-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX"
                      />
                    </div>
                    <div>
                      <label
                        className="block text-[11px] font-extrabold text-foreground"
                        htmlFor="recovery-new-password"
                      >
                        New password
                      </label>
                      <PasswordInput
                        id="recovery-new-password"
                        autoComplete="new-password"
                        minLength={8}
                        required
                        value={newPassword}
                        onChange={event => setNewPassword(event.target.value)}
                        className="mt-2 h-12 w-full rounded-lg border border-input bg-background px-3 text-[14px] text-foreground outline-none focus:border-brand focus:ring-2 focus:ring-info-muted"
                      />
                    </div>
                    <div>
                      <label
                        className="block text-[11px] font-extrabold text-foreground"
                        htmlFor="recovery-confirm-password"
                      >
                        Confirm new password
                      </label>
                      <PasswordInput
                        id="recovery-confirm-password"
                        autoComplete="new-password"
                        minLength={8}
                        required
                        value={passwordConfirmation}
                        onChange={event =>
                          setPasswordConfirmation(event.target.value)
                        }
                        className="mt-2 h-12 w-full rounded-lg border border-input bg-background px-3 text-[14px] text-foreground outline-none focus:border-brand focus:ring-2 focus:ring-info-muted"
                      />
                    </div>
                  </>
                )}
                {!forgotMode && (
                  <div>
                    <label
                      className="block text-[11px] font-extrabold text-foreground"
                      htmlFor="password"
                    >
                      Password
                    </label>
                    <PasswordInput
                      id="password"
                      autoComplete="current-password"
                      required
                      value={password}
                      onChange={event => setPassword(event.target.value)}
                      className="mt-2 h-12 w-full rounded-lg border border-input bg-background px-3 text-[14px] text-foreground outline-none placeholder:text-subtle focus:border-brand focus:ring-2 focus:ring-info-muted"
                    />
                  </div>
                )}
              </div>

              <div className="mt-4 min-h-20 space-y-4">
                {forgotMode && resetSent && (
                  <p
                    className="rounded-lg border border-success/40 bg-success-muted px-4 py-3 text-[12px] leading-5 text-success"
                    role="status"
                  >
                    If this email belongs to a configured account, a password
                    reset link is on its way.
                  </p>
                )}
                {(formError || error) && (
                  <p
                    role="alert"
                    className="rounded-lg border border-destructive/40 bg-destructive-muted px-4 py-3 text-[12px] leading-5 text-destructive"
                  >
                    {formError || error}
                  </p>
                )}
              </div>

              <Button
                type="submit"
                disabled={loading || resetSent}
                className="mt-6 h-12 w-full rounded-lg bg-[#1747cb] text-[14px] font-semibold text-white transition-colors hover:bg-[#1239a3] active:bg-[#102f86] focus-visible:ring-offset-2 focus-visible:ring-offset-card disabled:opacity-60"
              >
                {loading
                  ? backupRecoveryMode
                    ? "Resetting password…"
                    : forgotMode
                      ? "Sending reset link…"
                      : "Signing in…"
                  : backupRecoveryMode
                    ? "Reset password"
                    : forgotMode
                      ? "Send reset link"
                      : "Sign in"}
              </Button>
              {forgotMode && !resetSent && (
                <button
                  type="button"
                  onClick={
                    backupRecoveryMode ? showEmailRecovery : showBackupRecovery
                  }
                  className="mt-4 w-full text-center text-[12px] font-bold text-info underline decoration-info/35 underline-offset-4 hover:text-brand"
                >
                  {backupRecoveryMode
                    ? "Use email reset instead"
                    : "Use a backup code"}
                </button>
              )}
              {!forgotMode && (
                <Button
                  type="button"
                  variant="outline"
                  disabled={loading}
                  onClick={() => void signInWithGoogle()}
                  className="mt-3 h-12 w-full gap-3 rounded-lg border-[#747775] bg-white text-[14px] font-medium text-[#1f1f1f] shadow-none transition-colors hover:border-[#747775] hover:bg-[#f2f2f2] hover:text-[#1f1f1f] active:bg-[#e8e8e8] focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card dark:border-[#747775] dark:bg-white dark:hover:bg-[#f2f2f2] dark:hover:text-[#1f1f1f]"
                >
                  <GoogleIcon /> Continue with Google
                </Button>
              )}
              {!forgotMode && (
                <p className="mt-3 text-center text-[10px] leading-5 text-subtle">
                  Students signing in for the first time can use their student
                  ID as their initial password.
                </p>
              )}
              <a
                className="block mt-4 text-center text-sm underline"
                href="/activate"
              >
                Faculty setup or account recovery
              </a>
              <button
                type="button"
                onClick={forgotMode ? showSignIn : showForgotPassword}
                className="mt-4 w-full text-center text-[12px] font-bold text-info underline decoration-info/35 underline-offset-4 hover:text-brand"
              >
                {forgotMode ? "Return to sign in" : "Forgot your password?"}
              </button>
              <p className="mt-7 border-t border-border pt-5 text-[10px] leading-5 text-muted-foreground sm:mt-8">
                Access is role-based. Individual evaluation responses remain
                confidential and are only presented in aggregate.
              </p>
            </motion.form>
          </section>
        </div>
      </div>
    </main>
  );
}

export function BackupRecoveryCodePage({
  code,
  loading = false,
  onContinue,
}: {
  code: string;
  loading?: boolean;
  onContinue: () => void;
}) {
  const [copyStatus, setCopyStatus] = useState("Copy code");
  const [copyError, setCopyError] = useState<string | null>(null);

  const copyCode = async () => {
    setCopyError(null);
    try {
      await navigator.clipboard.writeText(code);
      setCopyStatus("Copied");
    } catch {
      setCopyError(
        "Copy was unavailable. Select the code and copy it manually."
      );
    }
  };

  return (
    <div className="min-h-screen bg-primary p-4 text-primary-foreground sm:p-8">
      <div className="mx-auto flex min-h-[calc(100vh-32px)] max-w-xl flex-col justify-center bg-background p-6 text-foreground shadow-[0_24px_80px_rgba(0,0,0,0.2)] sm:min-h-[calc(100vh-64px)] sm:p-10">
        <div className="flex items-center justify-between gap-4">
          <Logo href="/login" />
          <ThemeToggle />
        </div>
        <section className="mt-10 border-t-4 border-accent bg-card p-6 shadow-[0_18px_40px_rgba(32,61,64,0.08)] sm:p-8">
          <h1 className="font-display text-[29px]">Save your backup code</h1>
          <p className="mt-3 text-[13px] leading-6 text-muted-foreground">
            Keep this code somewhere private. It can reset your password once.
            When you use it, you will be given a replacement code.
          </p>
          <code className="mt-6 block break-all rounded-lg border border-border bg-background px-4 py-4 text-center font-mono text-[15px] font-bold tracking-wider">
            {code}
          </code>
          {copyError && (
            <p className="mt-3 text-[12px] text-destructive" role="alert">
              {copyError}
            </p>
          )}
          <Button
            type="button"
            variant="outline"
            onClick={() => void copyCode()}
            className="mt-4 h-11 w-full"
          >
            {copyStatus}
          </Button>
          <Button
            type="button"
            onClick={onContinue}
            disabled={loading}
            className="mt-3 h-11 w-full"
          >
            I saved my code — continue to sign in
          </Button>
        </section>
      </div>
    </div>
  );
}

export function ResetPasswordPage() {
  const { updatePassword, loading, error, mustChangePassword } = useAuth();
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [updated, setUpdated] = useState(false);

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);
    if (password.length < 8) {
      setFormError("Use a password with at least 8 characters.");
      return;
    }
    if (password !== confirmation) {
      setFormError("Passwords do not match.");
      return;
    }
    try {
      const result = await updatePassword(password);
      if (result.signInRequired && !result.recoveryCode) setUpdated(true);
    } catch (cause) {
      setFormError(
        cause instanceof Error ? cause.message : "Password update failed"
      );
    }
  };

  return (
    <div className="min-h-screen bg-primary p-4 text-primary-foreground sm:p-8">
      <div className="mx-auto flex min-h-[calc(100vh-32px)] max-w-xl flex-col justify-center bg-background p-6 text-foreground shadow-[0_24px_80px_rgba(0,0,0,0.2)] sm:min-h-[calc(100vh-64px)] sm:p-10">
        <div className="flex items-center justify-between gap-4">
          <Logo href="/login" />
          <ThemeToggle />
        </div>
        <div className="mt-10 border-t-4 border-accent bg-card p-6 shadow-[0_18px_40px_rgba(32,61,64,0.08)] sm:p-8">
          <h1 className="font-display text-[29px]">
            {mustChangePassword
              ? "Finish setting up your password"
              : "Choose a new password"}
          </h1>
          {updated ? (
            <>
              <p className="mt-3 text-[13px] leading-6 text-muted-foreground">
                Your password has been updated. Sign in again to continue.
              </p>
              <a
                href="/login"
                className="mt-6 inline-flex h-11 w-full items-center justify-center bg-primary text-[12px] font-extrabold text-primary-foreground hover:bg-primary/90"
              >
                Return to sign in
              </a>
            </>
          ) : (
            <form onSubmit={submit}>
              <p className="mt-3 text-[13px] leading-6 text-muted-foreground">
                {mustChangePassword
                  ? "Choose a personal password before continuing."
                  : "Set a new password for your faculty evaluation account."}
              </p>
              <label
                className="mt-7 block text-[11px] font-bold text-muted-foreground"
                htmlFor="new-password"
              >
                New password
              </label>
              <PasswordInput
                id="new-password"
                autoComplete="new-password"
                required
                minLength={8}
                value={password}
                onChange={event => setPassword(event.target.value)}
                className="mt-2 h-11 w-full border border-border bg-background px-3 text-[13px] outline-none focus:border-info focus:ring-2 focus:ring-info-muted"
              />
              <label
                className="mt-5 block text-[11px] font-bold text-muted-foreground"
                htmlFor="confirm-password"
              >
                Confirm new password
              </label>
              <PasswordInput
                id="confirm-password"
                autoComplete="new-password"
                required
                minLength={8}
                value={confirmation}
                onChange={event => setConfirmation(event.target.value)}
                className="mt-2 h-11 w-full border border-border bg-background px-3 text-[13px] outline-none focus:border-info focus:ring-2 focus:ring-info-muted"
              />
              {(formError || error) && (
                <p
                  role="alert"
                  className="mt-4 rounded-lg border border-destructive/40 bg-destructive-muted px-3 py-2 text-[11px] font-semibold text-destructive"
                >
                  {formError || error}
                </p>
              )}
              <Button
                type="submit"
                disabled={loading}
                className="mt-6 h-11 w-full bg-primary text-[12px] font-extrabold text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
              >
                {loading ? "Updating password…" : "Update password"}
              </Button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
