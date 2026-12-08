// "Report a missing room": shown when a search finds nothing, so a room that
// isn't in the app yet can be added. The typed text fills in the room code.
// (The import windows open the same window from their class cards.)

import { useModalStore } from "../../store/modalStore";
import s from "./Reports.module.css";

type ReportMissingRoomButtonProps = {
  /** What the user searched for; may be empty. */
  roomCode: string;
};

export default function ReportMissingRoomButton({ roomCode }: ReportMissingRoomButtonProps) {
  const openModal = useModalStore((state) => state.openModal);
  return (
    <button
      type="button"
      className={s.inlineLink}
      // onMouseDown runs before the search box loses focus and hides the
      // dropdown, so the tap isn't lost on the way.
      onMouseDown={(event) => event.preventDefault()}
      onClick={() => openModal("reportMissingRoom", { category: "room", value: roomCode.trim() })}
    >
      Report a missing room
    </button>
  );
}
