// The My schedule window: the saved schedule as a weekly timetable, and
// each class with a link to its room. Opened from Settings, the next-class
// hint in the search dropdown, and after saving an import.

import w from "../../components/Window.module.css";
import { useConfirmStep } from "../../hooks/useConfirmStep";
import { cx } from "../../lib/cx";
import { countLabel } from "../../lib/format";
import { useModalStore } from "../../store/modalStore";
import { useMyScheduleStore } from "../../store/myScheduleStore";
import { useProfileStore } from "../../store/profileStore";
import Timetable from "../schedule/Timetable";
import ClassCard from "./ClassCard";
import { useClassActions } from "./useClassActions";
import s from "./ImportSchedule.module.css";

export default function MyScheduleWindow() {
  const classes = useMyScheduleStore((state) => state.classes);
  const unsynced = useMyScheduleStore((state) => state.unsynced);
  const hasProfile = useProfileStore((state) => state.profile !== null);
  const openModal = useModalStore((state) => state.openModal);
  const { showRoom, reportRoom } = useClassActions("mySchedule");
  const confirmClear = useConfirmStep();

  if (classes.length === 0) {
    return (
      <div className={w.window}>
        <header className={w.header}>
          <h2 className={w.title}>My schedule</h2>
          <p className={w.subtitle}>No schedule yet. Import your study load to see where each class is.</p>
        </header>
        <div className={w.actions}>
          <button type="button" className={w.primaryButton} onClick={() => openModal("importSchedule")}>
            Import schedule
          </button>
        </div>
      </div>
    );
  }

  function handleClear() {
    if (!confirmClear.armed) {
      confirmClear.arm();
      return;
    }
    useMyScheduleStore.getState().clearSchedule();
    confirmClear.disarm();
  }

  return (
    <div className={w.window}>
      <header className={w.header}>
        <h2 className={w.title}>My schedule</h2>
        <p className={w.subtitle}>
          {countLabel(classes.length, "class", "classes")}.{" "}
          {hasProfile
            ? unsynced
              ? "Saved here; it goes to your profile when you're online."
              : "Saved to your profile."
            : "Saved on this device only."}
        </p>
      </header>

      <Timetable classes={classes} />

      <ul className={s.cards}>
        {classes.map((importedClass, index) => (
          <ClassCard
            key={`${index}-${importedClass.courseCode}-${importedClass.type}`}
            importedClass={importedClass}
            onShowRoom={showRoom}
            onReportRoom={reportRoom}
            onRemove={() => useMyScheduleStore.getState().removeClass(index)}
          />
        ))}
      </ul>

      <div className={w.actions}>
        <button type="button" className={cx(w.dangerButton, confirmClear.armed && w.armed)} onClick={handleClear}>
          {confirmClear.armed ? "Tap again to clear" : "Clear schedule"}
        </button>
        <button type="button" className={w.primaryButton} onClick={() => openModal("importSchedule")}>
          Import again
        </button>
      </div>
    </div>
  );
}
