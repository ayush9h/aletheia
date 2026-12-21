"use client";
import { BASE_PATH } from "@/lib/site";

import type { Dispatch, ReactNode } from "react";
import { useCallback, useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import { useSession } from "next-auth/react";
import { Virtuoso } from "react-virtuoso";

import {
  CaretSortIcon,
  MagnifyingGlassIcon,
  Pencil2Icon,
} from "@radix-ui/react-icons";

import {
  ChevronDownIcon,
  PanelLeftIcon,
  PlugIcon,
  TrendingUpIcon,
} from "lucide-react";

import AppTooltip from "@/components/ui/app-tooltip";

import {
  Accordion,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";

import { useRouter } from "next/navigation";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

import AccountMenu from "@/features/sidebar/components/account-menu";
import { DeleteSessionDialog } from "@/features/sidebar/components/delete-session-dialog";
import { SessionItem } from "@/features/sidebar/components/session-item";
import { useChatSession } from "@/features/sidebar/hooks/useChatSession";
import { pinSession, renameUserSession } from "@/lib/api/user-data";

import type { ChatAction } from "@/features/chat/types/chat-action";
import type { Session } from "@/types/user-message";
import type { UserPrefProps } from "@/types/user-pref";

import { buildSidebarRows } from "@/features/sidebar/utils/sidebar-utils";
import type {
  SortOrder,
  SidebarRow,
} from "@/features/sidebar/types/sidebar.types";
import { toast } from "sonner";
import { useT } from "next-i18next/client";

// Dialogs load on demand, keeping cmdk and connectors out of the initial bundle
const SessionSearchDialog = dynamic(() =>
  import("@/features/sidebar/components/session-search-dialog").then(
    (m) => m.SessionSearchDialog
  )
);
const ConnectorsDialog = dynamic(
  () => import("@/features/connectors/components/connector-dialog")
);

const LIST_COMPONENTS = {
  Footer: () => <div className="h-2" aria-hidden="true" />,
};

interface SidebarProps {
  open: boolean;
  onToggle: (open: boolean) => void;
  sessions: Session[];
  selectedSessionId: number | null;
  onSelectSession: (id: number) => void;
  dispatch: Dispatch<ChatAction>;
  userId?: string;
  userPref: UserPrefProps;
  setUserPref: Dispatch<UserPrefProps>;
}

interface SidebarActionProps {
  open: boolean;
  label: string;
  icon: ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  disabledLabel?: string;
  shortcut?: string;
}

function SidebarAction({
  open,
  label,
  icon,
  onClick,
  disabled = false,
  disabledLabel,
  shortcut,
}: SidebarActionProps) {
  const { t } = useT("sidebar");
  const button = (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={(event) => {
        event.stopPropagation();
        onClick?.();
      }}
      className={`group flex w-full items-center gap-3 rounded-lg px-3 py-1.5 transition-colors duration-150 ${
        disabled
          ? "cursor-not-allowed text-stone-400 dark:text-stone-600"
          : "cursor-pointer text-stone-800 hover:bg-stone-200/60 dark:text-stone-200 dark:hover:bg-stone-800"
      }`}
    >
      <span className="flex h-4 w-4 shrink-0 items-center justify-center">
        {icon}
      </span>

      <span
        className={`overflow-hidden whitespace-nowrap ${
          open
            ? "animate-sidebar-in min-w-0 flex-1 text-left text-ellipsis"
            : "max-w-0 opacity-0"
        }`}
      >
        {label}
      </span>

      {/* Takes no space until shown, so long translated labels keep the full row */}
      {open && shortcut && !disabled && (
        <kbd className="font-paragraph hidden shrink-0 whitespace-nowrap text-xs text-stone-400 group-hover:inline group-focus-visible:inline dark:text-stone-500">
          {shortcut}
        </kbd>
      )}

      {open && disabled && (
        <span className="animate-sidebar-in ml-auto shrink-0 rounded bg-stone-300/20 px-1.5 py-0.5 text-[10px] font-medium text-stone-600 dark:bg-stone-700/30 dark:text-stone-400">
          {t("soon")}
        </span>
      )}
    </button>
  );

  if (open) {
    return button;
  }

  return (
    <AppTooltip
      label={
        disabled
          ? disabledLabel ?? label
          : shortcut
          ? `${label} (${shortcut})`
          : label
      }
    >
      {button}
    </AppTooltip>
  );
}

export default function Sidebar({
  open,
  onToggle,
  sessions,
  onSelectSession,
  selectedSessionId,
  dispatch,
  userId,
  userPref,
  setUserPref,
}: SidebarProps) {
  const { data: auth } = useSession();
  const { t } = useT("sidebar");
  const router = useRouter();

  const [searchOpen, setSearchOpen] = useState(false);
  const [connectorsOpen, setConnectorsOpen] = useState(false);
  const [sortOrder, setSortOrder] = useState<SortOrder>("desc");
  const [pendingDeleteId, setPendingDeleteId] = useState<number | null>(null);

  const [expandedSections, setExpandedSections] = useState<string[]>([
    "pinned",
    "recent",
  ]);

  const handleDeleteSession = useChatSession(
    auth?.user?.id,
    dispatch,
    selectedSessionId
  );

  const handleRenameSession = useCallback(
    async (sessionId: number, title: string) => {
      const userId = auth?.user?.id;

      if (!userId) {
        return;
      }

      try {
        await renameUserSession(sessionId, userId, title);

        dispatch({
          type: "UPDATE_SESSION_TITLE",
          payload: {
            sessionId,
            title,
          },
        });
        toast.success(t("toast.renamed"));
      } catch (error) {
        console.error("Unable to rename session", {
          sessionId,
          error,
        });
        toast.error(t("toast.renameFailed"));
      }
    },
    [auth?.user?.id, dispatch, t]
  );

  const handlePinSession = useCallback(
    async (sessionId: number) => {
      const userId = auth?.user?.id;

      if (!userId) {
        return;
      }

      try {
        const { data } = await pinSession(sessionId, userId);

        dispatch({
          type: "SET_SESSIONS",
          payload: data,
        });
        const pinned = data.find(
          (s: Session) => s.session_id === sessionId
        )?.is_pinned;
        toast.success(pinned ? t("toast.pinned") : t("toast.unpinned"));
      } catch (error) {
        console.error("Unable to update session pin state", {
          sessionId,
          error,
        });
        toast.error(t("toast.pinFailed"));
      }
    },
    [auth?.user?.id, dispatch, t]
  );

  const sessionRows = useMemo<SidebarRow[]>(
    () => buildSidebarRows(sessions, sortOrder, expandedSections),
    [sessions, sortOrder, expandedSections]
  );

  const handleNewChat = useCallback(() => {
    dispatch({
      type: "SET_SELECTED_SESSION",
      payload: null,
    });

    dispatch({
      type: "SET_MESSAGES",
      payload: [],
    });
    router.push("/chat");
    if (window.matchMedia("(max-width: 767px)").matches) onToggle(false);
  }, [dispatch, router, onToggle]);

  // Cmd/Ctrl shortcuts; Ctrl+N/T/W belong to the browser, so New Chat uses Shift+O
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (!event.metaKey && !event.ctrlKey) return;
      const key = event.key.toLowerCase();
      const action =
        !event.shiftKey && key === "k"
          ? () => setSearchOpen((current) => !current)
          : !event.shiftKey && key === "b"
          ? () => onToggle(!open)
          : event.shiftKey && key === "o"
          ? handleNewChat
          : event.shiftKey && key === "x"
          ? () => setConnectorsOpen((current) => !current)
          : event.shiftKey && key === "f"
          ? () => router.push("/finance")
          : null;
      if (!action) return;
      event.preventDefault();
      action();
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [open, onToggle, handleNewChat, router]);

  const handleOpenSearch = useCallback(() => {
    setSearchOpen(true);
  }, []);

  const handleOpenConnectors = useCallback(() => {
    setConnectorsOpen(true);
  }, []);

  return (
    <>
      {open && (
        <button
          type="button"
          aria-label={t("closeSidebar")}
          className="max-md:block fixed inset-0 z-40 hidden cursor-default bg-black/40 backdrop-blur-md"
          onClick={() => onToggle(false)}
        />
      )}
      <aside
        aria-label={t("chatSidebar")}
        className={`font-paragraph max-md:fixed max-md:inset-y-0 max-md:left-0 max-md:z-50 max-md:w-74 max-md:bg-white max-md:shadow-2xl dark:max-md:bg-stone-900 flex h-full shrink-0 flex-col overflow-hidden border-r border-stone-200 bg-stone-100/20 px-3 py-3 text-[15px] text-stone-800 transition-transform duration-300 ease-in-out dark:border-stone-700/50 dark:bg-stone-800/50 dark:text-stone-200 ${
          open
            ? "w-74 translate-x-0"
            : "max-md:-translate-x-full w-16 cursor-col-resize "
        }`}
        onClick={() => {
          if (!open) {
            onToggle(true);
          }
        }}
      >
        {/* Header */}
        <header className="flex h-10 shrink-0 items-center justify-between px-1.5">
          <button
            type="button"
            aria-label={open ? t("home") : t("openSidebar")}
            className="group flex shrink-0 cursor-pointer items-center justify-center"
            onClick={(event) => {
              event.stopPropagation();

              if (!open) {
                onToggle(true);
              }

              router.push("/chat");
            }}
          >
            <Image
              src={`${BASE_PATH}/logo.png`}
              alt="Logo"
              width={28}
              height={28}
              priority
              className="transition-transform duration-500 ease-in-out group-hover:rotate-180"
            />
          </button>

          {open && (
            <AppTooltip label={`${t("collapseSidebar")} (Ctrl B)`}>
              <button
                type="button"
                aria-label={t("collapseSidebar")}
                className="animate-sidebar-in flex h-8 w-8 cursor-pointer items-center justify-center rounded-md hover:bg-stone-200/70 dark:hover:bg-stone-800"
                onClick={(event) => {
                  event.stopPropagation();
                  onToggle(false);
                }}
              >
                <PanelLeftIcon className="h-4 w-4" />
              </button>
            </AppTooltip>
          )}
        </header>

        {/* Sidebar Actions */}
        <nav aria-label={t("chatActions")} className="mt-2 shrink-0 space-y-px">
          <SidebarAction
            open={open}
            label={t("newChat")}
            icon={<Pencil2Icon className="h-4 w-4" />}
            onClick={handleNewChat}
            shortcut="Ctrl Shift O"
          />

          <SidebarAction
            open={open}
            label={t("searchChats")}
            icon={<MagnifyingGlassIcon className="h-4 w-4" />}
            onClick={handleOpenSearch}
            shortcut="Ctrl K"
          />

          <SidebarAction
            open={open}
            label={t("connectors")}
            icon={<PlugIcon className="h-4 w-4" />}
            onClick={handleOpenConnectors}
            shortcut="Ctrl Shift X"
          />

          <SidebarAction
            open={open}
            label={t("finance")}
            icon={<TrendingUpIcon className="h-4 w-4" />}
            onClick={() => router.push("/finance")}
            shortcut="Ctrl Shift F"
          />
        </nav>

        {/* Chat List */}
        {open && (
          <div className="font-paragraph animate-sidebar-in mt-4 flex min-h-0 flex-1 flex-col overflow-hidden">
            <div className="flex shrink-0 items-center justify-between px-3 pb-1">
              <span className="text-xs text-stone-500 dark:text-stone-400">
                {t("chats")}
              </span>

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    className="flex h-6 cursor-pointer items-center gap-1 px-2 text-xs text-stone-600 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-200"
                  >
                    <CaretSortIcon className="h-3 w-3" />
                    {sortOrder === "desc" ? t("newest") : t("oldest")}
                  </button>
                </DropdownMenuTrigger>

                <DropdownMenuContent
                  align="end"
                  className="font-paragraph dark:border-stone-700 dark:bg-stone-900"
                >
                  <DropdownMenuItem
                    className="cursor-pointer dark:text-stone-200 dark:focus:bg-stone-800 dark:focus:text-stone-100"
                    onSelect={() => setSortOrder("desc")}
                  >
                    {t("newestFirst")}
                  </DropdownMenuItem>

                  <DropdownMenuItem
                    className="cursor-pointer dark:text-stone-200 dark:focus:bg-stone-800 dark:focus:text-stone-100"
                    onSelect={() => setSortOrder("asc")}
                  >
                    {t("oldestFirst")}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>

            <Accordion
              type="multiple"
              value={expandedSections}
              onValueChange={setExpandedSections}
              className="min-h-0 flex-1 overflow-hidden"
            >
              <Virtuoso
                className="h-full [scrollbar-gutter:stable]"
                data={sessionRows}
                computeItemKey={(_, row) => row.id}
                increaseViewportBy={{
                  top: 80,
                  bottom: 120,
                }}
                itemContent={(_, row) => {
                  if (row.type === "section") {
                    return (
                      <AccordionItem value={row.id} className="border-none">
                        <AccordionTrigger className="[&>svg:last-child]:hidden group w-fit flex-none justify-start gap-1.5 px-3 py-2 text-xs leading-none text-stone-600 hover:no-underline dark:text-stone-400">
                          <span>{t(row.label)}</span>

                          <ChevronDownIcon className="group-data-[state=open]:rotate-90 h-3.5 w-3.5 shrink-0 cursor-pointer transition-transform duration-200" />
                        </AccordionTrigger>
                      </AccordionItem>
                    );
                  }

                  if (row.type === "empty") {
                    return (
                      <p className="px-3 py-2 text-xs text-stone-500 dark:text-stone-500">
                        {t("emptyChats")}
                      </p>
                    );
                  }

                  return (
                    <div className="pb-0.5">
                      <SessionItem
                        s={row.session}
                        open={open}
                        selectedSessionId={selectedSessionId}
                        onSelectSession={onSelectSession}
                        handlePinSession={handlePinSession}
                        handleDeleteSession={setPendingDeleteId}
                        handleRenameSession={handleRenameSession}
                      />
                    </div>
                  );
                }}
                components={LIST_COMPONENTS}
              />
            </Accordion>
          </div>
        )}

        {/* Account */}
        <footer className="-mx-3 mt-auto shrink-0 border-t border-stone-200 px-3 pt-3 dark:border-stone-700/50">
          <AccountMenu
            open={open}
            userPref={userPref}
            setUserPref={setUserPref}
            dispatch={dispatch}
          />
        </footer>
      </aside>

      {/* Search Dialog */}
      <SessionSearchDialog
        open={searchOpen}
        sessions={sessions}
        onOpenChange={setSearchOpen}
        onSelectSession={onSelectSession}
      />

      <DeleteSessionDialog
        session={sessions.find((s) => s.session_id === pendingDeleteId) ?? null}
        onOpenChange={(open) => !open && setPendingDeleteId(null)}
        onConfirm={handleDeleteSession}
      />

      {/* Connectors Dialog */}
      <ConnectorsDialog
        userId={userId}
        open={connectorsOpen}
        onOpenChange={setConnectorsOpen}
      />
    </>
  );
}
