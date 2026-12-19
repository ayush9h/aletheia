"use client";

import {
  BarChartIcon,
  ComponentInstanceIcon,
  GlobeIcon,
} from "@radix-ui/react-icons";
import { Check } from "lucide-react";
import type { ComponentType } from "react";
import type { AgentResponse } from "@/lib/api/user-data";
import { cn } from "@/lib/utils";
import { MENU_CONTENT, MENU_ITEM, MENU_LABEL } from "@/lib/menu";

const AGENT_ICONS: Record<string, ComponentType<{ className?: string }>> = {
  web_search_agent: GlobeIcon,
  visualize_agent: BarChartIcon,
};

// Short hints for people; the server descriptions are written for the planner
const AGENT_HINTS: Record<string, string> = {
  web_search_agent: "Search the web for current information",
  visualize_agent: "Turn data into a chart",
};

export const SLASH_MENU_ID = "chat-slash-menu";

type SlashMenuProps = {
  agents: AgentResponse[];
  tools: string[];
  activeIndex: number;
  onPick: (agentName: string) => void;
  onHover: (index: number) => void;
};

// Opened by typing "/" in the composer; the textarea keeps focus and drives the keys
export default function SlashMenu({
  agents,
  tools,
  activeIndex,
  onPick,
  onHover,
}: SlashMenuProps) {
  return (
    <div
      className={cn(
        MENU_CONTENT,
        "absolute inset-x-0 bottom-full z-20 mb-2 border bg-white dark:bg-stone-900",
      )}
    >
      <p className={MENU_LABEL}>Tools</p>

      <ul id={SLASH_MENU_ID} role="listbox" aria-label="Tools">
        {agents.map((agent, index) => {
          const Icon = AGENT_ICONS[agent.name] ?? ComponentInstanceIcon;

          return (
            <li
              key={agent.name}
              id={`${SLASH_MENU_ID}-${index}`}
              role="option"
              aria-selected={index === activeIndex}
              // mousedown, not click, so the textarea never loses focus
              onMouseDown={(event) => {
                event.preventDefault();
                onPick(agent.name);
              }}
              onMouseEnter={() => onHover(index)}
              className={cn(
                MENU_ITEM,
                index === activeIndex &&
                  "bg-stone-100 text-stone-900 dark:bg-stone-800 dark:text-stone-100",
              )}
            >
              <Icon className="h-4 w-4 shrink-0 self-start mt-0.5" />

              <span className="flex flex-1 flex-col">
                {agent.label}
                {AGENT_HINTS[agent.name] && (
                  <span className="text-xs text-stone-500 dark:text-stone-400">
                    {AGENT_HINTS[agent.name]}
                  </span>
                )}
              </span>

              {tools.includes(agent.name) && (
                <Check
                  aria-hidden="true"
                  className="size-4 !text-brand-600 dark:!text-brand-400"
                />
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
