"use client";

import { useState, type Dispatch } from "react";

import { deleteUserChatsAll } from "@/lib/api/user-data";
import type { ChatAction } from "@/features/chat/types/chat-action";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { LEGAL_LINKS } from "@/features/legal/constants/legal-links";
import {
  SettingRow,
  SettingSection,
  SettingsHeader,
} from "@/features/settings/components/settings-layout";

import { ConsentDialogLink } from "c15t/next";
import { toast } from "sonner";
import { useT } from "next-i18next/client";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
type DataControlsProps = {
  userId: string;
  dispatch: Dispatch<ChatAction>;
};

const ROW_BUTTON =
  "h-9 w-fit shrink-0 cursor-pointer whitespace-nowrap rounded-lg px-4 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-60";

export default function DataControls({
  userId,
  dispatch,
}: DataControlsProps) {
  const { t } = useT("settings", { keyPrefix: "dataControls" });
  const [isDeletingChats, setIsDeletingChats] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const handleDeleteAll = async () => {
    if (isDeletingChats) return;

    setIsDeletingChats(true);

    try {
      await deleteUserChatsAll(userId);

      dispatch({ type: "SET_SESSIONS", payload: [] });
      dispatch({ type: "SET_MESSAGES", payload: [] });
      dispatch({ type: "SET_SELECTED_SESSION", payload: null });
      setConfirmOpen(false);
      toast.success(t("deleted"));
    } catch (error) {
      console.error("Failed to delete all chats:", error);
      toast.error(t("deleteFailed"));
    } finally {
      setIsDeletingChats(false);
    }
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <SettingsHeader
        title={t("title")}
        description={t("description")}
      />

      <div className="min-h-0 flex-1 overflow-y-auto">
        <SettingSection title={t("privacy")}>
          <SettingRow
            title={t("privacySettings")}
            description={t("privacyHint")}
          >
            <ConsentDialogLink asChild>
              <button
                type="button"
                className={`${ROW_BUTTON} border border-stone-200 text-stone-700 hover:bg-stone-50 dark:border-stone-700/60 dark:text-stone-200 dark:hover:bg-stone-800`}
              >
                {t("modify")}
              </button>
            </ConsentDialogLink>
          </SettingRow>

          <SettingRow
            title={t("legal")}
            description={t("legalHint")}
          >
            <div className="flex shrink-0 flex-col gap-1 text-sm sm:items-end">
              {LEGAL_LINKS.map(({ href }) => (
                <Link
                  key={href}
                  href={href}
                  target="_blank"
                  className="whitespace-nowrap text-brand-600 underline decoration-current/40 underline-offset-2 hover:decoration-current dark:text-brand-400"
                >
                  {t(`links.${href.slice(1)}`)}
                </Link>
              ))}
            </div>
          </SettingRow>
        </SettingSection>

        <SettingSection title={t("danger")}>
          <SettingRow
            title={t("deleteAll")}
            description={t("deleteAllHint")}
          >
            <Button
              onClick={() => setConfirmOpen(true)}
              disabled={isDeletingChats}
              className={`${ROW_BUTTON} border border-red-200 bg-white text-red-600 hover:bg-red-50 dark:border-red-900/60 dark:bg-transparent dark:text-red-400 dark:hover:bg-red-950/40`}
            >
              {t("deleteAllButton")}
            </Button>
          </SettingRow>

          <Dialog open={confirmOpen} onOpenChange={(open) => !isDeletingChats && setConfirmOpen(open)}>
            <DialogContent
              showCloseButton={false}
              className="font-paragraph max-w-sm dark:border-stone-700 dark:bg-stone-900"
            >
              <DialogHeader>
                <DialogTitle className="text-stone-950 dark:text-stone-100">{t("confirmTitle")}</DialogTitle>
                <DialogDescription className="text-stone-500 dark:text-stone-400">
                  {t("confirmDescription")}
                </DialogDescription>
              </DialogHeader>

              <DialogFooter>
                <DialogClose asChild>
                  <Button
                    variant="outline"
                    disabled={isDeletingChats}
                    className="cursor-pointer dark:border-stone-700 dark:bg-stone-800 dark:text-stone-200 dark:hover:bg-stone-700"
                  >
                    {t("common:cancel")}
                  </Button>
                </DialogClose>
                <Button
                  variant="destructive"
                  onClick={handleDeleteAll}
                  disabled={isDeletingChats}
                  className="cursor-pointer"
                >
                  {isDeletingChats ? t("deleting") : t("deleteAll")}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </SettingSection>
      </div>
    </div>
  );
}
