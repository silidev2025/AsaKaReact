// Shows whichever pop-up window the modal store says is open.
//
// To add a new window: add its name to ModalType in src/store/modalStore.ts,
// then add a line for it in CONTENT below.

import { Fragment, type ReactNode } from "react";
import Modal from "../../components/Modal";
import { useModalStore, type ModalType } from "../../store/modalStore";
import DirectoryWindow from "../directory/DirectoryWindow";
import FavoritesWindow from "../favorites/FavoritesWindow";
import ImportResultWindow from "../import-schedule/ImportResultWindow";
import ImportScheduleWindow from "../import-schedule/ImportScheduleWindow";
import MyScheduleWindow from "../import-schedule/MyScheduleWindow";
import SetUpProfileWindow from "../profile/SetUpProfileWindow";
import FlagWrongInfoWindow from "../reports/FlagWrongInfoWindow";
import ReportMissingRoomWindow from "../reports/ReportMissingRoomWindow";
import SavedReportsWindow from "../reports/SavedReportsWindow";
import ScheduleWindow from "../schedule/ScheduleWindow";
import SettingsWindow from "../settings/SettingsWindow";
import WelcomeModal from "./WelcomeModal";

type WindowContent = {
  /** Read out by screen readers. */
  label: string;
  variant: "standard" | "banner";
  /** "narrow" for forms and short lists (see Modal.tsx). */
  size: "wide" | "narrow";
  render: () => ReactNode;
};

/** What each window shows, how it looks, and its name for screen readers. */
const CONTENT: Record<ModalType, WindowContent> = {
  welcome: { label: "Welcome", variant: "banner", size: "wide", render: () => <WelcomeModal /> },
  schedule: { label: "Room schedule", variant: "standard", size: "wide", render: () => <ScheduleWindow /> },
  directory: { label: "Directory", variant: "standard", size: "wide", render: () => <DirectoryWindow /> },
  favorites: { label: "Favorites", variant: "standard", size: "narrow", render: () => <FavoritesWindow /> },
  settings: { label: "Settings", variant: "standard", size: "narrow", render: () => <SettingsWindow /> },
  setUpProfile: { label: "Profile", variant: "standard", size: "narrow", render: () => <SetUpProfileWindow /> },
  importSchedule: {
    label: "Import schedule",
    variant: "standard",
    size: "narrow",
    render: () => <ImportScheduleWindow />,
  },
  // These two hold a timetable, so they get the wide window.
  importResult: { label: "Import result", variant: "standard", size: "wide", render: () => <ImportResultWindow /> },
  mySchedule: { label: "My schedule", variant: "standard", size: "wide", render: () => <MyScheduleWindow /> },
  flagWrongInfo: {
    label: "Flag wrong info",
    variant: "standard",
    size: "narrow",
    render: () => <FlagWrongInfoWindow />,
  },
  reportMissingRoom: {
    label: "Report a missing room",
    variant: "standard",
    size: "narrow",
    render: () => <ReportMissingRoomWindow />,
  },
  savedReports: {
    label: "Saved reports",
    variant: "standard",
    size: "narrow",
    render: () => <SavedReportsWindow />,
  },
};

export default function ModalHost() {
  const type = useModalStore((state) => state.type);
  const isOpen = useModalStore((state) => state.isOpen);
  const subject = useModalStore((state) => state.subject);
  const closeModal = useModalStore((state) => state.closeModal);

  if (!type) return null;
  const content = CONTENT[type];

  return (
    <Modal isOpen={isOpen} onClose={closeModal} label={content.label} variant={content.variant} size={content.size}>
      {/* The key gives each window (and each subject) a fresh start, so a
          half-filled report about one room doesn't carry over to another. */}
      <Fragment key={`${type}:${subject?.value ?? ""}`}>{content.render()}</Fragment>
    </Modal>
  );
}
