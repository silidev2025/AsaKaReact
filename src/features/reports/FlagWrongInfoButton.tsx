// "Flag wrong info" at the bottom of the room and building panels. Opens
// the FlagWrongInfo window about that room or building.

import { Flag } from "lucide-react";
import type { SearchItem } from "../../lib/search";
import { useModalStore } from "../../store/modalStore";
import s from "./Reports.module.css";

type FlagWrongInfoButtonProps = {
  /** The room or building the report is about. */
  item: SearchItem;
};

export default function FlagWrongInfoButton({ item }: FlagWrongInfoButtonProps) {
  const openModal = useModalStore((state) => state.openModal);
  return (
    <button type="button" className={s.flagButton} onClick={() => openModal("flagWrongInfo", item)}>
      <Flag size={14} aria-hidden />
      Something wrong here? Flag it
    </button>
  );
}
