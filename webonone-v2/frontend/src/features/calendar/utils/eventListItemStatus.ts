import type { CompanyEvent, CompanyEventOccurrence } from '@/features/calendar/types/event.types'

export function isEventOccurrenceRow(
  item: CompanyEvent | CompanyEventOccurrence,
): item is CompanyEventOccurrence {
  return 'occurrenceDate' in item && typeof item.occurrenceDate === 'string'
}

export function eventListSessionStatus(
  item: CompanyEvent | CompanyEventOccurrence,
): CompanyEvent['listSessionStatus'] | undefined {
  if (item.listSessionStatus) return item.listSessionStatus
  if (isEventOccurrenceRow(item)) {
    return {
      occurrenceDate: item.occurrenceDate,
      runStatus: item.runStatus,
      sessionIssue: item.sessionIssue ?? null,
    }
  }
  return undefined
}