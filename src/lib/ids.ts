// Ids: the one each report gets, and the profile codes users type.

/**
 * A new id for a report, like "mivx3h2k-4f9a8c1z": the time, then a random
 * part, both written in base 36 (digits and letters).
 *
 * A report gets its id the moment it's written, before it's sent. If the
 * app sends the same report twice (say the connection dropped before the
 * server's answer arrived), the server sees the same id and keeps one copy.
 */
export function newClientId() {
  const time = Date.now().toString(36);
  const random = Math.random().toString(36).slice(2, 10);
  return `${time}-${random}`;
}

/**
 * A typed profile code written the standard way, like "K7Q2-M9XD":
 * capitals, with a dash after the fourth character. Null when it doesn't
 * have 8 letters and digits. (The server also fixes look-alikes, like the
 * letter O typed for the digit 0.)
 */
export function normalizeProfileCode(typed: string) {
  const characters = typed.toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (characters.length !== 8) return null;
  return `${characters.slice(0, 4)}-${characters.slice(4)}`;
}
