// Keeps the user's data in step with the server while the app is open.
// Home.tsx calls it once. It decides WHEN to sync; src/lib/serverSync.ts and
// src/store/reportsStore.ts do the actual talking to the server.
//
//   app opens, profile set up, back online ... load the latest from the server
//   a list has unsent changes ................ send it
//   back online .............................. send the reports that waited
//
// React runs each useEffect again whenever a value in the list at its end
// changes.

import { useEffect } from "react";
import {
  loadFavorites,
  loadSchedule,
  refreshProfile,
  sendFavorites,
  sendSchedule,
} from "../lib/serverSync";
import { useFavoritesStore } from "../store/favoritesStore";
import { useMyScheduleStore } from "../store/myScheduleStore";
import { useProfileStore } from "../store/profileStore";
import { useReportsStore } from "../store/reportsStore";
import { useOnlineStatus } from "./useOnlineStatus";

export function useServerSync() {
  const code = useProfileStore((state) => state.profile?.code);
  const isOnline = useOnlineStatus();
  const favorites = useFavoritesStore((state) => state.items);
  const favoritesUnsynced = useFavoritesStore((state) => state.unsynced);
  const classes = useMyScheduleStore((state) => state.classes);
  const scheduleUnsynced = useMyScheduleStore((state) => state.unsynced);

  // Load the latest profile and lists from the server.
  useEffect(() => {
    if (!code || !isOnline) return;
    void refreshProfile(code);
    void loadFavorites(code);
    void loadSchedule(code);
  }, [code, isOnline]);

  // Send the favorites when they have unsent changes. "favorites" is in the
  // list so that a change made while a send is on its way is sent too.
  useEffect(() => {
    if (code && isOnline && favoritesUnsynced) void sendFavorites(code);
  }, [code, isOnline, favorites, favoritesUnsynced]);

  // The same for the schedule.
  useEffect(() => {
    if (code && isOnline && scheduleUnsynced) void sendSchedule(code);
  }, [code, isOnline, classes, scheduleUnsynced]);

  // Reports written offline are sent once there's a connection.
  useEffect(() => {
    if (isOnline) void useReportsStore.getState().sendWaiting();
  }, [isOnline]);
}
