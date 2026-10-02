// apps/web/src/lib/capture/greeting.ts
//
// The line the desk's idle screen opens with for someone who has been here
// before. Pure, so the hour boundaries are tested rather than eyeballed at
// whatever time of day the reviewer happens to open the page.

/** Morning from 5:00, afternoon from 12:00, evening from 18:00 until 4:59. */
export function partOfDay(hour: number): 'morning' | 'afternoon' | 'evening' {
  if (hour >= 5 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 18) return 'afternoon';
  return 'evening';
}

/**
 * "Good evening, Ralph." — or just "Good evening." when there is no name to
 * use. A blank or whitespace-only name counts as none: Clerk returns `""` for
 * accounts made with an email and no profile.
 */
export function greeting(firstName: string | null | undefined, now: Date = new Date()): string {
  const salutation = `Good ${partOfDay(now.getHours())}`;
  const name = firstName?.trim();
  return name ? `${salutation}, ${name}.` : `${salutation}.`;
}
