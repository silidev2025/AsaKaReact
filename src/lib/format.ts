// Small helpers for turning values into text people read.

/**
 * A number with the right word after it:
 *   countLabel(1, "room")                 gives "1 room"
 *   countLabel(3, "room")                 gives "3 rooms"
 *   countLabel(2, "class", "classes")     gives "2 classes"
 * The plural is the word plus "s" unless another is given.
 */
export function countLabel(count: number, singular: string, plural = `${singular}s`) {
  return `${count} ${count === 1 ? singular : plural}`;
}

/** A position in order: 1 gives "1st", 2 "2nd", 3 "3rd", 4 "4th", 11 "11th", 22 "22nd". */
export function ordinal(position: number) {
  const lastTwoDigits = position % 100;
  // 11, 12 and 13 are "th", even though they end in 1, 2 and 3.
  if (lastTwoDigits >= 11 && lastTwoDigits <= 13) return `${position}th`;
  const suffixes: Record<number, string> = { 1: "st", 2: "nd", 3: "rd" };
  return `${position}${suffixes[position % 10] ?? "th"}`;
}
