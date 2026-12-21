import { defineConfig } from "next-i18next";

export const LANGUAGES = [
  // Sorted by native name; speech is the BCP 47 tag voice input listens for
  { code: "da", label: "Dansk", speech: "da-DK" },
  { code: "de", label: "Deutsch", speech: "de-DE" },
  { code: "en", label: "English", speech: "en-US" },
  { code: "es", label: "Español", speech: "es-ES" },
  { code: "fr", label: "Français", speech: "fr-FR" },
  { code: "nl", label: "Nederlands", speech: "nl-NL" },
  { code: "pt", label: "Português", speech: "pt-BR" },
  { code: "sv", label: "Svenska", speech: "sv-SE" },
  { code: "tr", label: "Türkçe", speech: "tr-TR" },
  { code: "ru", label: "Русский", speech: "ru-RU" },
  { code: "hi", label: "हिन्दी", speech: "hi-IN" },
] as const;

export const NAMESPACES = [
  "common",
  "sidebar",
  "chat",
  "settings",
  "analytics",
  "connectors",
  "auth",
  "finance",
];

// Language lives in a cookie, so URLs stay /chat instead of /en/chat
const i18nConfig = defineConfig({
  supportedLngs: LANGUAGES.map((l) => l.code),
  fallbackLng: "en",
  defaultNS: "common",
  ns: NAMESPACES,
  localeInPath: false,
  // React already escapes rendered text
  i18nextOptions: { interpolation: { escapeValue: false } },
  resourceLoader: (lng, ns) => import(`@/locales/${lng}/${ns}.json`),
});

export default i18nConfig;
