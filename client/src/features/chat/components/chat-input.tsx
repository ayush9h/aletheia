"use client";

// ChatInput renders the primary message composer

import { Fragment, useMemo, useRef, useState } from "react";
import {
  ArrowRightIcon,
  Cross2Icon,
  CaretDownIcon,
} from "@radix-ui/react-icons";
import { Check, LoaderCircle, Mic, Square } from "lucide-react";
import TextareaAutosize from "react-textarea-autosize";
import Image from "next/image";
import { useT } from "next-i18next/client";
import { LANGUAGES } from "@/lib/i18n/config";

import type { inputProps as ChatInputProps } from "@/features/chat/types/chats.types";
import { useSpeechToText } from "@/features/voice/hooks/useSpeechToText";
import SlashMenu, {
  SLASH_MENU_ID,
} from "@/features/chat/components/slash-menu";
import { GhostNote } from "@/features/chat/components/ghost-mode";
import { MODEL_GROUPS } from "@/features/chat/config/models";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import AppTooltip from "@/components/ui/app-tooltip";
import { cn, getWeeklyResetDate } from "@/lib/utils";
import {
  MENU_CONTENT,
  MENU_ITEM,
  MENU_LABEL,
  MENU_SEPARATOR,
} from "@/lib/menu";
import { Button } from "@/components/ui/button";

