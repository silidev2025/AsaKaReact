// The student's own class schedule (the ImportSchedule feature).
//
//   draft ...... classes just read from pasted text, shown in the Import
//                result window for checking. Not saved until "Save".
//   classes .... the saved schedule. Kept on this device, and sent to the
//                server when there's a profile, the same way as the
//                favorites (see src/store/favoritesStore.ts).

import { create } from "zustand";
import { LIST_LIMITS } from "../config/lists";
import { STORAGE_KEYS } from "../config/storageKeys";
import { toImportedClasses, type ImportResult, type ImportedClass } from "../lib/scheduleImport";
import { readStorage, readStoredJson, writeStorage, writeStoredJson } from "../lib/storage";

type MyScheduleState = {
  classes: ImportedClass[];
  /** True while the server hasn't got the latest schedule. */
  unsynced: boolean;
  /** The last import, waiting to be checked and saved; null when there's none. */
  draft: ImportResult | null;

  setDraft: (draft: ImportResult | null) => void;
  /** Removes one class from the draft, by its place in the list. */
  removeFromDraft: (index: number) => void;
  /** Saves the draft as the schedule (replacing the old one). */
  saveDraft: () => void;
  /** Removes one saved class, by its place in the list. */
  removeClass: (index: number) => void;
  clearSchedule: () => void;
  /** Saves a changed schedule on this device, to be sent to the server. */
  saveChange: (classes: ImportedClass[]) => void;
  /** Replaces the schedule with the server's copy. */
  setFromServer: (classes: ImportedClass[]) => void;
  setUnsynced: (unsynced: boolean) => void;
};

export const useMyScheduleStore = create<MyScheduleState>()((set, get) => ({
  classes: toImportedClasses(readStoredJson(STORAGE_KEYS.mySchedule)),
  unsynced: readStorage(STORAGE_KEYS.scheduleUnsynced) === "true",
  draft: null,

  setDraft: (draft) => set({ draft }),

  removeFromDraft: (index) => {
    const { draft } = get();
    if (!draft) return;
    const classes = draft.classes.filter((_, position) => position !== index);
    set({ draft: { ...draft, classes } });
  },

  saveDraft: () => {
    const { draft } = get();
    if (!draft) return;
    get().saveChange(draft.classes.slice(0, LIST_LIMITS.maxScheduleClasses));
    set({ draft: null });
  },

  removeClass: (index) => {
    get().saveChange(get().classes.filter((_, position) => position !== index));
  },

  clearSchedule: () => get().saveChange([]),

  saveChange: (classes) => {
    writeStoredJson(STORAGE_KEYS.mySchedule, classes);
    set({ classes });
    get().setUnsynced(true);
  },

  setFromServer: (classes) => {
    writeStoredJson(STORAGE_KEYS.mySchedule, classes);
    set({ classes });
    get().setUnsynced(false);
  },

  setUnsynced: (unsynced) => {
    writeStorage(STORAGE_KEYS.scheduleUnsynced, String(unsynced));
    set({ unsynced });
  },
}));
