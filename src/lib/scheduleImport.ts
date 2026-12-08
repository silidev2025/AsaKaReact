// Reads a class schedule the student pastes in (the ImportSchedule
// feature) and turns it into a list of classes. Plain functions, no React.
//
// How the text is read:
//
//   1. One class per line. Empty lines and the table's header row are skipped.
//
//   2. Each line is cut into columns: at tabs (a table copied from the
//      student portal or a spreadsheet), at commas (a CSV file), or else at
//      two or more spaces.
//
//   3. Each column is recognized by how it looks:
//
//        TTh 01:00PM-02:30PM ... schedule (days, then a time range)
//        LEC / LAB ............. class type
//        TBA ................... no room yet
//        CSIT340, GE 103 ....... course code: letters then a number,
//                                written BEFORE the schedule
//        GLE 201, NGE 405 ...... room: letters then a number, written AFTER
//                                the schedule (or any room on the map)
//        3 ..................... units (not needed)
//        G1, F3 ................ section: one letter and a number
//        anything else ......... course title (the first one found)
//
//   4. A line with a schedule but no course code is another meeting of the
//      class above it, like its lab. It copies what it leaves out (course
//      code, title, section, type, room) from that class.

import { findRoom } from "./campus";
import { getClassLabel, parseMeeting, splitSchedule } from "./schedule";

/** One class, the same shape the server saves (backend ScheduleEntry). */
export type ImportedClass = {
  courseCode: string;
  courseTitle: string;
  section: string;
  /** "LEC", "LAB", or "" when not given. */
  type: string;
  /** Like "TTh 01:00PM-02:30PM", several joined by commas; "" if unknown. */
  schedule: string;
  /** Like "GLE 201"; "" if not given or "TBA". */
  roomCode: string;
};

export type ImportResult = {
  classes: ImportedClass[];
  /** Lines that had text but no class in them, shown to the student. */
  skippedLines: string[];
};

/** Letters, maybe a space or a dash, then a number: "CSIT340", "GE 103", "GLE 201". */
const CODE = /^[A-Za-z]{2,8}[\s-]?\d{1,4}[A-Za-z]?$/;

/** One letter and up to two digits: "G1", "F3". */
const SECTION = /^[A-Za-z]\d{0,2}$/;

/** A plain number, like "3" or "3.0". */
const UNITS = /^\d+(\.\d+)?$/;

/** Words that mean "no room yet". */
const NO_ROOM = ["TBA", "TBD", "NONE", "ONLINE"];

/** Words found in a table's header row, like "Subject Code  Description  Schedule". */
const HEADER_WORDS = /\b(code|description|schedule)\b/i;

/** "gle201", "GLE-201" and "gle  201" all become "GLE 201". */
export function normalizeRoomCode(text: string) {
  // Capitals, then exactly one space between the letters and the number.
  return text.trim().toUpperCase().replace(/^([A-Z]+)[\s-]*(\d)/, "$1 $2");
}

/** True for "TTh 01:00PM-02:30PM", or several meetings joined by commas. */
function isSchedule(text: string) {
  const meetings = splitSchedule(text);
  return meetings.length > 0 && meetings.every((meeting) => parseMeeting(meeting) !== null);
}

/** Cuts a line into columns (step 2 at the top of this file). */
function splitColumns(line: string) {
  if (line.includes("\t")) return line.split("\t");
  if (line.includes(",")) return line.split(",");
  return line.split(/ {2,}/);
}

/** Reads one line into a class (step 3). Columns it can't use are ignored. */
function readLine(line: string): ImportedClass {
  const found: ImportedClass = {
    courseCode: "",
    courseTitle: "",
    section: "",
    type: "",
    schedule: "",
    roomCode: "",
  };
  let afterSchedule = false;

  for (const column of splitColumns(line)) {
    // CSV files may put a column in quotes: "Science, Technology and Society".
    const cell = column.replaceAll('"', "").trim();
    const upper = cell.toUpperCase();
    if (cell === "") continue;

    if (isSchedule(cell)) {
      found.schedule = found.schedule === "" ? cell : `${found.schedule},${cell}`;
      afterSchedule = true;
    } else if (upper === "LEC" || upper === "LECTURE") {
      found.type = "LEC";
    } else if (upper === "LAB" || upper === "LABORATORY") {
      found.type = "LAB";
    } else if (NO_ROOM.includes(upper)) {
      // No room yet: roomCode stays "".
    } else if (findRoom(normalizeRoomCode(cell))) {
      found.roomCode = normalizeRoomCode(cell);
    } else if (CODE.test(cell) && !afterSchedule && found.courseCode === "") {
      found.courseCode = upper.replace(/\s+/g, " ");
    } else if (CODE.test(cell) && afterSchedule) {
      found.roomCode = normalizeRoomCode(cell);
    } else if (UNITS.test(cell)) {
      // Units: not needed.
    } else if (SECTION.test(cell) && found.section === "") {
      found.section = upper;
    } else if (found.courseTitle === "") {
      found.courseTitle = cell;
    }
  }
  return found;
}