export default function ChatInput(props: ChatInputProps) {
  const { t, i18n } = useT("chat");
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const optionList = props.tools;

  const setOptionList = (tools: string[]) => {
    props.dispatch({
      type: "SET_TOOLS",
      payload: tools,
    });
  };

  const currentModel = useMemo(() => {
    return (
      MODEL_GROUPS.flatMap((group) => group.models).find(
        (model) => model.value === props.selectedModel
      )?.label ?? t("input.selectModel")
    );
  }, [props.selectedModel, t]);

  const {
    isListening,
    isSupported: isSpeechSupported,
    toggle: toggleSpeechRecognition,
    cancel: cancelSpeechRecognition,
  } = useSpeechToText({
    value: props.value,
    onChange: props.onChange,
    language:
      LANGUAGES.find((l) => l.code === i18n.resolvedLanguage)?.speech ?? "en-US",
  });

  const usage = props.usage;
  const usageRatio = usage ? usage.tokens_used / usage.token_limit : 0;
  const capReached = usageRatio >= 1;
  const showUsageWarning = !!usage && usageRatio >= 0.8;
  const resetDate = getWeeklyResetDate().toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });

  const handleSend = () => {
    if (!props.value.trim() || capReached || props.isStreaming) {
      return;
    }

    cancelSpeechRecognition();
    props.onSend();
  };

  // Hiding the 80% warning should not also hide the cap warning that follows it
  const [dismissedWarning, setDismissedWarning] = useState<boolean | null>(
    null
  );
  const warningVisible = showUsageWarning && dismissedWarning !== capReached;
 
  const slashMatch = props.ghost ? null : props.value.match(/(?:^|\s)\/(\w*)$/);
  const slashQuery = slashMatch?.[1].toLowerCase() ?? "";
  const slashAgents = slashMatch
    ? props.agents.filter(
        (agent) =>
          agent.label.toLowerCase().includes(slashQuery) ||
          agent.name.includes(slashQuery)
      )
    : [];
  const [slashClosed, setSlashClosed] = useState(false);
  const [slashIndex, setSlashIndex] = useState(0);
  const slashOpen = !slashClosed && slashAgents.length > 0;
  const activeSlashIndex = Math.min(slashIndex, slashAgents.length - 1);

  const pickAgent = (agentName: string) => {
    setOptionList(
      optionList.includes(agentName)
        ? optionList.filter((toolKey) => toolKey !== agentName)
        : [...optionList, agentName]
    );
    // Drop the typed "/query" from the message
    props.onChange(props.value.slice(0, -(slashQuery.length + 1)));
    textareaRef.current?.focus();
  };

  return (
    <div className="font-paragraph mx-auto w-full max-w-3xl px-3 sm:px-4 md:px-0">
      {/* Weekly token usage warning */}
      {warningVisible && (
        <div
          role="status"
          className={[
            "mb-2 flex items-center gap-2 rounded-xl border py-1.5 pl-4 pr-1.5 text-xs",
            capReached
              ? "dark:bg-red-950/30 border-red-200 bg-red-50 text-red-700 dark:border-red-900 dark:text-red-400"
              : "dark:bg-amber-950/30 border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900 dark:text-amber-400",
          ].join(" ")}
        >
          <span className="flex-1">
            {capReached
              ? t("input.capReached", {
                  limit: usage.token_limit.toLocaleString(),
                  date: resetDate,
                })
              : t("input.capWarning", {
                  percent: Math.floor(usageRatio * 100),
                  used: usage.tokens_used.toLocaleString(),
                  limit: usage.token_limit.toLocaleString(),
                })}
          </span>

          <button
            type="button"
            onClick={() => setDismissedWarning(capReached)}
            aria-label={t("input.dismissWarning")}
            className="max-md:after:absolute max-md:after:-inset-2 relative flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-md opacity-70 transition-opacity hover:opacity-100"
          >
            <Cross2Icon className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      <div className="relative">
        {slashOpen && (
          <SlashMenu
            agents={slashAgents}
            tools={optionList}
            activeIndex={activeSlashIndex}
            onPick={pickAgent}
            onHover={setSlashIndex}
          />
        )}

        <div className="has-[textarea:focus-visible]:border-stone-400 has-[textarea:focus-visible]:ring-2 has-[textarea:focus-visible]:ring-stone-300/60 dark:has-[textarea:focus-visible]:border-stone-500 dark:has-[textarea:focus-visible]:ring-stone-600/50 flex flex-col rounded-2xl border border-stone-200/80 bg-white shadow-[0_1px_4px_rgba(0,0,0,0.025)] transition-[border-color,box-shadow] dark:border-stone-700/50 dark:bg-stone-800/50 dark:shadow-none">
          {/* User Input */}
          <TextareaAutosize
            ref={textareaRef}
            value={props.value}
            onChange={(event) => {
              props.onChange(event.target.value);
              setSlashClosed(false);
              setSlashIndex(0);
            }}
            onKeyDown={(event) => {
              if (slashOpen) {
                const count = slashAgents.length;

                if (event.key === "ArrowDown" || event.key === "ArrowUp") {
                  event.preventDefault();
                  setSlashIndex(
                    (activeSlashIndex +
                      (event.key === "ArrowDown" ? 1 : -1) +
                      count) %
                      count
                  );
                  return;
                }

                if (
                  (event.key === "Enter" || event.key === "Tab") &&
                  !event.shiftKey &&
                  !event.nativeEvent.isComposing
                ) {
                  event.preventDefault();
                  pickAgent(slashAgents[activeSlashIndex].name);
                  return;
                }

                if (event.key === "Escape") {
                  event.preventDefault();
                  setSlashClosed(true);
                  return;
                }
              }

              if (
                event.key === "Enter" &&
                !event.shiftKey &&
                !event.nativeEvent.isComposing
              ) {
                event.preventDefault();
                handleSend();
              }
            }}
            className="w-full resize-none overflow-y-auto bg-transparent px-3 pb-1 pt-3.5 text-base text-stone-900 outline-none placeholder:text-stone-400 dark:text-stone-100 dark:placeholder:text-stone-500 sm:px-4 md:text-sm"
            minRows={1}
            maxRows={6}
            placeholder={
              isListening
                ? t("input.listening")
                : props.ghost
                ? t("input.placeholderGhost")
                : t("input.placeholder")
            }
            aria-label={t("input.message")}
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={slashOpen}
            aria-controls={slashOpen ? SLASH_MENU_ID : undefined}
            aria-activedescendant={
              slashOpen ? `${SLASH_MENU_ID}-${activeSlashIndex}` : undefined
            }
          />

          {/* Bottom toolbar */}
          <div className="flex min-w-0 items-center gap-2 px-2 pb-2 pt-1">
            {/* Tools */}
            <div className="[&::-webkit-scrollbar]:hidden flex min-w-0 flex-1 items-center gap-2 overflow-x-auto [scrollbar-width:none]">
              {optionList.map((item) => {
                const agent = props.agents.find(
                  (option) => option.name === item
                );

                if (!agent) {
                  return null;
                }

                return (
                  <div
                    key={item}
                    className="bg-brand-100 text-brand-600 dark:bg-brand-950/50 dark:text-brand-400 flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-xs"
                  >
                    <span className="max-w-24 truncate sm:max-w-none">
                      {agent.label}
                    </span>

                    <button
                      type="button"
                      onClick={() =>
                        setOptionList(
                          optionList.filter((toolKey) => toolKey !== item)
                        )
                      }
                      className="text-brand-600 hover:text-brand-800 dark:text-brand-400 dark:hover:text-brand-300 relative ml-1 shrink-0 cursor-pointer after:absolute after:-inset-3.5"
                      aria-label={t("input.removeTool", { tool: agent.label })}
                    >
                      <Cross2Icon className="h-4 w-4" />
                    </button>
                  </div>
                );
              })}
            </div>

            {/* Fixed controls */}
            <div className="flex shrink-0 items-center gap-1">
              {/* Model selector */}
              <DropdownMenu>
                <AppTooltip label={t("input.chooseModel")}>
                  <DropdownMenuTrigger asChild>
                    <button
                      type="button"
                      className="font-paragraph max-w-28 max-md:after:absolute max-md:after:-inset-1.5 relative flex h-8 shrink-0 cursor-pointer items-center gap-1 rounded-md px-2 text-sm text-stone-600 transition-colors hover:bg-stone-100 dark:text-stone-300 dark:hover:bg-stone-800 sm:max-w-none sm:px-2.5"
                    >
                      <span className="truncate">{currentModel}</span>

                      <CaretDownIcon className="h-3.5 w-3.5 shrink-0 text-stone-400 dark:text-stone-500" />
                    </button>
                  </DropdownMenuTrigger>
                </AppTooltip>

                <DropdownMenuContent
                  align="end"
                  sideOffset={8}
                  // Portals escape the ghost surface, so re-skin this one by hand
                  className={`${MENU_CONTENT} w-60 ${
                    props.ghost
                      ? "ghost-surface dark border-stone-700/60 bg-stone-900"
                      : ""
                  }`}
                >
                  {MODEL_GROUPS.map((group, index) => (
                    <Fragment key={group.provider}>
                      {index > 0 && (
                        <DropdownMenuSeparator className={MENU_SEPARATOR} />
                      )}

                      <DropdownMenuLabel className={MENU_LABEL}>
                        <Image
                          src={group.url}
                          alt=""
                          width={12}
                          height={12}
                          className="h-3 w-3"
                        />

                        {group.provider}
                      </DropdownMenuLabel>

                      {group.models.map((model) => (
                        <DropdownMenuItem
                          key={model.value}
                          onSelect={() => {
                            props.setSelectedModel(model.value);
                          }}
                          // Indent so model names sit under the provider name, not its logo
                          className={cn(MENU_ITEM, "pl-[1.875rem]")}
                        >
                          <span className="flex-1">{model.label}</span>

                          {props.selectedModel === model.value && (
                            <Check
                              aria-hidden="true"
                              className="size-4 text-brand-600 dark:text-brand-400"
                            />
                          )}
                        </DropdownMenuItem>
                      ))}
                    </Fragment>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>

              {/* Microphone */}
              {isSpeechSupported && (
                <AppTooltip
                  label={isListening ? t("input.stopVoice") : t("input.startVoice")}
                >
                  <button
                    type="button"
                    onClick={toggleSpeechRecognition}
                    aria-label={
                      isListening ? t("input.stopVoice") : t("input.startVoice")
                    }
                    aria-pressed={isListening}
                    className={[
                      "max-md:after:absolute max-md:after:-inset-1.5 relative flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-md transition-colors",
                      isListening
                        ? "dark:bg-red-950/50 dark:hover:bg-red-950/70 bg-red-100 text-red-600 hover:bg-red-200 dark:text-red-400"
                        : "text-stone-600 hover:bg-stone-100 dark:text-stone-300 dark:hover:bg-stone-800",
                    ].join(" ")}
                  >
                    {isListening ? (
                      <Square className="h-3.5 w-3.5" fill="currentColor" />
                    ) : (
                      <Mic className="h-4 w-4" />
                    )}
                  </button>
                </AppTooltip>
              )}

              {/* Send; a spinner while an answer streams, so a second send waits */}
              <AppTooltip
                label={props.isStreaming ? t("input.answering") : t("input.send")}
              >
                <Button
                  type="button"
                  onClick={handleSend}
                  disabled={
                    props.isStreaming || !props.value.trim() || capReached
                  }
                  aria-busy={props.isStreaming}
                  className={`bg-brand-600 hover:bg-brand-700 max-md:after:absolute max-md:after:-inset-2 relative flex h-7 w-7 shrink-0 items-center justify-center rounded-lg p-0 disabled:cursor-not-allowed ${
                    props.isStreaming
                      ? "disabled:opacity-100"
                      : "cursor-pointer disabled:opacity-50"
                  }`}
                  aria-label={props.isStreaming ? t("input.answering") : t("input.send")}
                >
                  {props.isStreaming ? (
                    <LoaderCircle className="h-3.5 w-3.5 animate-spin text-white motion-reduce:animate-none" />
                  ) : (
                    <ArrowRightIcon className="h-3.5 w-3.5 text-white" />
                  )}
                </Button>
              </AppTooltip>
            </div>
          </div>
        </div>
      </div>

      {/* Disclaimer */}
      {props.ghost ? (
        <GhostNote />
      ) : (
        <p className="font-paragraph mt-2 text-center text-[11px] leading-4 text-stone-500 dark:text-stone-400 sm:text-xs">
          {t("input.disclaimer")}
        </p>
      )}
    </div>
  );
}
