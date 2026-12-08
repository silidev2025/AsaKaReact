// The user's choices from the Settings window, saved in the browser.
//
// The welcome window's "Don't show again" has its own saved key
// (STORAGE_KEYS.hideWelcome) because it is older than this store; Settings
// changes that key directly.

import { create } from "zustand";
import { STORAGE_KEYS } from "../config/storageKeys";
import { readStoredJson, writeStoredJson } from "../lib/storage";

type SavedSettings = {
  /** Open the 3D floor plan as soon as a step-by-step route starts. */
  autoOpenFloorPlan: boolean;
};

/** What a new user gets. */
const DEFAULT_SETTINGS: SavedSettings = {
  autoOpenFloorPlan: true,
};

/** The saved settings, with defaults for anything missing or broken. */
function loadSettings(): SavedSettings {
  const saved = readStoredJson(STORAGE_KEYS.settings);
  if (typeof saved !== "object" || saved === null) return DEFAULT_SETTINGS;
  const { autoOpenFloorPlan } = saved as Partial<Record<keyof SavedSettings, unknown>>;
  return {
    autoOpenFloorPlan:
      typeof autoOpenFloorPlan === "boolean" ? autoOpenFloorPlan : DEFAULT_SETTINGS.autoOpenFloorPlan,
  };
}

type SettingsState = SavedSettings & {
  setAutoOpenFloorPlan: (value: boolean) => void;
};

export const useSettingsStore = create<SettingsState>()((set, get) => ({
  ...loadSettings(),

  setAutoOpenFloorPlan: (value) => {
    set({ autoOpenFloorPlan: value });
    writeStoredJson(STORAGE_KEYS.settings, { autoOpenFloorPlan: get().autoOpenFloorPlan });
  },
}));
