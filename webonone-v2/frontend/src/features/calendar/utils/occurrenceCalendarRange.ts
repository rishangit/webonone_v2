import type { CompanyEventOccurrence } from '@/features/calendar/types/event.types'

const DEFAULT_DURATION_MS = 30 * 60 * 1000

function timeToken(time: string): string {
  const normalized = time.trim()
  if (normalized.length >= 5) return normalized.slice(0, 5)
  return normalized
}

function localOccurrenceInstant(occurrenceDate: string, time: string): Date {
  return new Date(`${occurrenceDate}T${timeToken(time)}:00`)
}

/** Map API occurrence rows to timeline start/end for FullCalendar day/week views. */
export function occurrenceCalendarRange(item: CompanyEventOccurrence): {
  start: Date
  end: Date
} {
  let start = new Date(item.start)
  if (Number.isNaN(start.getTime())) {
    start = localOccurrenceInstant(item.occurrenceDate, item.startTime)
  }

  let end = new Date(item.end)
  if (Number.isNaN(end.getTime()) || end.getTime() <= start.getTime()) {
    end = localOccurrenceInstant(item.occurrenceDate, item.endTime)
  }
  if (Number.isNaN(end.getTime()) || end.getTime() <= start.getTime()) {
    end = new Date(start.getTime() + DEFAULT_DURATION_MS)
  }

  return { start, end }
}