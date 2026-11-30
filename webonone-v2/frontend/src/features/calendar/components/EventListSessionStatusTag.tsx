import type { TFunction } from 'i18next'
import { StatusTag, type StatusTagVariant } from '@webonone/ui-kit'
import type { CompanyEvent, SessionRunStatus } from '@/features/calendar/types/event.types'

const RUN_STATUS_VARIANT: Record<SessionRunStatus, StatusTagVariant> = {
  pending: 'pending',
  scheduled: 'pending',
  started: 'verified',
  ended: 'member',
}

function listStatusLabel(
  status: NonNullable<CompanyEvent['listSessionStatus']>,
  t: TFunction<'calendar'>,
): string {
  if (status.sessionIssue === 'staff_leave') return t('schedule.issue.staffLeaveShort')
  if (status.sessionIssue === 'cancelled') return t('schedule.issue.cancelledShort')
  return t(`sessionStatus.${status.runStatus}`)
}

type EventListSessionStatusTagProps = {
  status: CompanyEvent['listSessionStatus']
  t: TFunction<'calendar'>
  className?: string
}

export function EventListSessionStatusTag({ status, t, className }: EventListSessionStatusTagProps) {
  if (!status) {
    return <span className="text-sm text-muted-foreground">—</span>
  }
  const variant: StatusTagVariant = status.sessionIssue
    ? 'rejected'
    : RUN_STATUS_VARIANT[status.runStatus]
  return (
    <StatusTag variant={variant} className={className ?? 'shrink-0 self-center'}>
      {listStatusLabel(status, t)}
    </StatusTag>
  )
}