// Names the app uses to save small things in the browser (localStorage).
// Keeping them in one list makes it easy to see everything the app
// remembers, and avoids two features picking the same name by accident.

export const STORAGE_KEYS = {
  /** "true" once the user ticks "Don't show again" on the welcome window. */
  hideWelcome: "hideLandingModal",
  /** The last few search results the user picked, as a JSON list. */
  recentSearches: "recent-search",
  /** Time the user last closed the install prompt, in milliseconds. */
  installPromptDismissedAt: "yourroute:pwa-install-dismissed-at",
  /** "ready" once every offline map file is saved. */
  mapCacheReady: "yourroute:citu-map-cache:v1",

  /** Starred buildings and rooms, as a JSON list (Favorites). */
  favorites: "yourroute:favorites",
  /** The student's profile, as JSON, once set up (SetUpProfile). */
  profile: "yourroute:profile",
  /** The classes saved from an imported schedule, as a JSON list. */
  mySchedule: "yourroute:my-schedule",
  /** Reports sent from this device, as a JSON list (SavedReports). */
  reports: "yourroute:reports",
  /** "true" while the favorites have changes the server hasn't got yet. */
  favoritesUnsynced: "yourroute:favorites-unsynced",
  /** "true" while the schedule has changes the server hasn't got yet. */
  scheduleUnsynced: "yourroute:schedule-unsynced",
  /** The Settings window's switches, as JSON. */
  settings: "yourroute:settings",
};
