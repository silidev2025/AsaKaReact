// Which pop-up window ("modal") is open. Only one can be open at a time.
//
// Open one from anywhere:   useModalStore.getState().openModal("welcome")
// or inside a component:    const openModal = useModalStore((s) => s.openModal);
//
// Some windows are about one building or room, like "Flag wrong info" for
// GLE 201. Pass it as the second argument; the window reads it as "subject":
//   openModal("flagWrongInfo", { category: "room", value: "GLE 201" })
//
// To add a new kind of window: add its name to ModalType below, then show
// its content in src/features/home/ModalHost.tsx.

import { create } from "zustand";
import type { SearchItem } from "../lib/search";

/**
 * "welcome": the welcome window. "schedule": the picked room's timetable.
 * "directory": every building and its rooms. The rest each belong to the
 * feature with the same name (see ModalHost.tsx).
 */
export type ModalType =
  | "welcome"
  | "schedule"
  | "directory"
  | "favorites"
  | "settings"
  | "setUpProfile"
  | "importSchedule"
  | "importResult"
  | "mySchedule"
  | "flagWrongInfo"
  | "reportMissingRoom"
  | "savedReports";

type ModalState = {
  /** The window to show. It stays set while the window animates closed. */
  type: ModalType | null;
  isOpen: boolean;
  /** The building or room the window is about, if it is about one. */
  subject: SearchItem | null;
  /**
   * The window to go back to when this one is done, if any. The import
   * result window sets it when it opens "Report a missing room", so the
   * student lands back on their import afterwards.
   */
  returnTo: ModalType | null;
  openModal: (type: ModalType, subject?: SearchItem, returnTo?: ModalType) => void;
  closeModal: () => void;
  /** Goes back to returnTo if there is one; otherwise closes. */
  closeOrReturn: () => void;
};

export const useModalStore = create<ModalState>()((set, get) => ({
  type: null,
  isOpen: false,
  subject: null,
  returnTo: null,
  openModal: (type, subject, returnTo) =>
    set({ type, isOpen: true, subject: subject ?? null, returnTo: returnTo ?? null }),
  closeModal: () => set({ isOpen: false }),
  closeOrReturn: () => {
    const { returnTo } = get();
    if (returnTo) set({ type: returnTo, subject: null, returnTo: null });
    else set({ isOpen: false });
  },
}));
