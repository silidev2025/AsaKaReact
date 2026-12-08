// The Flag wrong info window: tell the YourRoute team that something about
// a room or building is wrong (its floor, its directions, its schedule...).
//
//   What's wrong? ........ one choice, from src/data/report-options.json
//   Details .............. what the student saw (required)
//   What should it say? .. the fix, if they know it (optional)
//
// The room or building comes from the modal store's "subject", set by the
// button that opened the window (FlagWrongInfoButton.tsx).

import { useState, type FormEvent } from "react";
import w from "../../components/Window.module.css";
import { LIST_LIMITS } from "../../config/lists";
import { findRoom } from "../../lib/campus";
import { REPORT_PROBLEMS } from "../../lib/reportOptions";
import { useModalStore } from "../../store/modalStore";
import { useSubmitReport } from "./useSubmitReport";

export default function FlagWrongInfoWindow() {
  const subject = useModalStore((state) => state.subject);
  const [problem, setProblem] = useState("");
  const [details, setDetails] = useState("");
  const [suggestion, setSuggestion] = useState("");
  const { submit, isSending, error } = useSubmitReport();

  // Only rooms and buildings can be flagged.
  const category = subject?.category === "room" || subject?.category === "building" ? subject.category : null;
  if (!subject || !category) {
    return (
      <div className={w.window}>
        <h2 className={w.title}>Flag wrong info</h2>
        <p className={w.note}>Open a room or building first, then flag it from its panel.</p>
      </div>
    );
  }

  const problems = REPORT_PROBLEMS[category];
  const buildingName = category === "room" ? (findRoom(subject.value)?.building ?? "") : subject.value;

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!subject || !category) return;
    void submit({
      kind: "wrong-info",
      subject: subject.value,
      subjectCategory: category,
      problem,
      details: details.trim(),
      suggestion: suggestion.trim(),
      buildingName,
      floor: "",
    });
  }

  return (
    <div className={w.window}>
      <header className={w.header}>
        <h2 className={w.title}>Flag wrong info</h2>
        <p className={w.subtitle}>
          About <strong>{subject.value}</strong>. The YourRoute team reads every report.
        </p>
      </header>

      <form className={w.form} onSubmit={handleSubmit}>
        {/* A <fieldset> groups the radio buttons; its <legend> is their label. */}
        <fieldset className={w.field}>
          <legend className={w.label}>What's wrong?</legend>
          <div className={w.choices}>
            {problems.map((option) => (
              <label key={option} className={w.choice}>
                <input
                  type="radio"
                  name="problem"
                  value={option}
                  checked={problem === option}
                  onChange={() => setProblem(option)}
                  required
                />
                {option}
              </label>
            ))}
          </div>
        </fieldset>

        <label className={w.field}>
          <span className={w.label}>Details</span>
          <textarea
            className={w.textarea}
            value={details}
            onChange={(event) => setDetails(event.target.value)}
            maxLength={LIST_LIMITS.maxReportDetails}
            placeholder="What did you see? For example: GLE 201 is on the 3rd floor, not the 2nd."
            required
          />
          <p className={w.hint}>
            {details.length} / {LIST_LIMITS.maxReportDetails}
          </p>
        </label>

        <label className={w.field}>
          <span className={w.label}>
            What should it say? <span className={w.optional}>(optional)</span>
          </span>
          <input
            className={w.input}
            value={suggestion}
            onChange={(event) => setSuggestion(event.target.value)}
            maxLength={LIST_LIMITS.maxReportSuggestion}
            placeholder="The correct floor, name or directions"
          />
        </label>

        {error && (
          <p className={w.error} role="alert">
            {error}
          </p>
        )}

        <div className={w.actions}>
          <button
            type="submit"
            className={w.primaryButton}
            disabled={isSending || problem === "" || details.trim() === ""}
          >
            {isSending ? "Sending…" : "Send report"}
          </button>
        </div>
      </form>
    </div>
  );
}
