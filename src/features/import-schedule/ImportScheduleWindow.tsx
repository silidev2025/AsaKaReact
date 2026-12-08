// The Import schedule window: paste a study load (or pick a .txt / .csv
// file), and the app reads the classes out of it (src/lib/scheduleImport.ts).
// The result opens in the Import result window for checking before saving.
//
// Nothing is sent anywhere while reading: the text stays on the device. Only
// the classes the student saves go to their profile, if they have one.

import { useRef, useState, type ChangeEvent } from "react";
import { FileText } from "lucide-react";
import w from "../../components/Window.module.css";
import { LIST_LIMITS } from "../../config/lists";
// "?raw" is a Vite feature: it imports a file's text as a string.
import exampleText from "../../data/schedule-example.txt?raw";
import { cx } from "../../lib/cx";
import { parseScheduleText } from "../../lib/scheduleImport";
import { useModalStore } from "../../store/modalStore";
import { useMyScheduleStore } from "../../store/myScheduleStore";
import s from "./ImportSchedule.module.css";

/** Files bigger than this aren't a class schedule; reading them could freeze the page. */
const MAX_FILE_BYTES = 200_000;

export default function ImportScheduleWindow() {
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  // A ref reaches the hidden file input, to open the file picker from a button.
  const fileInputRef = useRef<HTMLInputElement>(null);
  const openModal = useModalStore((state) => state.openModal);

  function handleRead() {
    const result = parseScheduleText(text);
    if (result.classes.length === 0) {
      setError(
        "No classes found. Each class needs a course code (like CSIT340), with tabs or commas between the columns. Try the example to see what works.",
      );
      return;
    }
    if (result.classes.length > LIST_LIMITS.maxScheduleClasses) {
      setError(`That's more than ${LIST_LIMITS.maxScheduleClasses} classes. Paste one term's schedule at a time.`);
      return;
    }
    useMyScheduleStore.getState().setDraft(result);
    openModal("importResult");
  }

  async function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = ""; // so picking the same file again still works
    if (!file) return;
    if (file.size > MAX_FILE_BYTES) {
      setError("That file is too big to be a class schedule.");
      return;
    }
    setText(await file.text());
    setError(null);
  }

  return (
    <div className={w.window}>
      <header className={w.header}>
        <h2 className={w.title}>Import your schedule</h2>
        <p className={w.subtitle}>
          Copy your study load from the student portal or a spreadsheet and paste it below. YourRoute finds each
          class's room on the map.
        </p>
      </header>

      <label className={w.field}>
        <span className={w.label}>Your schedule</span>
        <textarea
          className={cx(w.textarea, s.pasteBox)}
          value={text}
          onChange={(event) => {
            setText(event.target.value);
            setError(null);
          }}
          placeholder={"CSIT340   Industry Elective 1   G1   TTh 01:00PM-02:30PM   GLE 201"}
          spellCheck={false}
        />
        <p className={w.hint}>
          One class per line, with tabs or commas between the columns. The course code goes before the schedule and the
          room after it.
        </p>
      </label>

      {error && (
        <p className={w.error} role="alert">
          {error}
        </p>
      )}

      <div className={s.sourceButtons}>
        <button type="button" className={w.textButton} onClick={() => fileInputRef.current?.click()}>
          <FileText size={16} aria-hidden />
          Open a file
        </button>
        <button
          type="button"
          className={w.textButton}
          onClick={() => {
            setText(exampleText);
            setError(null);
          }}
        >
          Use the example
        </button>
        {/* Hidden: the "Open a file" button opens it. */}
        <input
          ref={fileInputRef}
          type="file"
          accept=".txt,.csv,.tsv,text/plain,text/csv"
          className={s.hiddenInput}
          onChange={handleFile}
          tabIndex={-1}
          aria-hidden
        />
      </div>

      <div className={w.actions}>
        <button type="button" className={w.primaryButton} onClick={handleRead} disabled={text.trim() === ""}>
          Read schedule
        </button>
      </div>
    </div>
  );
}
