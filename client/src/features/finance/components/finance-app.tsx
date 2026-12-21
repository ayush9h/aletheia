"use client";

import { useCallback, useReducer, useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { useT } from "next-i18next/client";
import { HamburgerMenuIcon } from "@radix-ui/react-icons";

import { useInitLoad } from "@/features/chat/hooks/useInitLoad";
import { ChatReducer } from "@/features/chat/reducers/chat-reducer";
import { InitialState } from "@/features/chat/types/chat-state";
import FinanceDashboard from "@/features/finance/components/finance-dashboard";
import { useUserPreferences } from "@/features/settings/hooks/useUserPref";
import Sidebar from "@/features/sidebar/components/sidebar";
import type { UserPrefProps } from "@/types/user-pref";

export default function FinanceApp() {
  const { data: session } = useSession();
  const { t } = useT("finance");
  const userId = session?.user?.id;
  const router = useRouter();

  const [state, dispatch] = useReducer(ChatReducer, InitialState);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useInitLoad(userId as string, dispatch);
  useUserPreferences(userId, dispatch);

  const openSession = useCallback(
    (sessionId: number) => router.push(`/chat?session=${sessionId}`),
    [router]
  );

  const setUserPref = useCallback(
    (value: UserPrefProps) =>
      dispatch({ type: "SET_USER_PREF", payload: value }),
    []
  );

  return (
    <div
      className={`h-dvh grid w-full overflow-hidden ${
        sidebarOpen
          ? "grid-cols-[18.5rem_minmax(0,1fr)]"
          : "grid-cols-[4rem_minmax(0,1fr)]"
      } max-md:grid-cols-1`}
    >
      <Sidebar
        open={sidebarOpen}
        onToggle={setSidebarOpen}
        sessions={state.sessions}
        selectedSessionId={null}
        onSelectSession={openSession}
        dispatch={dispatch}
        userId={userId}
        userPref={state.userPref}
        setUserPref={setUserPref}
      />

      <main className="min-h-0 min-w-0 overflow-y-auto">
        <button
          type="button"
          aria-label={t("openSidebar")}
          onClick={() => setSidebarOpen(true)}
          className="size-9 m-3 mb-0 flex cursor-pointer items-center justify-center rounded-md text-stone-600 transition-colors hover:bg-stone-200 dark:text-stone-300 dark:hover:bg-stone-800 md:hidden"
        >
          <HamburgerMenuIcon className="size-4" />
        </button>

        <FinanceDashboard />
      </main>
    </div>
  );
}
