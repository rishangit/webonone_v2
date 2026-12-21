import type {
  CompanyEventOccurrence,
  EventTimeMode,
  SessionRunStatus,
} from '@/features/calendar/types/event.types'

type SessionForListTab = Pick<CompanyEventOccurrence, 'start' | 'end' | 'runStatus'>

/** Upcoming vs past session tabs — separate from RemainingTime display labels. */
export function classifyEventSessionListTab(
  session: SessionForListTab,
  now: Date,
  timeMode: EventTimeMode,
): 'upcoming' | 'past' {
  const runStatus: SessionRunStatus = session.runStatus ?? 'scheduled'
  if (runStatus === 'ended') return 'past'

  const nowMs = now.getTime()
  const endMs = new Date(session.end).getTime()
  if (Number.isNaN(endMs)) return 'past'

  if (timeMode === 'duration') {
    if (runStatus === 'started') return 'upcoming'
    // Not started: keep overdue (past start, before end) in Upcoming so delay time can show.
    if (nowMs >= endMs) return 'past'
    return 'upcoming'
  }

  if (runStatus === 'started') {
    return nowMs >= endMs ? 'past' : 'upcoming'
  }

  // Window / specific-time, not started — clock past end → Past (unchanged legacy).
  if (nowMs >= endMs) return 'past'
  return 'upcoming'
}