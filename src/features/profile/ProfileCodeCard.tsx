// The profile's code, big, with a Copy button: the code is how the student
// opens the same profile on another device. Shown in the Set up profile and
// Settings windows.

import { Copy, KeyRound } from "lucide-react";
import { showToast } from "../../store/toastStore";
import s from "./Profile.module.css";

type ProfileCodeCardProps = {
  code: string;
};

export default function ProfileCodeCard({ code }: ProfileCodeCardProps) {
  async function handleCopy() {
    try {
      // The clipboard only works on https:// pages and localhost.
      await navigator.clipboard.writeText(code);
      showToast("Profile code copied.", "success");
    } catch {
      showToast("Couldn't copy. Select the code and copy it by hand.", "error");
    }
  }

  return (
    <div className={s.codeCard}>
      <KeyRound size={22} className={s.codeIcon} aria-hidden />
      <div className={s.codeText}>
        <span className={s.codeLabel}>Your profile code</span>
        {/* user-select: all in the CSS selects the whole code with one tap. */}
        <strong className={s.code}>{code}</strong>
        <span className={s.codeHelp}>
          Enter it on another device to open this profile. Keep it to yourself: anyone with it can see your
          favorites and schedule.
        </span>
      </div>
      <button type="button" className={s.copyButton} onClick={handleCopy} aria-label="Copy profile code">
        <Copy size={18} aria-hidden />
        Copy
      </button>
    </div>
  );
}
