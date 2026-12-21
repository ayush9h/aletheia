"use client";

import { useTheme } from "next-themes";
import { Trans, useT } from "next-i18next/client";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { ACCENTS, FONTS } from "@/features/settings/constants/appearance";
import { useAppearance } from "@/features/settings/hooks/useAppearance";
import {
  SELECT_TRIGGER,
  SettingRow,
  SettingSection,
  SettingsHeader,
} from "@/features/settings/components/settings-layout";
import { MENU_CONTENT, MENU_SELECT_ITEM } from "@/lib/menu";

export default function GeneralSettings() {
  const { t } = useT("settings", { keyPrefix: "general" });
  const { theme, setTheme, resolvedTheme } = useTheme();
  const [accent, setAccent] = useAppearance("accent", "blue");
  const [font, setFont] = useAppearance("font", "default");

  const isDark = (theme === "system" ? resolvedTheme : theme) === "dark";

  return (
    <div className="flex h-full min-h-0 flex-col">
      <SettingsHeader
        title={t("title")}
        description={t("description")}
      />

      <div className="min-h-0 flex-1 overflow-y-auto">
        <SettingSection title={t("appearance")}>
          <SettingRow
            title={t("darkMode")}
            description={
              <Trans
                t={t}
                i18nKey="darkModeHint"
                components={{ kbd: <kbd className="font-paragraph" /> }}
              />
            }
          >
            <Switch
              aria-label={t("darkMode")}
              checked={isDark}
              onCheckedChange={(checked) => setTheme(checked ? "dark" : "light")}
              className="cursor-pointer data-[state=checked]:bg-brand-600"
            />
          </SettingRow>

          <SettingRow title={t("accent")} description={t("accentHint")}>
            <Select value={accent} onValueChange={setAccent}>
              <SelectTrigger aria-label={t("accent")} className={SELECT_TRIGGER}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent position="popper" sideOffset={6} className={MENU_CONTENT}>
                {ACCENTS.map(({ id, swatch }) => (
                  <SelectItem key={id} value={id} className={MENU_SELECT_ITEM}>
                    <span className={`size-2.5 rounded-full ${swatch}`} />
                    {t(`accents.${id}`)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </SettingRow>

          <SettingRow title={t("font")} description={t("fontHint")}>
            <Select value={font} onValueChange={setFont}>
              <SelectTrigger aria-label={t("font")} className={SELECT_TRIGGER}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent position="popper" sideOffset={6} className={MENU_CONTENT}>
                {FONTS.map(({ id, label, family }) => (
                  <SelectItem key={id} value={id} style={{ fontFamily: family }} className={MENU_SELECT_ITEM}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </SettingRow>
        </SettingSection>
      </div>
    </div>
  );
}
