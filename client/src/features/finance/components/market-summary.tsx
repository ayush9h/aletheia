import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { useT } from "next-i18next/client";
import type { MarketSummary as Summary } from "@/features/finance/types/markets.types";

function sourceHost(url: string) {
  try {
    const { protocol, hostname } = new URL(url);
    return protocol === "https:" || protocol === "http:"
      ? hostname.replace(/^www\./, "")
      : null;
  } catch {
    return null;
  }
}

export default function MarketSummary({ summary }: { summary: Summary }) {
  const { t } = useT("finance");
  if (!summary.headlines.length) {
    return (
      <p className="px-5 py-6 text-sm text-stone-500 dark:text-stone-400">
        {t("noHeadlines")}
      </p>
    );
  }

  return (
    <>
      <Accordion type="single" collapsible defaultValue="0">
        {summary.headlines.map((headline, index) => (
          <AccordionItem
            key={headline.url || index}
            value={String(index)}
            className="border-stone-200 dark:border-stone-700/50"
          >
            <AccordionTrigger className="cursor-pointer px-5 py-3.5 text-[15px] font-normal text-stone-900 hover:no-underline dark:text-stone-100">
              {headline.title}
            </AccordionTrigger>
            <AccordionContent className="space-y-2 px-5 text-[15px] leading-relaxed text-stone-600 dark:text-stone-400">
              <p>{headline.snippet}</p>
              {sourceHost(headline.url) && (
                <a
                  href={headline.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-brand-600 dark:text-brand-400 inline-block text-xs hover:underline"
                >
                  {sourceHost(headline.url)}
                </a>
              )}
            </AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
      <p className="border-t border-stone-200 px-5 py-3 text-xs text-stone-500 dark:border-stone-700/50 dark:text-stone-400">
        {t("sources", { count: summary.headlines.length })}
      </p>
    </>
  );
}
