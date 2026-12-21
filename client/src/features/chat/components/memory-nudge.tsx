"use client";

import { Dispatch, useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { Brain, X } from "lucide-react";
import { toast } from "sonner";
import { useT } from "next-i18next/client";

import { useSaveUserPreferences } from "@/features/settings/hooks/useUserPref";
import type { ChatAction } from "@/features/chat/types/chat-action";
import type { UserPrefProps } from "@/types/user-pref";

const DISMISS_KEY = "aletheia-memory-nudge-dismissed";

type MemoryNudgeProps = {
  userPref: UserPrefProps;
  dispatch: Dispatch<ChatAction>;
};

// Shown on an empty chat while memory is off; flips the same setting as Settings → Personalization
export default function MemoryNudge({ userPref, dispatch }: MemoryNudgeProps) {
  const { data: session } = useSession();
  const { t } = useT("chat");
  const { savePreferences } = useSaveUserPreferences();
  const [dismissed, setDismissed] = useState(true);
  const [saving, setSaving] = useState(false);

  // Read after mount so server and client render the same markup
  useEffect(() => {
    setDismissed(localStorage.getItem(DISMISS_KEY) === "1");
  }, []);

  if (dismissed || userPref.memoryEnabled) {
    return null;
  }

  const dismiss = () => {
    localStorage.setItem(DISMISS_KEY, "1");
    setDismissed(true);
  };

  const turnOn = async () => {
    const userId = session?.user?.id;
    if (!userId) return;

    const next = { ...userPref, memoryEnabled: true };
    setSaving(true);
    try {
      await savePreferences(userId, next);
      dispatch({ type: "SET_USER_PREF", payload: next });
      toast.success(t("memory.turnedOn"));
    } catch {
      toast.error(t("memory.failed"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="font-paragraph mx-auto mt-3 flex max-w-md items-center gap-2 rounded-full border border-stone-200 bg-white/70 py-1 pl-3 pr-1 text-left text-xs text-stone-600 dark:border-stone-700/60 dark:bg-stone-900/60 dark:text-stone-300">
      <Brain
        aria-hidden="true"
        className="size-3.5 text-brand-600 dark:text-brand-400 shrink-0"
      />

      <span className="min-w-0 flex-1">
        {t("memory.prompt")}
      </span>

      <button
        type="button"
        onClick={turnOn}
        disabled={saving}
        className="text-brand-700 hover:bg-brand-100 dark:text-brand-400 dark:hover:bg-brand-950/50 shrink-0 cursor-pointer rounded-full px-2.5 py-1 font-medium transition-colors disabled:cursor-wait disabled:opacity-60"
      >
        {t("memory.turnOn")}
      </button>

      <button
        type="button"
        onClick={dismiss}
        aria-label={t("memory.dismiss")}
        className="size-6 relative flex shrink-0 cursor-pointer items-center justify-center rounded-full text-stone-400 transition-colors after:absolute after:-inset-2.5 hover:bg-stone-100 hover:text-stone-600 dark:text-stone-500 dark:hover:bg-stone-800 dark:hover:text-stone-300"
      >
        <X className="size-3.5" />
      </button>
    </div>
  );
}
