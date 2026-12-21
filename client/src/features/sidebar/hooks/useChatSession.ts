// Hook responsible for handling chat session level mutations

import { Dispatch, useCallback } from "react";
import { ChatAction } from "@/features/chat/types/chat-action";
import { deleteUserSession } from "@/lib/api/user-data";
import { toast } from "sonner";
import { useT } from "next-i18next/client";

export function useChatSession(
  authuserId: string | undefined,
  dispatch: Dispatch<ChatAction>,
  selectedSessionId: number | null
) {
  const { t } = useT("sidebar");

  // Deletes a chat session and updates reducer state accordingly
  return useCallback(
    async (sessionId: number) => {
      if (!authuserId) return;

      try {
        await deleteUserSession(sessionId, authuserId);

        dispatch({ type: "DELETE_SESSION", payload: sessionId });

        if (selectedSessionId === sessionId) {
          dispatch({ type: "SET_SELECTED_SESSION", payload: null });
          dispatch({ type: "SET_MESSAGES", payload: [] });
        }
        toast.success(t("toast.deleted"));
      } catch (err) {
        console.error("Failed to delete session", err);
        toast.error(t("toast.deleteFailed"));
      }
    },
    [authuserId, dispatch, selectedSessionId, t]
  );
}