/** Reads pasted text into classes. See the note at the top of this file. */
export function parseScheduleText(text: string): ImportResult {
  const classes: ImportedClass[] = [];
  const skippedLines: string[] = [];

  for (const rawLine of text.split("\n")) {
    const line = rawLine.trim();
    if (line === "") continue;

    const found = readLine(line);
    const previous = classes[classes.length - 1];

    if (found.courseCode !== "") {
      classes.push(found);
    } else if (found.schedule !== "" && previous) {
      // Step 4: another meeting of the class above.
      classes.push({
        courseCode: previous.courseCode,
        courseTitle: previous.courseTitle,
        section: previous.section,
        type: found.type || previous.type,
        schedule: found.schedule,
        roomCode: found.roomCode || previous.roomCode,
      });
    } else if (!HEADER_WORDS.test(line)) {
      // Not a class and not the header row: show it so the student can check.
      skippedLines.push(line);
    }
  }

  return { classes, skippedLines };
}

/** True if the class's room is on the campus map (and so can be found). */
export function isKnownRoom(roomCode: string) {
  return roomCode !== "" && findRoom(roomCode) !== undefined;
}

/**
 * Turns saved JSON (from this device or the server) back into classes.
 * Rows without a course code are dropped; missing fields become "".
 */
export function toImportedClasses(value: unknown): ImportedClass[] {
  if (!Array.isArray(value)) return [];
  const classes: ImportedClass[] = [];
  for (const row of value as Partial<ImportedClass>[]) {
    if (!row || typeof row.courseCode !== "string" || row.courseCode === "") continue;
    classes.push({
      courseCode: row.courseCode,
      courseTitle: row.courseTitle ?? "",
      section: row.section ?? "",
      type: row.type ?? "",
      schedule: row.schedule ?? "",
      roomCode: row.roomCode ?? "",
    });
  }
  return classes;
}

/** "CSIT340 (LEC)", the same label the timetable uses. */
export function importedClassLabel(importedClass: ImportedClass) {
  return getClassLabel(importedClass);
}

// ---------- The next class, for the hint in the search dropdown ----------

export type NextClass = {
  importedClass: ImportedClass;
  /** "Now", "Today", "Tomorrow", or a day like "Monday". */
  when: string;
  /** Like "1:00 PM". */
  startTime: string;
};

/** The timetable counts Monday as day 0 (see parseMeeting in schedule.ts). */
const DAY_NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const MINUTES_IN_A_DAY = 24 * 60;
const MINUTES_IN_A_WEEK = 7 * MINUTES_IN_A_DAY;

/** 13.5 (half past one in the afternoon) becomes "1:30 PM". */
function formatTime(hour: number) {
  const wholeHour = Math.floor(hour);
  const minutes = Math.round((hour - wholeHour) * 60);
  const period = wholeHour >= 12 ? "PM" : "AM";
  const hour12 = wholeHour % 12 === 0 ? 12 : wholeHour % 12;
  return `${hour12}:${String(minutes).padStart(2, "0")} ${period}`;
}

/**
 * The class happening now, or else the next one to start. Null when no
 * class has a readable schedule.
 *
 * Every time is counted in minutes from Monday 12:00 AM, so "how long until
 * this class starts" is one subtraction. A class that is on right now
 * counts as 0 minutes away, and one that already ended this week is moved
 * to next week. The smallest wait wins.
 */
export function findNextClass(classes: ImportedClass[], now = new Date()): NextClass | null {
  // getDay() counts Sunday as 0; this makes Monday 0 and Sunday 6.
  const today = (now.getDay() + 6) % 7;
  const minuteNow = today * MINUTES_IN_A_DAY + now.getHours() * 60 + now.getMinutes();

  let best: { importedClass: ImportedClass; day: number; startHour: number; wait: number } | null = null;

  for (const importedClass of classes) {
    for (const meetingText of splitSchedule(importedClass.schedule)) {
      const meeting = parseMeeting(meetingText);
      if (!meeting) continue;

      for (const day of meeting.dayIndexes) {
        const start = day * MINUTES_IN_A_DAY + meeting.startHour * 60;
        const end = day * MINUTES_IN_A_DAY + meeting.endHour * 60;

        let wait = start - minuteNow;
        if (minuteNow >= start && minuteNow < end) wait = 0; // on right now
        else if (wait < 0) wait += MINUTES_IN_A_WEEK; // already over: next week

        if (!best || wait < best.wait) {
          best = { importedClass, day, startHour: meeting.startHour, wait };
        }
      }
    }
  }

  if (!best) return null;

  let when = DAY_NAMES[best.day] ?? "";
  if (best.wait === 0) when = "Now";
  else if (best.day === today && best.wait < MINUTES_IN_A_DAY) when = "Today";
  else if (best.day === (today + 1) % 7) when = "Tomorrow";

  return { importedClass: best.importedClass, when, startTime: formatTime(best.startHour) };
}
