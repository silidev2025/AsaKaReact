// The student's profile on this device (the SetUpProfile feature).
//
// A profile is optional. Without one, favorites, the imported schedule and
// reports are kept on this device only. With one, they are also saved on the
// YourRoute server under the profile's code, like "K7Q2-M9XD", and the same
// code opens them on another phone or computer.
//
// This store only remembers the profile. Talking to the server (creating,
// editing, linking a code) is in src/lib/serverSync.ts.

import { create } from "zustand";
import { STORAGE_KEYS } from "../config/storageKeys";
import { readStoredJson, removeStorage, writeStoredJson } from "../lib/storage";

export type Profile = {
  /** The profile's code, like "K7Q2-M9XD". It works like a password. */
  code: string;
  name: string;
  /** Like "21-1234-567"; "" when not given. */
  studentId: string;
  /** Like "BS Computer Science"; "" when not given. */
  program: string;
  /** 1 to 6, or null when not given. */
  yearLevel: number | null;
};

/** A profile as the server sends it (ProfileResponse in the backend). */
export type ProfileAnswer = {
  code: string;
  name: string;
  studentId: string | null;
  program: string | null;
  yearLevel: number | null;
};

/** The server sends null for empty fields; the app uses "" so text boxes never get null. */
export function toProfile(answer: ProfileAnswer): Profile {
  return {
    code: answer.code,
    name: answer.name,
    studentId: answer.studentId ?? "",
    program: answer.program ?? "",
    yearLevel: answer.yearLevel,
  };
}

type ProfileState = {
  profile: Profile | null;
  /** Remembers a profile (after creating, editing or linking it). */
  setProfile: (profile: Profile) => void;
  /** Forgets the profile on this device. The server keeps it. */
  forgetProfile: () => void;
};

export const useProfileStore = create<ProfileState>()((set) => ({
  // Saved by setProfile below, so it already has the Profile shape.
  profile: readStoredJson(STORAGE_KEYS.profile) as Profile | null,

  setProfile: (profile) => {
    writeStoredJson(STORAGE_KEYS.profile, profile);
    set({ profile });
  },

  forgetProfile: () => {
    removeStorage(STORAGE_KEYS.profile);
    set({ profile: null });
  },
}));
