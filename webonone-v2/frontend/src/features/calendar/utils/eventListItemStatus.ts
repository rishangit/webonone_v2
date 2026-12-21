import type { CompanyEvent, CompanyEventOccurrence } from '@/features/calendar/types/event.types'
import type { SessionWorkflowProgress } from '@/features/calendar/types/eventWorkflowProgress'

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

export function eventListWorkflowProgress(
  item: CompanyEvent | CompanyEventOccurrence,
): SessionWorkflowProgress | null | undefined {
  if (isEventOccurrenceRow(item)) {
    return item.sessionWorkflowProgress
  }
  return item.listSessionStatus?.sessionWorkflowProgress
}