import type { Metadata } from "next";
import { Poiret_One } from "next/font/google";
import localFont from "next/font/local";

import "./globals.css";
import { SessionProvider } from "next-auth/react";
import { auth } from "@/auth";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster } from "sonner";
import { ThemeProvider } from "next-themes";
import ThemeShortcuts from "@/components/theme-shortcuts";
import { BASE_PATH, SITE } from "@/lib/site";
import {ConsentBanner, ConsentDialog, ConsentRoot} from 'c15t/next'
import {resolveConsent} from 'c15t/next/server'
import { I18nProvider } from "next-i18next/client";
import { getT, getResources } from "@/lib/i18n/server";
import i18nConfig, { NAMESPACES } from "@/lib/i18n/config";

const headerFont = Poiret_One({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-header",
  display: "swap",
});

const paragraphFont = localFont({
  src: "./fonts/Bookerly.ttf",
  variable: "--font-bookerly",
  display: "swap",
});

const dyslexicFont = localFont({
  src: "./fonts/OpenDyslexic-Regular.otf",
  variable: "--font-dyslexic",
  display: "swap",
  preload: false,
});

const appearanceScript = `try{for(const k of ["accent","font"]){const v=localStorage.getItem("aletheia-"+k);if(v)document.documentElement.dataset[k]=v}}catch{}`;

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title: { default: SITE.name, template: `%s | ${SITE.name}` },
  description: SITE.description,
  applicationName: SITE.name,
  keywords: ["AI assistant", "chat", "GitHub", "Slack", "web search", "productivity"],
  alternates: { canonical: BASE_PATH },
  icons: { icon: `${BASE_PATH}/favicon.ico`, apple: `${BASE_PATH}/logo.png` },
  openGraph: {
    type: "website",
    url: BASE_PATH,
    siteName: SITE.name,
    title: SITE.name,
    description: SITE.description,
    locale: "en_US",
  },
  twitter: {
    card: "summary_large_image",
    title: SITE.name,
    description: SITE.description,
  },
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const session = await auth();
  const { i18n, lng } = await getT();
  // Ship only the active language plus English as the fallback for missing keys
  const resources = getResources(i18n, NAMESPACES, [lng, "en"]);
  return (
    <html
      lang={lng}
      className={`${headerFont.variable} ${paragraphFont.variable} ${dyslexicFont.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: appearanceScript }} />
      </head>
      <body
        className="antialiased"
      >
          {/* Consent Banner Provider */}
          <ConsentRoot state={resolveConsent()}>
 
            {/* Theme provider */}
            <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>

              {/* Tooltip provider  */}
              <TooltipProvider>
                {/* Session Provider */}
                <SessionProvider session={session} basePath={`${BASE_PATH}/api/auth`}>
                <I18nProvider
                  language={lng}
                  resources={resources}
                  supportedLngs={i18nConfig.supportedLngs}
                  fallbackLng={i18nConfig.fallbackLng}
                  defaultNS={i18nConfig.defaultNS}
                  i18nextOptions={i18nConfig.i18nextOptions}
                >
                  
                  {/* Light - dark theme shortcuts */}
                  <ThemeShortcuts />
                  
                  {children}

                  <ConsentBanner legalLinks={["privacyPolicy", "termsOfService"]} />
                  <ConsentDialog legalLinks={["privacyPolicy", "termsOfService"]} />
                  
                  <Toaster
                    position="bottom-right"
                    style={{
                      "--normal-bg": "var(--popover)",
                      "--normal-text": "var(--popover-foreground)",
                      "--normal-border": "var(--border)",
                      "--border-radius": "var(--radius-xl)",
                      fontFamily: "var(--font-paragraph)",
                    } as React.CSSProperties}
                    toastOptions={{
                      classNames: {
                        success: "[&_[data-icon]]:text-brand-600 dark:[&_[data-icon]]:text-brand-500",
                        info: "[&_[data-icon]]:text-brand-600 dark:[&_[data-icon]]:text-brand-500",
                        error: "[&_[data-icon]]:text-destructive",
                      },
                    }}
                  />

                </I18nProvider>
                </SessionProvider>

              </TooltipProvider>
            </ThemeProvider>
          </ConsentRoot>
      </body>
    </html>
  );
}
