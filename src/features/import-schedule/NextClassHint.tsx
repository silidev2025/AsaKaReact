// "Next class: CSIT340 · Today 1:00 PM · GLE 201" in the search dropdown,
// when a schedule is saved. Tapping it shows the room on the map (or opens
// My schedule if the room isn't on the map).
//
// The time is worked out when the dropdown draws; it isn't a live clock,
// which is fine for a hint that's read at a glance.

import { CalendarClock } from "lucide-react";
import { findNextClass, isKnownRoom } from "../../lib/scheduleImport";
import { useModalStore } from "../../store/modalStore";
import { useMyScheduleStore } from "../../store/myScheduleStore";
import { useQueryStore } from "../../store/queryStore";
import directoryStyles from "../directory/Directory.module.css";

export default function NextClassHint() {
  const classes = useMyScheduleStore((state) => state.classes);
  const selectResult = useQueryStore((state) => state.selectResult);
  const openModal = useModalStore((state) => state.openModal);

  const next = findNextClass(classes);
  if (!next) return null;

  const { importedClass, when, startTime } = next;
  const canShowRoom = isKnownRoom(importedClass.roomCode);

  function handleClick() {
    if (canShowRoom) selectResult({ category: "room", value: importedClass.roomCode });
    else openModal("mySchedule");
  }

  return (
    // The same row style as "Browse all buildings" below it.
    <button type="button" className={directoryStyles.openButton} onClick={handleClick}>
      <CalendarClock size={20} aria-hidden />
      <span>
        {when === "Now" ? "In class now" : "Next class"}: {importedClass.courseCode}
        {when !== "Now" && ` · ${when} ${startTime}`}
        {importedClass.roomCode && ` · ${importedClass.roomCode}`}
      </span>
    </button>
  );
}
