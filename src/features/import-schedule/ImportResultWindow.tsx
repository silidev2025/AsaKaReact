// The Import result window: the classes read from the pasted schedule, to
// check before saving. Each card says whether its room is on the map. Wrong
// lines can be removed; lines that couldn't be read are listed at the end.
//
// The draft lives in src/store/myScheduleStore.ts, so it survives a detour
// to "Report missing room" and back.

import w from "../../components/Window.module.css";
import { countLabel } from "../../lib/format";
import { isKnownRoom } from "../../lib/scheduleImport";
import { useModalStore } from "../../store/modalStore";
import { useMyScheduleStore } from "../../store/myScheduleStore";
import { useProfileStore } from "../../store/profileStore";
import { showToast } from "../../store/toastStore";
import Timetable from "../schedule/Timetable";
import ClassCard from "./ClassCard";
import { useClassActions } from "./useClassActions";
import s from "./ImportSchedule.module.css";

export default function ImportResultWindow() {
  const draft = useMyScheduleStore((state) => state.draft);
  const savedCount = useMyScheduleStore((state) => state.classes.length);
  const hasProfile = useProfileStore((state) => state.profile !== null);
  const openModal = useModalStore((state) => state.openModal);
  const { showRoom, reportRoom } = useClassActions("importResult");

  if (!draft) {
    return (
      <div className={w.window}>
        <h2 className={w.title}>Import result</h2>
        <p className={w.note}>Nothing to check. Paste a schedule first.</p>
        <div className={w.actions}>
          <button type="button" className={w.primaryButton} onClick={() => openModal("importSchedule")}>
            Import schedule
          </button>
        </div>
      </div>
    );
  }

  const { classes, skippedLines } = draft;
  const foundRooms = classes.filter((importedClass) => isKnownRoom(importedClass.roomCode)).length;

  function handleSave() {
    useMyScheduleStore.getState().saveDraft();
    showToast(
      hasProfile ? "Schedule saved to your profile." : "Schedule saved on this device.",
      "success",
    );
    openModal("mySchedule");
  }

  return (
    <div className={w.window}>
      <header className={w.header}>
        <h2 className={w.title}>Check your classes</h2>
        <p className={w.subtitle}>
          Found {countLabel(classes.length, "class", "classes")}; {foundRooms} of them in rooms on the map. Remove
          anything that's wrong, then save.
        </p>
      </header>

      {classes.length > 0 && <Timetable classes={classes} />}

      <ul className={s.cards}>
        {classes.map((importedClass, index) => (
          <ClassCard
            // The list only shrinks from the user's taps, so the position
            // plus the code is a stable enough key here.
            key={`${index}-${importedClass.courseCode}-${importedClass.type}`}
            importedClass={importedClass}
            onShowRoom={showRoom}
            onReportRoom={reportRoom}
            onRemove={() => useMyScheduleStore.getState().removeFromDraft(index)}
          />
        ))}
      </ul>

      {skippedLines.length > 0 && (
        // <details> is a built-in fold-out: closed until the summary is tapped.
        <details className={s.skipped}>
          <summary>{countLabel(skippedLines.length, "line")} couldn't be read</summary>
          <ul>
            {skippedLines.map((line, index) => (
              <li key={index}>{line}</li>
            ))}
          </ul>
        </details>
      )}

      {savedCount > 0 && (
        <p className={w.notice}>
          Saving replaces your current schedule ({countLabel(savedCount, "class", "classes")}).
        </p>
      )}

      <div className={w.actions}>
        <button type="button" className={w.secondaryButton} onClick={() => openModal("importSchedule")}>
          Paste again
        </button>
        <button type="button" className={w.primaryButton} onClick={handleSave} disabled={classes.length === 0}>
          Save schedule
        </button>
      </div>
    </div>
  );
}
