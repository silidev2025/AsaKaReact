// How long the user's own lists may grow.
//
// The server checks the same limits (MAX_FAVORITES in FavoriteService.java,
// MAX_CLASSES in ScheduleService.java, and the @Size checks in ReportDtos.java).
// Keep the two in step: if the app allowed more than the server, the extra
// changes would never save.

export const LIST_LIMITS = {
  /** Starred buildings and rooms (Favorites). */
  maxFavorites: 200,
  /** Classes in an imported schedule (ImportSchedule). */
  maxScheduleClasses: 40,
  /** Characters in a report's details box (FlagWrongInfo, ReportMissingRoom). */
  maxReportDetails: 1000,
  maxReportSuggestion: 500,
  /** How many favorites the search dropdown shows before "See all". */
  favoritesInDropdown: 3,
};
