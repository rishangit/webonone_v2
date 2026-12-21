import { formatRemainingDuration } from '@webonone/mobile-ui'
import type { SessionRunStatus } from '@/features/calendar/types/event.types'

type SessionForOverdue = {
  start: string
  runStatus?: SessionRunStatus
}

export function sessionOverdueNotStartedDuration(
  session: SessionForOverdue,
  now: Date,
): string | null {
  const runStatus = session.runStatus ?? 'scheduled'
  if (runStatus === 'started' || runStatus === 'ended') return null

  const startMs = new Date(session.start).getTime()
  if (Number.isNaN(startMs)) return null

  const overdueMs = now.getTime() - startMs
  if (overdueMs <= 0) return null

  return formatRemainingDuration(overdueMs) || '1min'
}