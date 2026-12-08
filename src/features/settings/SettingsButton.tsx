// The round gear button, stacked with the "My Location" button beside the
// side panel. Opens the Settings window.

import { Settings } from "lucide-react";
import { useModalStore } from "../../store/modalStore";
import locationStyles from "../get-directions/GetDirections.module.css";

export default function SettingsButton() {
  const openModal = useModalStore((state) => state.openModal);

  return (
    // Same look as the location button, so the two read as a pair.
    <button
      type="button"
      className={locationStyles.locationButton}
      onClick={() => openModal("settings")}
      title="Settings"
      aria-label="Settings"
    >
      <Settings />
    </button>
  );
}
