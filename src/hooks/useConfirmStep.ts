// For buttons that erase something: the first tap only "arms" the button
// ("Tap again to delete"), and a second tap does it. If the second tap
// doesn't come, the button goes back to normal after a few seconds.
//
//   const confirm = useConfirmStep();
//   <button onClick={() => (confirm.armed ? erase() : confirm.arm())}>
//     {confirm.armed ? "Tap again to delete" : "Delete"}
//   </button>

import { useEffect, useState } from "react";
import { CONFIRM_STEP } from "../config/ui";

export function useConfirmStep() {
  const [armed, setArmed] = useState(false);

  // While armed, a timer disarms the button. The cleanup cancels the timer
  // if the button is used (or the window closes) first.
  useEffect(() => {
    if (!armed) return;
    const timer = setTimeout(() => setArmed(false), CONFIRM_STEP.resetAfterMs);
    return () => clearTimeout(timer);
  }, [armed]);

  return {
    armed,
    arm: () => setArmed(true),
    disarm: () => setArmed(false),
  };
}
