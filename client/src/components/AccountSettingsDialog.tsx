import { useEffect, useState } from "react";
import { Check, LockKeyhole, Moon, Sun, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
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
  const { session, profile, refreshProfile } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [fullName, setFullName] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) setFullName(profile?.full_name ?? "");
  }, [open, profile?.full_name]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !saving) onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open, onClose, saving]);

  if (!open || !profile) return null;

  const trimmedName = fullName.trim();
  const canSave = trimmedName.length >= 2 && trimmedName.length <= 120;
  const roleLabel =
    profile.role.charAt(0).toUpperCase() + profile.role.slice(1);

  const save = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!canSave || saving) return;
    setSaving(true);
    try {
      await api("/auth/profile", {
        method: "PATCH",
        body: JSON.stringify({ fullName: trimmedName }),
      });
      await refreshProfile();
      toast.success("Account details updated");
      onClose();
    } catch (cause) {
      toast.error(
        cause instanceof Error
          ? cause.message
          : "Your changes could not be saved"
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-[#163b5c]/35 px-4 py-8 backdrop-blur-[2px] sm:items-center"
      role="presentation"
      onMouseDown={event => {
        if (event.target === event.currentTarget && !saving) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="account-settings-title"
        className="w-full max-w-[520px] border border-[#d9e1e8] bg-[#f8fafc] text-[#163b5c] shadow-[0_28px_80px_rgba(15,54,91,0.22)]"
      >
        <div className="flex items-start justify-between border-b border-[#d9e1e8] px-6 py-5 sm:px-7">
          <div>
            <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#2c9992]">
              Your account
            </p>
            <h2
              id="account-settings-title"
              className="mt-2 font-display text-[28px] leading-none tracking-[-0.02em]"
            >
              Account settings
            </h2>
            <p className="mt-2 max-w-sm text-[12px] leading-5 text-[#70817f]">
              Keep your name and workspace preferences up to date.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label="Close account settings"
            className="rounded-[8px] p-2 text-[#899794] transition hover:bg-[#edf2f6] hover:text-[#163b5c] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4f82a8] disabled:opacity-50"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={save}>
          <div className="space-y-6 px-6 py-6 sm:px-7">
            <div>
              <label
                htmlFor="account-full-name"
                className="text-[11px] font-bold text-[#526664]"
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
                className="mt-2 h-11 w-full border border-[#c9d6df] bg-white px-3 text-[13px] outline-none transition focus:border-[#4f82a8] focus:ring-2 focus:ring-[#dce8f2]"
              />
              <p className="mt-2 text-[10px] text-[#899794]">
                This name appears in your portal navigation and account menu.
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <p className="text-[11px] font-bold text-[#526664]">
                  Email address
                </p>
                <div className="mt-2 flex h-11 items-center gap-2 border border-[#d9e1e8] bg-[#edf2f6] px-3 text-[12px] text-[#6e807d]">
                  <LockKeyhole size={14} />
                  <span className="truncate">{session?.user.email ?? "—"}</span>
                </div>
              </div>
              <div>
                <p className="text-[11px] font-bold text-[#526664]">
                  Workspace role
                </p>
                <div className="mt-2 flex h-11 items-center border border-[#d9e1e8] bg-[#edf2f6] px-3 text-[12px] font-bold text-[#526664]">
                  {roleLabel}
                </div>
              </div>
            </div>

            <div className="border-t border-[#e2e9ee] pt-5">
              <p className="text-[11px] font-bold text-[#526664]">Appearance</p>
              <button
                type="button"
                onClick={() => toggleTheme?.()}
                disabled={!toggleTheme}
                className="mt-3 flex w-full items-center justify-between border border-[#d9e1e8] bg-white px-3.5 py-3 text-left transition hover:border-[#9fb7c9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4f82a8] disabled:cursor-not-allowed disabled:opacity-60"
              >
                <span className="flex items-center gap-3">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#edf2f6] text-[#163b5c]">
                    {theme === "dark" ? <Sun size={15} /> : <Moon size={15} />}
                  </span>
                  <span>
                    <span className="block text-[12px] font-bold text-[#163b5c]">
                      {theme === "dark" ? "Dark mode" : "Light mode"}
                    </span>
                    <span className="mt-0.5 block text-[10px] text-[#899794]">
                      Use the {theme === "dark" ? "light" : "dark"} theme
                    </span>
                  </span>
                </span>
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#2c9992]">
                  Change
                </span>
              </button>
            </div>

            <p className="border-l-2 border-[#d2ad45] bg-[#fffaf0] px-3 py-2.5 text-[10px] leading-5 text-[#75633b]">
              Evaluation responses remain confidential. Your account details do
              not change how submitted evaluations are reported.
            </p>
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-[#d9e1e8] bg-white px-6 py-4 sm:px-7">
            <Button
              type="button"
              variant="ghost"
              onClick={onClose}
              disabled={saving}
              className="h-10 rounded-[8px] px-4 text-[11px] font-extrabold text-[#70817f] hover:bg-[#edf2f6]"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={!canSave || saving}
              className="h-10 rounded-[8px] bg-[#163b5c] px-4 text-[11px] font-extrabold text-white hover:bg-[#234e73]"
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
        </form>
      </section>
    </div>
  );
}
