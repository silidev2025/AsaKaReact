// One class in the import result and My schedule windows:
//
//   CSIT340 (LEC) · G1                                  [Remove]
//   Industry Elective 1
//   TTh 1:00PM-2:30PM
//   ✓ GLE 201                               [Show on map]
//
// The last line says whether the room is on the campus map. If it isn't,
// it offers "Report missing room" instead, so it can be added.

import { CircleAlert, CircleCheck, Clock, X } from "lucide-react";
import w from "../../components/Window.module.css";
import { importedClassLabel, isKnownRoom, type ImportedClass } from "../../lib/scheduleImport";
import { splitSchedule } from "../../lib/schedule";
import s from "./ImportSchedule.module.css";

type ClassCardProps = {
  importedClass: ImportedClass;
  onShowRoom: (roomCode: string) => void;
  onReportRoom: (roomCode: string) => void;
  onRemove: () => void;
};

export default function ClassCard({ importedClass, onShowRoom, onReportRoom, onRemove }: ClassCardProps) {
  const { roomCode, section, courseTitle, schedule } = importedClass;
  const label = importedClassLabel(importedClass);
  const meetings = splitSchedule(schedule);

  return (
    <li className={s.card}>
      <div className={s.cardTop}>
        <strong className={s.cardTitle}>
          {label}
          {section && <span className={s.cardSection}> · {section}</span>}
        </strong>
        <button
          type="button"
          className={s.removeButton}
          aria-label={`Remove ${label}`}
          title="Remove"
          onClick={onRemove}
        >
          <X size={16} aria-hidden />
        </button>
      </div>

      {courseTitle && <p className={s.cardText}>{courseTitle}</p>}
      <p className={s.cardText}>
        <Clock size={14} aria-hidden className={s.cardIcon} />
        {meetings.length > 0 ? meetings.join(", ") : "No time given"}
      </p>

      {roomCode === "" ? (
        <p className={s.roomLine}>
          <CircleAlert size={16} aria-hidden className={s.roomMissing} />
          No room given
        </p>
      ) : isKnownRoom(roomCode) ? (
        <p className={s.roomLine}>
          <CircleCheck size={16} aria-hidden className={s.roomFound} />
          {roomCode}
          <button type="button" className={w.textButton} onClick={() => onShowRoom(roomCode)}>
            Show on map
          </button>
        </p>
      ) : (
        <p className={s.roomLine}>
          <CircleAlert size={16} aria-hidden className={s.roomMissing} />
          {roomCode} isn't on the map yet
          <button type="button" className={w.textButton} onClick={() => onReportRoom(roomCode)}>
            Report missing room
          </button>
        </p>
      )}
    </li>
  );
}
