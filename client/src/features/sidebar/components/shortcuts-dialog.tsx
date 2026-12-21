"use client";

import { Keyboard } from "lucide-react";
import { useT } from "next-i18next/client";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

// Labels are i18n keys under "shortcuts" in the sidebar namespace. Keep in sync with the keydown handlers in sidebar, chat-app, account-menu, theme-shortcuts and session-item
const SHORTCUT_GROUPS = [
  {
    title: "general",
    items: [
      { label: "searchChats", keys: ["Ctrl", "K"] },
      { label: "newChat", keys: ["Ctrl", "Shift", "O"] },
      { label: "toggleSidebar", keys: ["Ctrl", "B"] },
      { label: "ghostMode", keys: ["Ctrl", "Shift", "G"] },
      { label: "connectors", keys: ["Ctrl", "Shift", "X"] },
      { label: "finance", keys: ["Ctrl", "Shift", "F"] },
      { label: "settings", keys: ["Ctrl", "Shift", ","] },
      { label: "title", keys: ["Ctrl", "/"] },
    ],
  },
  {
    title: "theme",
    items: [
      { label: "darkMode", keys: ["Ctrl", "Shift", "D"] },
      { label: "lightMode", keys: ["Ctrl", "Shift", "L"] },
    ],
  },
  {
    title: "chatOptions",
    items: [
      { label: "pin", keys: ["P"] },
      { label: "rename", keys: ["R"] },
      { label: "delete", keys: ["D"] },
    ],
  },
];

type ShortcutsDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export default function ShortcutsDialog({
  open,
  onOpenChange,
}: ShortcutsDialogProps) {
  const { t } = useT("sidebar", { keyPrefix: "shortcuts" });
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="font-paragraph max-h-[88dvh] w-[calc(100%-1rem)] max-w-lg overflow-hidden rounded-2xl border-stone-200 bg-white p-0 text-stone-900 shadow-2xl shadow-stone-900/10 dark:border-stone-700/50 dark:bg-stone-900 dark:text-stone-100 dark:shadow-black/50 sm:w-[calc(100%-2rem)]">
        <div className="flex max-h-[88dvh] min-h-0 flex-col">
          <DialogHeader className="dark:bg-stone-950 shrink-0 space-y-0 border-b border-stone-200 bg-stone-50 px-5 py-5 pr-14 dark:border-stone-700/50 sm:px-7">
            <div className="flex items-center gap-3.5">
              <span className="size-10 flex shrink-0 items-center justify-center rounded-xl border border-stone-200 bg-stone-100 text-stone-700 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-200">
                <Keyboard className="size-5" aria-hidden />
              </span>
              <div className="min-w-0 text-left">
                <DialogTitle className="text-base font-semibold">
                  {t("title")}
                </DialogTitle>
                <DialogDescription className="text-sm text-stone-500 dark:text-stone-400">
                  {t("macHint")}
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-5 py-5 sm:px-7">
            {SHORTCUT_GROUPS.map((group) => (
              <section key={group.title}>
                <h3 className="mb-2 text-xs font-medium uppercase tracking-wide text-stone-500 dark:text-stone-400">
                  {t(group.title)}
                </h3>
                <ul className="divide-y divide-stone-100 dark:divide-stone-800">
                  {group.items.map((item) => (
                    <li
                      key={item.label}
                      className="flex items-center justify-between py-2 text-sm"
                    >
                      <span className="text-stone-700 dark:text-stone-200">
                        {t(item.label)}
                      </span>
                      <span className="flex gap-1">
                        {item.keys.map((key) => (
                          <kbd
                            key={key}
                            className="min-w-6 rounded-md border border-stone-200 bg-stone-50 px-1.5 py-0.5 text-center font-paragraph text-xs text-stone-600 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-300"
                          >
                            {key}
                          </kbd>
                        ))}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
