import { useEffect } from "react";
import { toast } from "sonner";
import { useT } from "next-i18next/client";

// Shows a toast when the connector OAuth popup posts its result back
export function useConnectorToast() {
  const { t } = useT("connectors");

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin || event.data?.type !== "connector") return;

      const { connector, status } = event.data;
      if (!connector || !status) return;

      const name = connector.charAt(0).toUpperCase() + connector.slice(1);

      if (status === "connected") toast.success(t("toast.connected", { name }));
      if (status === "error") toast.error(t("toast.failed", { name }));
    };

    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, [t]);
}
