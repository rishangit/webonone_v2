/** Shared copy for session start overdue / countdown (matches calendar session controls). */
export function formatDueInLabel(
  duration: string,
  formatLabel?: (duration: string) => string,
): string {
  if (formatLabel) return formatLabel(duration)
  return `Due in ${duration}`
}

export function formatDelayedByLabel(
  duration: string,
  formatLabel?: (duration: string) => string,
): string {
  if (formatLabel) return formatLabel(duration)
  return `Delayed · ${duration}`
}

/** Missed slot: scheduled start passed and the run never started (typically Past tab). */
export function formatOverdueByLabel(
  duration: string,
  formatLabel?: (duration: string) => string,
): string {
  if (formatLabel) return formatLabel(duration)
  return `Overdue · ${duration}`
}