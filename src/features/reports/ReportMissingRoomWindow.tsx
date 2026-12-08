// The Report missing room window: tell the YourRoute team about a room the
// app doesn't have, so it can be added to the map and search.
//
//   Room code ..... filled in from the search or the imported class
//   Building ...... from the buildings on the map, or "Not sure"
//   Floor ......... from src/data/report-options.json
//   How to find it  optional directions, which help the team the most

import { useState, type FormEvent } from "react";
import w from "../../components/Window.module.css";
import { LIST_LIMITS } from "../../config/lists";
import { BUILDINGS, findRoom, getBuildingDisplayName } from "../../lib/campus";
import { REPORT_FLOORS } from "../../lib/reportOptions";
import { normalizeRoomCode } from "../../lib/scheduleImport";
import { useModalStore } from "../../store/modalStore";
import { useSubmitReport } from "./useSubmitReport";

/** Building names A to Z for the list. */
const BUILDING_CHOICES = [...BUILDINGS].sort((a, b) => a.name.localeCompare(b.name));

/** The building a typed room code starts with, like "NGE" for "NGE 405". */
function guessBuilding(roomCode: string) {
  const letters = normalizeRoomCode(roomCode).split(" ")[0];
  const building = BUILDINGS.find((building) => building.name.toUpperCase() === letters);
  return building ? building.name : "";
}

export default function ReportMissingRoomWindow() {
  const subject = useModalStore((state) => state.subject);
  const startingCode = subject?.category === "room" ? subject.value : "";
  // Starting values come from the subject. useState only uses them on the
  // first render, which is what's wanted: the user's edits then win.
  const [roomCode, setRoomCode] = useState(startingCode);
  const [buildingName, setBuildingName] = useState(() => guessBuilding(startingCode));
  const [floor, setFloor] = useState("");
  const [details, setDetails] = useState("");
  const { submit, isSending, error } = useSubmitReport();

  // "gle201" becomes "GLE 201", the way rooms are written on the map.
  const cleanCode = normalizeRoomCode(roomCode);
  const alreadyKnown = findRoom(cleanCode) !== undefined;

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    void submit({
      kind: "missing-room",
      subject: cleanCode,
      subjectCategory: "room",
      problem: "",
      details: details.trim(),
      suggestion: "",
      buildingName,
      floor,
    });
  }

  return (
    <div className={w.window}>
      <header className={w.header}>
        <h2 className={w.title}>Report a missing room</h2>
        <p className={w.subtitle}>Tell us where it is and we'll add it to the map and search.</p>
      </header>

      <form className={w.form} onSubmit={handleSubmit}>
        <label className={w.field}>
          <span className={w.label}>Room code</span>
          <input
            className={w.input}
            value={roomCode}
            onChange={(event) => {
              setRoomCode(event.target.value);
              // Guess the building as they type, unless they picked one.
              if (!buildingName) setBuildingName(guessBuilding(event.target.value));
            }}
            placeholder="NGE 405"
            maxLength={40}
            autoCapitalize="characters"
            required
          />
          {alreadyKnown && (
            <p className={w.hint}>That room is already on the map. You can still flag wrong info from its panel.</p>
          )}
        </label>

        <label className={w.field}>
          <span className={w.label}>Building</span>
          <select className={w.select} value={buildingName} onChange={(event) => setBuildingName(event.target.value)}>
            <option value="">Not sure</option>
            {BUILDING_CHOICES.map((building) => (
              <option key={building.name} value={building.name}>
                {getBuildingDisplayName(building)}
                {building.fullName ? ` (${building.name})` : ""}
              </option>
            ))}
          </select>
        </label>

        <label className={w.field}>
          <span className={w.label}>
            Floor <span className={w.optional}>(optional)</span>
          </span>
          <select className={w.select} value={floor} onChange={(event) => setFloor(event.target.value)}>
            <option value="">Pick a floor</option>
            {REPORT_FLOORS.map((floorName) => (
              <option key={floorName} value={floorName}>
                {floorName}
              </option>
            ))}
          </select>
        </label>

        <label className={w.field}>
          <span className={w.label}>
            How to find it <span className={w.optional}>(optional)</span>
          </span>
          <textarea
            className={w.textarea}
            value={details}
            onChange={(event) => setDetails(event.target.value)}
            maxLength={LIST_LIMITS.maxReportDetails}
            placeholder="For example: take the right stairs to the 4th floor; it's the third door on the left."
          />
        </label>

        {error && (
          <p className={w.error} role="alert">
            {error}
          </p>
        )}

        <div className={w.actions}>
          <button type="submit" className={w.primaryButton} disabled={isSending || cleanCode === ""}>
            {isSending ? "Sending…" : "Send report"}
          </button>
        </div>
      </form>
    </div>
  );
}
