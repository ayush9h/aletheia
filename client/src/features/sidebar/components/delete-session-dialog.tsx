"use client";

import { useState } from "react";
import { Trans, useT } from "next-i18next/client";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { Session } from "@/types/user-message";

type DeleteSessionDialogProps = {
  session: Session | null;
  onOpenChange: (open: boolean) => void;
  onConfirm: (sessionId: number) => void | Promise<void>;
};

// Confirms a chat deletion before calling the API
export function DeleteSessionDialog({ session, onOpenChange, onConfirm }: DeleteSessionDialogProps) {
  const { t } = useT("sidebar");
  const [isDeleting, setIsDeleting] = useState(false);

  const handleConfirm = async () => {
    if (!session || isDeleting) return;

    setIsDeleting(true);
    try {
      await onConfirm(session.session_id);
      onOpenChange(false);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <Dialog open={session !== null} onOpenChange={(open) => !isDeleting && onOpenChange(open)}>
      <DialogContent
        showCloseButton={false}
        className="font-paragraph max-w-sm dark:border-stone-700 dark:bg-stone-900"
      >
        <DialogHeader>
          <DialogTitle className="text-stone-950 dark:text-stone-100">{t("delete.title")}</DialogTitle>
          <DialogDescription className="text-stone-500 dark:text-stone-400">
            <Trans
              t={t}
              i18nKey="delete.description"
              values={{ title: session?.session_title || t("newChat") }}
              components={{
                b: <span className="font-medium text-stone-800 dark:text-stone-200" />,
              }}
            />
          </DialogDescription>
        </DialogHeader>

        <DialogFooter>
          <DialogClose asChild>
            <Button
              variant="outline"
              disabled={isDeleting}
              className="cursor-pointer dark:border-stone-700 dark:bg-stone-800 dark:text-stone-200 dark:hover:bg-stone-700"
            >
              {t("common:cancel")}
            </Button>
          </DialogClose>
          <Button
            variant="destructive"
            onClick={handleConfirm}
            disabled={isDeleting}
            className="cursor-pointer"
          >
            {isDeleting ? t("delete.deleting") : t("item.delete")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
