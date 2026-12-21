import { FaceIcon } from "@radix-ui/react-icons";
import { DatabaseIcon, Settings2 } from "lucide-react";

// label is an i18n key in the settings namespace
export const SETTING_SECTIONS = [
  {id:'general', label:'general.title', icon: Settings2},
  { id: "personalization", label: "personalization.title", icon: FaceIcon },
  { id: "data-controls", label: "dataControls.title", icon: DatabaseIcon },
];
