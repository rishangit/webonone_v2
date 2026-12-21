import type { CompanyEvent, CompanyEventOccurrence } from '@/features/calendar/types/event.types'
import { isEventOccurrenceRow } from '@/features/calendar/utils/eventListItemStatus'

export type EventListItem = CompanyEvent | CompanyEventOccurrence

function sessionCount(item: CompanyEvent): number {
  return item.sessionOccurrenceDates?.length ?? item.additionalOccurrenceDates?.length ?? 0
}

function pickPrimaryDurationEvent(group: CompanyEvent[]): CompanyEvent {
  const bySessions = [...group].sort(
    (a, b) => sessionCount(b) - sessionCount(a) || a.startsOn.localeCompare(b.startsOn),
  )
  const withStatus = bySessions.filter((item) => item.listSessionStatus)
  if (withStatus.length > 0) {
    const now = Date.now()
    const upcoming = withStatus.filter((item) => {
      const date = item.listSessionStatus!.occurrenceDate
      const end = new Date(`${date}T${item.endTime}:00`).getTime()
      return end > now
    })
    const pool = upcoming.length > 0 ? upcoming : withStatus
    return pool.sort((a, b) => {
      const left = a.listSessionStatus!.occurrenceDate
      const right = b.listSessionStatus!.occurrenceDate
      return left.localeCompare(right)
    })[0]!
  }
  return bySessions[0]!
}

function uniqueServiceNames(group: CompanyEvent[]): string[] {
  return [...new Set(group.map((item) => item.serviceName))].sort((a, b) =>
    a.localeCompare(b, undefined, { sensitivity: 'base' }),
  )
}

/**
 * Series list: one row per duration attendee (all services), matching grouped sessions UI.
 * Occurrence-range lists are unchanged.
 */
export function collapseDurationEventsForList(items: EventListItem[]): EventListItem[] {
  const passthrough: EventListItem[] = []
  const groups = new Map<string, CompanyEvent[]>()

  for (const item of items) {
    if (isEventOccurrenceRow(item)) {
      passthrough.push(item)
      continue
    }
    if (item.timeMode !== 'duration' || !item.attendeeUserId) {
      passthrough.push(item)
      continue
    }
    const key = `${item.companyId}:${item.attendeeUserId}`
    const bucket = groups.get(key) ?? []
    bucket.push(item)
    groups.set(key, bucket)
  }

  const collapsed: EventListItem[] = [...passthrough]
  for (const group of groups.values()) {
    const primary = pickPrimaryDurationEvent(group)
    const serviceNames = uniqueServiceNames(group)
    collapsed.push({
      ...primary,
      attendeeGroupedServiceNames: serviceNames.length > 1 ? serviceNames : undefined,
    })
  }

  return collapsed.sort((a, b) => {
    const leftDate = isEventOccurrenceRow(a) ? a.occurrenceDate : a.startsOn
    const rightDate = isEventOccurrenceRow(b) ? b.occurrenceDate : b.startsOn
    const byDate = rightDate.localeCompare(leftDate)
    if (byDate !== 0) return byDate
    const leftKey =
      !isEventOccurrenceRow(a) && a.attendeeDisplayName
        ? a.attendeeDisplayName
        : a.serviceName
    const rightKey =
      !isEventOccurrenceRow(b) && b.attendeeDisplayName
        ? b.attendeeDisplayName
        : b.serviceName
    return leftKey.localeCompare(rightKey, undefined, { sensitivity: 'base' })
  })
}