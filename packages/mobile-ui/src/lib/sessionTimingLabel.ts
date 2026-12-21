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

export function formatOverdueByLabel(
  duration: string,
  formatLabel?: (duration: string) => string,
): string {
  if (formatLabel) return formatLabel(duration)
  return `Overdue · ${duration}`
}