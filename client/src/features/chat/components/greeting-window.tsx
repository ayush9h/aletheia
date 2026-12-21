"use client";

import { useEffect, useState } from "react";
import { motion } from "motion/react";
import { useT } from "next-i18next/client";

// Keys under "greeting" in the chat namespace; each holds a list of lines
const timeKey = (hour: number) =>
  hour < 5
    ? "lateNight"
    : hour < 12
    ? "morning"
    : hour < 17
    ? "afternoon"
    : hour < 22
    ? "evening"
    : "night";

const pick = <T,>(arr: T[]) => arr[Math.floor(Math.random() * arr.length)];

export default function GreetingWindow({ userName }: { userName: string }) {
  const { t } = useT("chat");
  const [greeting, setGreeting] = useState<string | null>(null);

  useEffect(() => {
    const name = userName?.trim().split(/\s+/)[0] || t("greeting.fallbackName");
    const hour = new Date().getHours();

    // 30% chance of appearing between time messages and empty state
    const key = Math.random() < 0.3 ? timeKey(hour) : "any";
    const pool = t(`greeting.${key}`, { returnObjects: true, name }) as string[];

    setGreeting(pick(pool));
  }, [userName, t]);

  return (
    <div className="min-h-9 flex items-center justify-center px-2">
      {greeting && (
        <motion.h1
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.3, ease: "easeOut" }}
          className="font-paragraph text-center text-xl text-stone-800 dark:text-stone-100 sm:text-2xl"
        >
          {greeting}
        </motion.h1>
      )}
    </div>
  );
}
