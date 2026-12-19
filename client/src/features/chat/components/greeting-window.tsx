"use client";

import { useEffect, useState } from "react";
import { motion } from "motion/react";

const EMPTY_STATE_MESSAGES = (name: string) => [
  `Hello ${name}, ready when you are.`,
  `${name} is back. Let's think.`,
  `Alright ${name}, what are we solving today?`,
  `${name}'s here. Let's get into it.`,
  `Good to see you, ${name}. What's on your mind?`,
  `${name}, the blank page awaits.`,
  `${name} returns!`,
  `Where should we start, ${name}?`,
  `Got something in mind, ${name}?`,
];

const TIME_MESSAGES = (name: string, hour: number) => {
  if (hour < 5)
    return [`Up late, ${name}?`, `Burning the midnight oil, ${name}?`];
  if (hour < 12)
    return [`Morning, ${name}.`, `Fresh start, ${name}. What's first?`];
  if (hour < 17)
    return [`Afternoon, ${name}.`, `Good afternoon, ${name}. What's next?`];
  if (hour < 22)
    return [
      `Evening, ${name}.`,
      `Evening, ${name}. What are we thinking about?`,
    ];
  return [`Late one, ${name}?`, `Night owl mode, ${name}?`];
};

const pick = <T,>(arr: T[]) => arr[Math.floor(Math.random() * arr.length)];

export default function GreetingWindow({ userName }: { userName: string }) {
  const [greeting, setGreeting] = useState<string | null>(null);

  useEffect(() => {
    const firstName = userName?.trim().split(/\s+/)[0] || "there";
    const hour = new Date().getHours();

    // 30% chance of appearing between time messages and empty state
    const pool =
      Math.random() < 0.3
        ? TIME_MESSAGES(firstName, hour)
        : EMPTY_STATE_MESSAGES(firstName);

    setGreeting(pick(pool));
  }, [userName]);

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
