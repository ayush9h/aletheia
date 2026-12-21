import { createProxy } from "next-i18next/proxy";
import i18nConfig from "@/lib/i18n/config";

// Until someone picks a language (cookie), follow the browser's Accept-Language
export const proxy = createProxy(i18nConfig);

export const config = {
  // "/" on its own so the bare base path (/aletheia, no trailing slash) is covered
  matcher: ["/", "/((?!api|_next|ingest|.*\\..*).*)"],
};
