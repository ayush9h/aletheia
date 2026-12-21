"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import { useEffect, useState, type Dispatch } from "react";
import { signOut, useSession } from "next-auth/react";
import { BASE_PATH } from "@/lib/site";
import { CaretSortIcon } from "@radix-ui/react-icons";
import {
  CircleHelp,
  Gauge,
  Info,
  Keyboard,
  Languages,
  LogOut,
  Settings,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import AppTooltip from "@/components/ui/app-tooltip";
import {
  MENU_CONTENT,
  MENU_ITEM,
  MENU_ITEM_DANGER,
  MENU_SEPARATOR,
} from "@/lib/menu";

import { UserPrefProps } from "@/types/user-pref";
import { ChatAction } from "@/features/chat/types/chat-action";
import { toast } from "sonner";
import { useT } from "next-i18next/client";

// Dialogs load on demand, keeping recharts and settings out of the initial bundle
const SettingsDialog = dynamic(() =>
  import("@/features/settings/components/settings-dialog").then(
    (m) => m.SettingsDialog
  )
);
const AnalyticsDialog = dynamic(
  () => import("@/features/analytics/components/analytics-dialog")
);
const ShortcutsDialog = dynamic(
  () => import("@/features/sidebar/components/shortcuts-dialog")
);
const LanguageDialog = dynamic(
  () => import("@/features/sidebar/components/language-dialog")
);

// Tighter than the shared menu item to match the sidebar nav rows
const ITEM = `${MENU_ITEM} py-1.5`;

type AccountMenuProps = {
  open: boolean;
  userPref: UserPrefProps;
  setUserPref: Dispatch<UserPrefProps>;
  dispatch: Dispatch<ChatAction>;
};

export default function AccountMenu({
  open,
  userPref,
  setUserPref,
  dispatch,
}: AccountMenuProps) {
  const { data: session, status } = useSession();
  const { t } = useT("sidebar");

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [analyticsOpen, setAnalyticsOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [languageOpen, setLanguageOpen] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);

  // Ctrl/Cmd+Shift+, opens Settings, Ctrl/Cmd+/ toggles shortcuts; match event.code since Shift turns "," into "<"
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (!event.metaKey && !event.ctrlKey) return;
      if (event.shiftKey && event.code === "Comma") {
        event.preventDefault();
        setSettingsOpen(true);
      } else if (!event.shiftKey && event.code === "Slash") {
        event.preventDefault();
        setShortcutsOpen((current) => !current);
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, []);

  if (status === "loading" || !session?.user) {
    return null;
  }

  const displayName = session.user.name?.trim() || t("account.user");
  const avatarUrl = session.user.image;
  const fallbackInitial = displayName.charAt(0).toUpperCase();

  const handleSignOut = async (): Promise<void> => {
    if (isSigningOut) {
      return;
    }

    setIsSigningOut(true);

    try {
      await signOut({
        redirectTo: `${window.location.origin}${BASE_PATH}`,
      });
    } catch (error) {
      console.error("Failed to sign out", error);
      toast.error(t("account.signOutFailed"));
      setIsSigningOut(false);
    }
  };

  const avatar = (size: string) =>
    avatarUrl ? (
      <Image
        src={avatarUrl}
        alt=""
        width={32}
        height={32}
        className={`${size} shrink-0 rounded-full object-cover`}
      />
    ) : (
      <span
        aria-hidden="true"
        className={`${size} flex shrink-0 items-center justify-center rounded-full bg-stone-200 text-xs font-medium text-stone-700 dark:bg-stone-700 dark:text-stone-200`}
      >
        {fallbackInitial}
      </span>
    );

  const trigger = (
    <DropdownMenuTrigger asChild>
      <button
        type="button"
        aria-label={t("account.open", { name: displayName })}
        className="data-[state=open]:bg-stone-200/60 dark:data-[state=open]:bg-stone-800 flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1.5 text-left transition-colors duration-150 hover:bg-stone-200/60 dark:hover:bg-stone-800"
      >
        {avatar("size-6")}

        {open && (
          <>
            <span className="animate-sidebar-in min-w-0 flex-1 truncate">
              {displayName}
            </span>
            <CaretSortIcon
              aria-hidden="true"
              className="animate-sidebar-in size-4 shrink-0 text-stone-500"
            />
          </>
        )}
      </button>
    </DropdownMenuTrigger>
  );

  return (
    // Portaled menu and dialog clicks bubble through React; keep them from expanding the collapsed sidebar
    <div onClick={(event) => event.stopPropagation()}>
      <DropdownMenu>
        {open ? (
          trigger
        ) : (
          <AppTooltip label={t("account.account")} side="right">
            {trigger}
          </AppTooltip>
        )}

        <DropdownMenuContent
          side="top"
          align="start"
          sideOffset={8}
          // At least as wide as the trigger, wider when a long email needs the room
          className={`${MENU_CONTENT} min-w-(--radix-dropdown-menu-trigger-width) max-w-[calc(100vw-1rem)]`}
        >
          <DropdownMenuLabel className="flex items-center gap-2.5 px-2.5 py-2 font-normal">
            {avatar("size-8")}

            <div className="flex min-w-0 flex-col">
              <span className="truncate text-sm font-medium text-stone-900 dark:text-stone-100">
                {displayName}
              </span>

              {session.user.email && (
                <span className="truncate text-xs text-stone-500 dark:text-stone-400">
                  {session.user.email}
                </span>
              )}
            </div>
          </DropdownMenuLabel>

          <DropdownMenuSeparator className={MENU_SEPARATOR} />

          {/* Settings */}
          <DropdownMenuItem
            className={ITEM}
            onSelect={() => setSettingsOpen(true)}
          >
            <Settings aria-hidden="true" className="size-4" />
            {t("account.settings")}
            <DropdownMenuShortcut>Ctrl+Shift+,</DropdownMenuShortcut>
          </DropdownMenuItem>

          {/* Analytics */}
          <DropdownMenuItem
            className={ITEM}
            onSelect={() => setAnalyticsOpen(true)}
          >
            <Gauge aria-hidden="true" className="size-4" />
            {t("account.usage")}
          </DropdownMenuItem>

          {/* Language */}
          <DropdownMenuItem
            className={ITEM}
            onSelect={() => setLanguageOpen(true)}
          >
            <Languages aria-hidden="true" className="size-4" />
            {t("account.language")}
          </DropdownMenuItem>

          {/* Help */}
          <DropdownMenuSub>
            <DropdownMenuSubTrigger className={ITEM}>
              <CircleHelp aria-hidden="true" className="size-4" />
              {t("account.help")}
            </DropdownMenuSubTrigger>
            <DropdownMenuSubContent
              sideOffset={8}
              // Pull up by the menu's padding + border so the first item lines up with Help
              alignOffset={-7}
              className={`${MENU_CONTENT} min-w-52`}
            >
              <DropdownMenuItem
                className={ITEM}
                onSelect={() => setShortcutsOpen(true)}
              >
                <Keyboard aria-hidden="true" className="size-4" />
                {t("account.shortcuts")}
                <DropdownMenuShortcut>Ctrl+/</DropdownMenuShortcut>
              </DropdownMenuItem>
              <DropdownMenuSeparator className={MENU_SEPARATOR} />
              <DropdownMenuItem asChild className={ITEM}>
                <a
                  href="https://www.ayuar.dev"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <Info aria-hidden="true" className="size-4" />
                  {t("account.aboutDeveloper")}
                </a>
              </DropdownMenuItem>
            </DropdownMenuSubContent>
          </DropdownMenuSub>

          <DropdownMenuSeparator className={MENU_SEPARATOR} />

          {/* Logout */}
          <DropdownMenuItem
            variant="destructive"
            disabled={isSigningOut}
            onSelect={() => {
              void handleSignOut();
            }}
            className={`${MENU_ITEM_DANGER} py-1.5`}
          >
            <LogOut aria-hidden="true" className="size-4" />
            {isSigningOut ? t("account.loggingOut") : t("account.logOut")}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      {/* Settings dialog */}
      <SettingsDialog
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
        userPref={userPref}
        setUserPref={setUserPref}
        dispatch={dispatch}
      />

      {/* Analytics dialog */}
      <AnalyticsDialog open={analyticsOpen} onOpenChange={setAnalyticsOpen} />

      {/* Keyboard shortcuts dialog */}
      <ShortcutsDialog open={shortcutsOpen} onOpenChange={setShortcutsOpen} />

      {/* Language dialog */}
      <LanguageDialog open={languageOpen} onOpenChange={setLanguageOpen} />
    </div>
  );
}
