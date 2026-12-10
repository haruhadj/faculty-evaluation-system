import { useEffect, useState } from "react";
import { Check, Link2, LockKeyhole, Moon, Sun, Unlink, X } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { PasswordInput } from "@/components/PasswordInput";
import { useAuth } from "@/hooks/useAuth";
import { api } from "@/lib/api";
import { useTheme } from "@/contexts/ThemeContext";

type AccountSettingsDialogProps = {
  open: boolean;
  onClose: () => void;
};

export function AccountSettingsDialog({
  open,
  onClose,
}: AccountSettingsDialogProps) {
  const {
    session,
    profile,
    refreshProfile,
    updatePassword,
    googleIdentity,
    linkGoogleIdentity,
    unlinkGoogleIdentity,
  } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [fullName, setFullName] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [passwordConfirmation, setPasswordConfirmation] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [changingGoogleIdentity, setChangingGoogleIdentity] = useState(false);

  useEffect(() => {
    if (open) {
      setFullName(profile?.full_name ?? "");
      setNewPassword("");
      setPasswordConfirmation("");
      setFormError(null);
    }
  }, [open, profile?.full_name]);

  if (!open || !profile) return null;

  const isRosterAccount =
    session?.user.email?.endsWith("@accounts.invalid") ?? false;
  const busy = saving || changingGoogleIdentity;
  const trimmedName = fullName.trim();
  const hasPasswordChange =
    newPassword.length > 0 || passwordConfirmation.length > 0;
  const passwordIsValid =
    !hasPasswordChange ||
    (newPassword.length >= 8 && newPassword === passwordConfirmation);
  const canSave =
    trimmedName.length >= 2 && trimmedName.length <= 120 && passwordIsValid;
  const roleLabel =
    profile.role.charAt(0).toUpperCase() + profile.role.slice(1);

  const save = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!canSave || busy) return;
    setFormError(null);
    setSaving(true);
    try {
      await api("/auth/profile", {
        method: "PATCH",
        body: JSON.stringify({ fullName: trimmedName }),
      });
      if (hasPasswordChange) {
        await updatePassword(newPassword);
      } else {
        await refreshProfile();
      }
      toast.success(
        hasPasswordChange
          ? "Password updated. Sign in again to continue."
          : "Account details updated"
      );
      onClose();
    } catch (cause) {
      setFormError(
        cause instanceof Error
          ? cause.message
          : "Your changes could not be saved"
      );
      toast.error(
        cause instanceof Error
          ? cause.message
          : "Your changes could not be saved"
      );
    } finally {
      setSaving(false);
    }
  };

  const changeGoogleIdentity = async () => {
    setFormError(null);
    setChangingGoogleIdentity(true);
    try {
      if (googleIdentity) {
        await unlinkGoogleIdentity();
        toast.success("Google account disconnected");
      } else {
        await linkGoogleIdentity();
      }
    } catch (cause) {
      const message =
        cause instanceof Error
          ? cause.message
          : "Google account settings could not be updated";
      setFormError(message);
      toast.error(message);
    } finally {
      setChangingGoogleIdentity(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={value => {
        if (!value && !busy) onClose();
      }}
    >
      <DialogContent
        showCloseButton={false}
        className="max-h-[90dvh] gap-0 overflow-y-auto rounded-xl bg-card p-0 text-card-foreground sm:max-w-[520px]"
        onCloseAutoFocus={event => {
          event.preventDefault();
          document.getElementById("account-menu-trigger")?.focus();
        }}
      >
        <div className="flex items-start justify-between border-b border-border px-6 py-5 sm:px-7">
          <div>
            <DialogTitle className="font-display text-[28px] leading-none tracking-[-0.02em]">
              Account settings
            </DialogTitle>
            <DialogDescription className="mt-2 max-w-sm text-[12px] leading-5 text-muted-foreground">
              Keep your name and workspace preferences up to date.
            </DialogDescription>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            aria-label="Close account settings"
            className="rounded-[8px] p-2 text-subtle transition hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-info disabled:opacity-50"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={save}>
          <fieldset disabled={busy}>
            <div className="space-y-6 px-6 py-6 sm:px-7">
              <div>
                <label
                  htmlFor="account-full-name"
                  className="text-[11px] font-bold text-muted-foreground"
                >
                  Full name
                </label>
                <input
                  id="account-full-name"
                  name="fullName"
                  value={fullName}
                  onChange={event => setFullName(event.target.value)}
                  autoFocus
                  autoComplete="name"
                  maxLength={120}
                  className="mt-2 h-11 w-full rounded-lg border border-input bg-background px-3 text-[13px] outline-none transition focus:border-info focus:ring-2 focus:ring-info-muted"
                />
                <p className="mt-2 text-[10px] text-subtle">
                  This name appears in your portal navigation and account menu.
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                {!isRosterAccount && (
                  <div>
                    <p className="text-[11px] font-bold text-muted-foreground">
                      Email address
                    </p>
                    <div className="mt-2 flex h-11 items-center gap-2 rounded-lg border border-border bg-muted px-3 text-[12px] text-muted-foreground">
                      <LockKeyhole size={14} />
                      <span className="truncate">
                        {session?.user.email ?? "—"}
                      </span>
                    </div>
                  </div>
                )}
                <div>
                  <p className="text-[11px] font-bold text-muted-foreground">
                    Workspace role
                  </p>
                  <div className="mt-2 flex h-11 items-center rounded-lg border border-border bg-muted px-3 text-[12px] font-bold text-muted-foreground">
                    {roleLabel}
                  </div>
                </div>
              </div>

              <div className="border-t border-border pt-5">
                <p className="text-[11px] font-bold text-muted-foreground">
                  Change password
                </p>
                <p className="mt-1 text-[10px] leading-5 text-subtle">
                  Use at least 8 characters. Leave both fields empty to keep
                  your current password.
                </p>
                <div className="mt-3 grid gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="account-new-password"
                      className="text-[11px] font-bold text-muted-foreground"
                    >
                      New password
                    </label>
                    <PasswordInput
                      id="account-new-password"
                      autoComplete="new-password"
                      minLength={8}
                      value={newPassword}
                      onChange={event => setNewPassword(event.target.value)}
                      className="mt-2 h-11 w-full rounded-lg border border-input bg-background px-3 text-[13px] outline-none focus:border-info focus:ring-2 focus:ring-info-muted"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="account-confirm-password"
                      className="text-[11px] font-bold text-muted-foreground"
                    >
                      Confirm password
                    </label>
                    <PasswordInput
                      id="account-confirm-password"
                      autoComplete="new-password"
                      minLength={8}
                      value={passwordConfirmation}
                      onChange={event =>
                        setPasswordConfirmation(event.target.value)
                      }
                      className="mt-2 h-11 w-full rounded-lg border border-input bg-background px-3 text-[13px] outline-none focus:border-info focus:ring-2 focus:ring-info-muted"
                    />
                  </div>
                </div>
                {hasPasswordChange && !passwordIsValid && (
                  <p className="mt-2 text-[10px] font-semibold text-destructive">
                    Passwords must match and contain at least 8 characters.
                  </p>
                )}
              </div>

              <div className="border-t border-border pt-5">
                <p className="text-[11px] font-bold text-muted-foreground">
                  Connected accounts
                </p>
                <p className="mt-1 text-[10px] leading-5 text-subtle">
                  Your password sign-in stays available even when Google is
                  connected.
                </p>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-background px-3.5 py-3">
                  <div className="min-w-0">
                    <p className="text-[12px] font-bold text-foreground">
                      Google
                    </p>
                    <p className="truncate text-[10px] text-subtle">
                      {googleIdentity?.email
                        ? googleIdentity.email
                        : "Not connected"}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={saving || changingGoogleIdentity}
                    onClick={() => void changeGoogleIdentity()}
                    className="h-9 shrink-0 px-3 text-[10px] font-extrabold"
                  >
                    {changingGoogleIdentity ? (
                      "Updating…"
                    ) : googleIdentity ? (
                      <>
                        <Unlink size={13} /> Disconnect
                      </>
                    ) : (
                      <>
                        <Link2 size={13} /> Connect Google
                      </>
                    )}
                  </Button>
                </div>
              </div>

              <div className="border-t border-border pt-5">
                <p className="text-[11px] font-bold text-muted-foreground">
                  Appearance
                </p>
                <button
                  type="button"
                  onClick={() => toggleTheme?.()}
                  disabled={!toggleTheme}
                  className="mt-3 flex w-full items-center justify-between rounded-lg border border-border bg-background px-3.5 py-3 text-left transition hover:border-info/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-info disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <span className="flex items-center gap-3">
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-muted text-foreground">
                      {theme === "dark" ? (
                        <Sun size={15} />
                      ) : (
                        <Moon size={15} />
                      )}
                    </span>
                    <span>
                      <span className="block text-[12px] font-bold text-foreground">
                        {theme === "dark" ? "Dark mode" : "Light mode"}
                      </span>
                      <span className="mt-0.5 block text-[10px] text-subtle">
                        Use the {theme === "dark" ? "light" : "dark"} theme
                      </span>
                    </span>
                  </span>
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-success">
                    Change
                  </span>
                </button>
              </div>

              {formError && (
                <p
                  role="alert"
                  className="rounded-lg border border-destructive/40 bg-destructive-muted px-3 py-2.5 text-[10px] leading-5 text-destructive"
                >
                  {formError}
                </p>
              )}
              <p className="rounded-lg border border-border bg-warning-muted px-3 py-2.5 text-[10px] leading-5 text-warning-foreground">
                Evaluation responses remain confidential. Your account details
                do not change how submitted evaluations are reported.
              </p>
            </div>

            <div className="flex items-center justify-end gap-3 border-t border-border bg-card px-6 py-4 sm:px-7">
              <Button
                type="button"
                variant="ghost"
                onClick={onClose}
                disabled={busy}
                className="h-10 rounded-[8px] px-4 text-[11px] font-extrabold text-muted-foreground hover:bg-muted"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={!canSave || busy}
                className="h-10 rounded-[8px] bg-primary px-4 text-[11px] font-extrabold text-primary-foreground hover:bg-primary/90"
              >
                {saving ? (
                  "Saving…"
                ) : (
                  <>
                    <Check size={14} /> Save changes
                  </>
                )}
              </Button>
            </div>
          </fieldset>
        </form>
      </DialogContent>
    </Dialog>
  );
}
