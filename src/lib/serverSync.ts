// Moves the user's profile, favorites and schedule to and from the YourRoute
// server (backend/). The stores hold the data; these functions talk to the
// server and update the stores.
//
//   Profile ... createProfile, updateProfile, linkProfile, deleteProfile
//               These throw when they fail, so the form can show why.
//   Lists ..... loadFavorites, loadSchedule (server to device)
//               sendFavorites, sendSchedule (device to server)
//               These run in the background and never throw.
//
// The rule for the lists: the device changes its own copy first, so the app
// works offline, and marks the list "unsynced" until the server has it.
// The server's copy is never loaded over a list that is still unsynced,
// because the device's copy is newer.
//
// Reports are sent by their own store (src/store/reportsStore.ts).

import { cleanFavorites, useFavoritesStore, type FavoriteItem } from "../store/favoritesStore";
import { useMyScheduleStore } from "../store/myScheduleStore";
import { toProfile, useProfileStore, type ProfileAnswer } from "../store/profileStore";
import { showToast } from "../store/toastStore";
import { ApiError, apiRequest, errorMessage, isOfflineError } from "./api";
import { normalizeProfileCode } from "./ids";
import { toImportedClasses, type ImportedClass } from "./scheduleImport";

/** What the SetUpProfile form sends. */
export type ProfileInput = {
  name: string;
  studentId: string;
  program: string;
  yearLevel: number | null;
};

// ---------- Profile ----------

/** Makes a new profile. Favorites and a schedule made before it are sent up to it. */
export async function createProfile(input: ProfileInput) {
  const answer = await apiRequest<ProfileAnswer>("/api/profiles", { method: "POST", body: input });
  // Marked before the profile is set, so useServerSync sends these lists
  // instead of loading the new profile's empty ones over them.
  useFavoritesStore.getState().setUnsynced(true);
  useMyScheduleStore.getState().setUnsynced(true);
  const profile = toProfile(answer);
  useProfileStore.getState().setProfile(profile);
  return profile;
}

export async function updateProfile(code: string, input: ProfileInput) {
  const answer = await apiRequest<ProfileAnswer>(`/api/profiles/${code}`, { method: "PUT", body: input });
  const profile = toProfile(answer);
  useProfileStore.getState().setProfile(profile);
  return profile;
}

/**
 * Opens an existing profile on this device, from its code.
 *   favorites ... the profile's and this device's together
 *   schedule .... the profile's, if it has one; otherwise this device's
 * Gives back the profile, and whether this device's schedule was replaced.
 */
export async function linkProfile(typedCode: string) {
  const code = normalizeProfileCode(typedCode);
  if (!code) {
    throw new Error("That isn't a profile code. It has 8 letters and numbers, like K7Q2-M9XD.");
  }
  const answer = await apiRequest<ProfileAnswer>(`/api/profiles/${code}`);
  const serverFavorites = await apiRequest<FavoriteItem[]>(`/api/profiles/${code}/favorites`);
  const serverClasses = await apiRequest<ImportedClass[]>(`/api/profiles/${code}/schedule`);

  // Favorites: both lists together. cleanFavorites drops the repeats.
  const favorites = useFavoritesStore.getState();
  favorites.saveChange(cleanFavorites([...serverFavorites, ...favorites.items]));

  // Schedule: two schedules can't be joined, so the profile's wins.
  const schedule = useMyScheduleStore.getState();
  const replacedSchedule = serverClasses.length > 0 && schedule.classes.length > 0;
  if (serverClasses.length > 0) schedule.setFromServer(toImportedClasses(serverClasses));
  else schedule.setUnsynced(true);

  const profile = toProfile(answer);
  useProfileStore.getState().setProfile(profile);
  return { profile, replacedSchedule };
}

/**
 * Deletes the profile on the server, with its favorites and schedule there.
 * This device keeps its own copies of the lists.
 */
export async function deleteProfile(code: string) {
  await apiRequest(`/api/profiles/${code}`, { method: "DELETE" });
  useProfileStore.getState().forgetProfile();
}

// ---------- Background updates (never throw) ----------

/**
 * What to do when a background update fails:
 *   no connection ... nothing: it's tried again when the app is back online
 *   404 ............. the profile was deleted on another device: stop using it here
 *   anything else ... tell the user
 */
function handleSyncError(error: unknown) {
  if (isOfflineError(error)) return;
  if (error instanceof ApiError && error.status === 404) {
    // Another list's request may have got here first.
    if (!useProfileStore.getState().profile) return;
    useProfileStore.getState().forgetProfile();
    showToast("Your profile was deleted, so this device stopped syncing. Your lists are still here.", "error");
    return;
  }
  showToast(errorMessage(error), "error");
}

/** Gets the latest profile (its name may have been changed on another device). */
export async function refreshProfile(code: string) {
  try {
    const answer = await apiRequest<ProfileAnswer>(`/api/profiles/${code}`);
    useProfileStore.getState().setProfile(toProfile(answer));
  } catch (error) {
    handleSyncError(error);
  }
}

export async function loadFavorites(code: string) {
  try {
    const items = await apiRequest<FavoriteItem[]>(`/api/profiles/${code}/favorites`);
    // Checked after the answer arrives: the user may have starred
    // something while waiting, and that change is newer.
    if (useFavoritesStore.getState().unsynced) return;
    useFavoritesStore.getState().setFromServer(cleanFavorites(items));
  } catch (error) {
    handleSyncError(error);
  }
}

export async function loadSchedule(code: string) {
  try {
    const classes = await apiRequest<ImportedClass[]>(`/api/profiles/${code}/schedule`);
    if (useMyScheduleStore.getState().unsynced) return;
    useMyScheduleStore.getState().setFromServer(toImportedClasses(classes));
  } catch (error) {
    handleSyncError(error);
  }
}

export async function sendFavorites(code: string) {
  try {
    const items = useFavoritesStore.getState().items;
    await apiRequest(`/api/profiles/${code}/favorites`, { method: "PUT", body: { items } });
    useFavoritesStore.getState().setUnsynced(false);
  } catch (error) {
    // Not sent: it stays unsynced, so it's sent again next time.
    useFavoritesStore.getState().setUnsynced(true);
    handleSyncError(error);
  }
}

export async function sendSchedule(code: string) {
  try {
    const classes = useMyScheduleStore.getState().classes;
    await apiRequest(`/api/profiles/${code}/schedule`, { method: "PUT", body: { classes } });
    useMyScheduleStore.getState().setUnsynced(false);
  } catch (error) {
    useMyScheduleStore.getState().setUnsynced(true);
    handleSyncError(error);
  }
}

// ---------- Server status ----------

/** True if the server answers. Settings uses it to show the server's status. */
export async function checkServer() {
  try {
    const answer = await apiRequest<{ status: string }>("/api/health");
    return answer.status === "UP";
  } catch {
    return false;
  }
}
