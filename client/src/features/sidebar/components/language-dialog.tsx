"use client";

import { useMemo, useState, useTransition } from "react";
import type { KeyboardEvent } from "react";
import { Check, Languages, LoaderCircle } from "lucide-react";
import { useChangeLanguage, useT } from "next-i18next/client";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { LANGUAGES } from "@/lib/i18n/config";

type LanguageDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

const STEP: Record<string, number> = {
  ArrowDown: 1,
  ArrowRight: 1,
  ArrowUp: -1,
  ArrowLeft: -1,
};

export default function LanguageDialog({
  open,
  onOpenChange,
}: LanguageDialogProps) {
  const { t, i18n } = useT("sidebar");
  const changeLanguage = useChangeLanguage();
  const [isPending, startTransition] = useTransition();
  const [picked, setPicked] = useState<string | null>(null);
  const current = i18n.resolvedLanguage;

  // Each language's name in the UI language, so "Deutsch" also reads "German"
  const names = useMemo(
    () => new Intl.DisplayNames([current ?? "en"], { type: "language" }),
    [current],
  );

  const pick = (code: string) => {
    if (code === current) return onOpenChange(false);
    setPicked(code);
    // A language not loaded yet needs a server refresh; stay open until it lands
    startTransition(async () => {
      await changeLanguage(code);
      startTransition(() => onOpenChange(false));
    });
  };

  // Radio group pattern: arrows move between options, Tab leaves the group
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = STEP[event.key];
    if (!step && event.key !== "Home" && event.key !== "End") return;
    event.preventDefault();
    const radios = [
      ...event.currentTarget.querySelectorAll<HTMLButtonElement>(
        "[role=radio]:not(:disabled)",
      ),
    ];
    const at = radios.indexOf(document.activeElement as HTMLButtonElement);
    const next =
      event.key === "Home"
        ? 0
        : event.key === "End"
          ? radios.length - 1
          : (at + step + radios.length) % radios.length;
    radios[next]?.focus();
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => !isPending && onOpenChange(next)}
    >
      <DialogContent
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          (event.currentTarget as HTMLElement)
            .querySelector<HTMLButtonElement>("[aria-checked=true]")
            ?.focus();
        }}
        className="font-paragraph w-[calc(100%-1rem)] max-w-md overflow-hidden rounded-2xl border-stone-200 bg-white p-0 text-stone-900 shadow-2xl shadow-stone-900/10 dark:border-stone-700/50 dark:bg-stone-900 dark:text-stone-100 dark:shadow-black/50 sm:w-[calc(100%-2rem)]"
      >
        <DialogHeader className="dark:bg-stone-950 space-y-0 border-b border-stone-200 bg-stone-50 px-5 py-5 pr-14 dark:border-stone-700/50">
          <div className="flex items-center gap-3.5">
            <span className="size-10 flex shrink-0 items-center justify-center rounded-xl border border-stone-200 bg-stone-100 text-stone-700 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-200">
              <Languages className="size-5" aria-hidden />
            </span>
            <div className="min-w-0 text-left">
              <DialogTitle className="text-base font-semibold">
                {t("account.language")}
              </DialogTitle>
              <DialogDescription className="text-sm text-stone-500 dark:text-stone-400">
                {t("languageDialog.description")}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div
          role="radiogroup"
          aria-label={t("account.language")}
          aria-busy={isPending}
          onKeyDown={onKeyDown}
          className="grid max-h-[60vh] grid-cols-1 gap-1.5 overflow-y-auto p-3 min-[400px]:grid-cols-2"
        >
          {LANGUAGES.map(({ code, label }) => {
            const active = current === code;
            const loading = isPending && picked === code;
            const localName = names.of(code);
            const showLocal =
              localName && localName.toLowerCase() !== label.toLowerCase();
            return (
              <button
                key={code}
                type="button"
                role="radio"
                aria-checked={active}
                tabIndex={active ? 0 : -1}
                disabled={isPending && !loading}
                onClick={() => pick(code)}
                className={`flex min-h-14 cursor-pointer items-center justify-between gap-2 rounded-xl border px-3.5 py-2 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-brand-500/60 disabled:cursor-default disabled:opacity-50 ${
                  active
                    ? "border-brand-300 bg-brand-50 dark:border-brand-700/60 dark:bg-brand-950/40"
                    : "border-stone-200 hover:border-stone-300 hover:bg-stone-50 dark:border-stone-700/60 dark:hover:border-stone-600 dark:hover:bg-stone-800/60"
                }`}
              >
                <span className="min-w-0">
                  <span
                    lang={code}
                    className={`block truncate text-sm font-medium ${
                      active
                        ? "text-brand-700 dark:text-brand-300"
                        : "text-stone-800 dark:text-stone-100"
                    }`}
                  >
                    {label}
                  </span>
                  {showLocal && (
                    <span className="block truncate text-xs text-stone-500 dark:text-stone-400">
                      {localName}
                    </span>
                  )}
                </span>
                {loading ? (
                  <LoaderCircle
                    aria-hidden
                    className="size-4 shrink-0 animate-spin text-stone-500 motion-reduce:animate-none"
                  />
                ) : (
                  active && (
                    <span className="size-5 flex shrink-0 items-center justify-center rounded-full bg-brand-600 text-white dark:bg-brand-500">
                      <Check aria-hidden className="size-3" strokeWidth={3} />
                    </span>
                  )
                )}
              </button>
            );
          })}
        </div>
      </DialogContent>
    </Dialog>
  );
}
