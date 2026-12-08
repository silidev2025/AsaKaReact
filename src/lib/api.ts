// Talks to the YourRoute backend (the Spring Boot app in backend/). Every
// feature that saves something on the server goes through apiRequest:
//
//   const profile = await apiRequest<ProfileAnswer>("/api/profiles", {
//     method: "POST",
//     body: { name: "Juan" },
//   });
//
// If something goes wrong it throws an ApiError. Its status is the HTTP
// status the server answered with (like 404), or 0 when there was no answer
// at all: no internet, or the server is down.

import { API_CONFIG } from "../config/api";

export class ApiError extends Error {
  /** The HTTP status, like 404, or 0 when the server couldn't be reached. */
  status: number;
  /** Messages for single form fields, like { name: "Please enter your name." }. */
  fields: Record<string, string>;

  constructor(message: string, status: number, fields: Record<string, string> = {}) {
    super(message);
    this.status = status;
    this.fields = fields;
  }
}

/** What the backend sends back when it refuses a request. */
type ErrorAnswer = { error?: string; fields?: Record<string, string> };

type RequestOptions = {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  /** Sent as JSON. */
  body?: unknown;
};

const NO_ANSWER = "Can't reach the YourRoute server right now.";

/**
 * Sends one request and gives back the answer's JSON. "T" is the type the
 * caller expects the answer to have, like ProfileAnswer.
 */
export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(API_CONFIG.baseUrl + path, {
      method: options.method ?? "GET",
      headers: options.body === undefined ? undefined : { "Content-Type": "application/json" },
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      // Gives up if the server takes too long, so a window never hangs.
      signal: AbortSignal.timeout(API_CONFIG.timeoutMs),
    });
  } catch {
    // fetch only fails like this when there was no answer at all.
    throw new ApiError(NO_ANSWER, 0);
  }

  // While developing, Vite answers 502 or 504 itself when the backend isn't running.
  if (response.status === 502 || response.status === 504) {
    throw new ApiError(NO_ANSWER, 0);
  }

  // Some answers are empty, like the one after a DELETE.
  const text = await response.text();
  const answer: unknown = text === "" ? null : JSON.parse(text);

  if (!response.ok) {
    const { error, fields } = (answer ?? {}) as ErrorAnswer;
    throw new ApiError(error ?? `The server answered ${response.status}.`, response.status, fields);
  }
  return answer as T;
}

/** The text to show for an error from apiRequest (or any other error). */
export function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Something went wrong.";
}

/** True when apiRequest failed because the server couldn't be reached. */
export function isOfflineError(error: unknown) {
  return error instanceof ApiError && error.status === 0;
}
