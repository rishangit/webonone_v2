import type { CompanyEventOccurrence } from '@/features/calendar/types/event.types'

/** True when a duration occurrence is still waiting for check-in (list / menu affordance). */
export function durationOccurrenceCanCheckIn(session: CompanyEventOccurrence): boolean {
  if (session.timeMode !== 'duration' || session.sessionIssue) return false
  if (session.viewerCheckedIn === true) return false
  const progress = session.sessionWorkflowProgress
  if (!progress || progress.done) return false
  const checkInIndex = progress.steps.findIndex((step) => step.kind === 'check_in')
  if (checkInIndex < 0) return false
  if (progress.currentIndex === -1) return true
  return progress.currentIndex === checkInIndex
}

export function canPerformDurationCheckIn(opts: {
  session: CompanyEventOccurrence
  personalOnly: boolean
  canOperate: boolean
  attendeeUserId?: string | null
  currentUserId?: string | null
}): boolean {
  if (!durationOccurrenceCanCheckIn(opts.session)) return false
  const isAttendee =
    Boolean(opts.currentUserId && opts.attendeeUserId === opts.currentUserId)
  if (opts.personalOnly || isAttendee) {
    return isAttendee
  }
  return opts.canOperate
}