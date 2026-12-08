// Sending a report from either report window: busy state, the error to
// show, and what happens after.
//
//   sent ......... "Thanks" and the window closes (or goes back to the
//                  window that opened it)
//   no internet .. kept on the device; it goes later by itself
//   refused ...... the server's reason shows in the form

import { useState } from "react";
import { errorMessage } from "../../lib/api";
import { useModalStore } from "../../store/modalStore";
import { useReportsStore, type ReportDraft } from "../../store/reportsStore";
import { showToast } from "../../store/toastStore";

export function useSubmitReport() {
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(draft: ReportDraft) {
    setIsSending(true);
    setError(null);
    try {
      const result = await useReportsStore.getState().submitReport(draft);
      showToast(
        result === "sent"
          ? "Thanks! Your report was sent. Follow it in Settings → Saved reports."
          : "You're offline. The report is saved and will be sent when you're back online.",
        result === "sent" ? "success" : "info",
      );
      useModalStore.getState().closeOrReturn();
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setIsSending(false);
    }
  }

  return { submit, isSending, error };
}
