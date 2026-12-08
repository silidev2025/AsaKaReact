// Settings for talking to the YourRoute backend (the Spring Boot app in
// backend/). The address comes from .env; see the notes there.

export const API_CONFIG = {
  /**
   * Put in front of every API path. Empty means "this same site", which is
   * how it runs during development: Vite forwards /api to the backend.
   * Trailing slashes are removed so "https://x.com/" and "https://x.com" work
   * the same.
   */
  baseUrl: (import.meta.env.VITE_API_URL ?? "").replace(/\/+$/, ""),

  /** Give up on a request that takes longer than this. */
  timeoutMs: 8000,
};
