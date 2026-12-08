// The profile form: name, student ID, program and year level. Used to make
// a new profile and to edit one (SetUpProfileWindow.tsx).
//
// It's a "controlled" form: React state holds every field, and each input
// shows the state and updates it on change. That makes it easy to start
// with a profile's current values and to send them all at once.
//
// When the server refuses a field (like a student ID with letters), its
// message appears under that field.

import { useId, useState, type FormEvent } from "react";
import w from "../../components/Window.module.css";
import programs from "../../data/programs.json";
import { ApiError, errorMessage } from "../../lib/api";
import type { ProfileInput } from "../../lib/serverSync";

/** Year levels to pick from; "" means "not saying". */
const YEAR_LEVELS = [1, 2, 3, 4, 5, 6];

type ProfileFormProps = {
  initial: ProfileInput;
  submitLabel: string;
  /** Sends the form. Throws to show an error (see ApiError in src/lib/api.ts). */
  onSubmit: (input: ProfileInput) => Promise<void>;
};

export default function ProfileForm({ initial, submitLabel, onSubmit }: ProfileFormProps) {
  const [name, setName] = useState(initial.name);
  const [studentId, setStudentId] = useState(initial.studentId);
  const [program, setProgram] = useState(initial.program);
  const [yearLevel, setYearLevel] = useState(initial.yearLevel === null ? "" : String(initial.yearLevel));
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  // useId makes an id that's unique on the page, to link the program box to
  // its list of suggestions even if two forms are ever shown at once.
  const programListId = useId();

  async function handleSubmit(event: FormEvent) {
    // Without this, the browser would reload the page to "send" the form.
    event.preventDefault();
    setIsSending(true);
    setError(null);
    setFieldErrors({});
    try {
      await onSubmit({
        name: name.trim(),
        studentId: studentId.trim(),
        program: program.trim(),
        yearLevel: yearLevel === "" ? null : Number(yearLevel),
      });
    } catch (caught) {
      setError(errorMessage(caught));
      // The server also names each field it refused (see ApiExceptionHandler.java).
      if (caught instanceof ApiError) setFieldErrors(caught.fields);
    } finally {
      setIsSending(false);
    }
  }

  return (
    <form className={w.form} onSubmit={handleSubmit}>
      <label className={w.field}>
        <span className={w.label}>Name</span>
        <input
          className={w.input}
          value={name}
          onChange={(event) => setName(event.target.value)}
          required
          maxLength={80}
          autoComplete="name"
          placeholder="Juan Dela Cruz"
        />
        {fieldErrors.name && <p className={w.fieldError}>{fieldErrors.name}</p>}
      </label>

      <label className={w.field}>
        <span className={w.label}>
          Student ID <span className={w.optional}>(optional)</span>
        </span>
        <input
          className={w.input}
          value={studentId}
          onChange={(event) => setStudentId(event.target.value)}
          inputMode="numeric"
          maxLength={20}
          placeholder="21-1234-567"
        />
        {fieldErrors.studentId && <p className={w.fieldError}>{fieldErrors.studentId}</p>}
      </label>

      <label className={w.field}>
        <span className={w.label}>
          Program <span className={w.optional}>(optional)</span>
        </span>
        {/* A <datalist> suggests programs as you type, but any text is allowed. */}
        <input
          className={w.input}
          value={program}
          onChange={(event) => setProgram(event.target.value)}
          list={programListId}
          maxLength={80}
          placeholder="Start typing, like BS Computer Science"
        />
        <datalist id={programListId}>
          {programs.map((programName) => (
            <option key={programName} value={programName} />
          ))}
        </datalist>
        {fieldErrors.program && <p className={w.fieldError}>{fieldErrors.program}</p>}
      </label>

      <label className={w.field}>
        <span className={w.label}>
          Year level <span className={w.optional}>(optional)</span>
        </span>
        <select className={w.select} value={yearLevel} onChange={(event) => setYearLevel(event.target.value)}>
          <option value="">Not saying</option>
          {YEAR_LEVELS.map((level) => (
            <option key={level} value={level}>
              Year {level}
            </option>
          ))}
        </select>
        {fieldErrors.yearLevel && <p className={w.fieldError}>{fieldErrors.yearLevel}</p>}
      </label>

      {error && (
        <p className={w.error} role="alert">
          {error}
        </p>
      )}

      <div className={w.actions}>
        <button type="submit" className={w.primaryButton} disabled={isSending || name.trim() === ""}>
          {isSending ? "Saving…" : submitLabel}
        </button>
      </div>
    </form>
  );
}
