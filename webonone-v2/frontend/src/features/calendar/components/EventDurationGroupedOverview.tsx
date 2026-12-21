import { useCallback, useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  ImagePreview,
  ItemList,
  ItemListContent,
  ItemListEmpty,
  ItemListItem,
  ItemListStatus,
  StatusTag,
  itemListStatusClassName,
  itemListThumbClassName,
  type StatusTagVariant,
} from '@webonone/ui-kit'
import { useAppSelector } from '@/app/store/hooks'
import { ChangeSessionDialog } from '@/features/calendar/components/ChangeSessionDialog'
import { EventSessionRowMenu } from '@/features/calendar/components/EventSessionRowMenu'
import { SessionScheduleChangeMeta } from '@/features/calendar/components/SessionScheduleChangeMeta'
import { WorkflowProgressReadonlyStepper } from '@/features/calendar/components/WorkflowProgressReadonlyStepper'
import { eventsApi } from '@/features/calendar/services/eventsApi'
import type {
  CompanyEvent,
  CompanyEventOccurrence,
  SessionRunStatus,
} from '@/features/calendar/types/event.types'
import { classifyEventSessionListTab } from '@/features/calendar/utils/eventSessionListTab'
import { listEventSessionOccurrences } from '@/features/calendar/utils/expandEventOccurrences'
import {
  canAccessCompanySession,
  canChangeSession,
  canManageCompanyEvents,
} from '@/features/session/utils/canAccessCompanySession'
import { formatCalendarYmd } from '@/shared/utils/formatLocaleDate'
import { DAY_LABELS } from '@/features/staff/schemas/staffSchemas'
import { canPerformDurationCheckIn } from '@/features/calendar/utils/durationSessionCheckIn'

const RUN_STATUS_VARIANT: Record<SessionRunStatus, StatusTagVariant> = {
  pending: 'pending',
  scheduled: 'pending',
  started: 'verified',
  ended: 'member',
}

function todayYmd(): string {
  const date = new Date()
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function weekdayLabel(ymd: string): string {
  const date = new Date(`${ymd}T12:00:00`)
  return DAY_LABELS[date.getDay()] ?? `D${date.getDay()}`
}

function sessionSources(detail: CompanyEvent): CompanyEvent[] {
  const grouped = detail.attendeeGroupedEvents
  if (grouped && grouped.length > 1) return grouped
  return [detail]
}

function pickFocusOccurrenceDate(
  sessions: CompanyEventOccurrence[],
  now: Date,
): string | null {
  if (sessions.length === 0) return null
  const today = todayYmd()
  if (sessions.some((session) => session.occurrenceDate === today)) return today

  const upcoming = sessions
    .filter((session) => classifyEventSessionListTab(session, now, 'duration') === 'upcoming')
    .sort((a, b) => a.start.localeCompare(b.start))
  if (upcoming[0]) return upcoming[0].occurrenceDate

  const past = sessions
    .filter((session) => classifyEventSessionListTab(session, now, 'duration') === 'past')
    .sort((a, b) => b.start.localeCompare(a.start))
  return past[0]?.occurrenceDate ?? sessions[sessions.length - 1]!.occurrenceDate
}

type FocusOverviewSessionRowProps = {
  session: CompanyEventOccurrence
  showServiceName: boolean
  focusWeekday: string
  statusLabel: string
  language: string
  canConfirmRow: boolean
  canOperate: boolean
  canManage: boolean
  canChangeSchedule: boolean
  canCheckIn: boolean
  onOpen: (session: CompanyEventOccurrence) => void
  onSessionChanged: () => void
  onChangeSchedule: (occurrenceDate: string, eventId: string) => void
}

function FocusOverviewSessionRow({
  session,
  showServiceName,
  focusWeekday,
  statusLabel,
  language,
  canConfirmRow,
  canOperate,
  canManage,
  canChangeSchedule,
  canCheckIn,
  onOpen,
  onSessionChanged,
  onChangeSchedule,
}: FocusOverviewSessionRowProps) {
  const runStatus = session.runStatus ?? 'scheduled'
  const showWorkflowStepper = session.timeMode === 'duration'

  return (
    <ItemListItem>
      <ItemListContent>
        <button
          type="button"
          className="flex w-full items-start gap-3 rounded-md text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"
          onClick={() => onOpen(session)}
        >
          <ImagePreview
            src={session.serviceImageUrl}
            alt={session.serviceName}
            mode="view"
            className={itemListThumbClassName}
          />
          <div className="min-w-0 flex-1">
            <div className="space-y-1">
              {showServiceName ? (
                <p className="truncate font-medium text-foreground">{session.serviceName}</p>
              ) : null}
              <p className="truncate text-sm text-muted-foreground">
                {formatCalendarYmd(session.occurrenceDate, language)}
              </p>
              <p className="truncate text-xs text-muted-foreground">
                {focusWeekday} · {session.startTime}–{session.endTime}
              </p>
              <SessionScheduleChangeMeta
                scheduleChanged={session.scheduleChanged}
                scheduleChangeKind={session.scheduleChangeKind}
                originalStartTime={session.originalStartTime}
                originalEndTime={session.originalEndTime}
              />
              {session.sessionIssue === 'staff_leave' ? (
                <p className="text-xs text-destructive">Staff on leave</p>
              ) : null}
              {session.sessionIssue === 'cancelled' ? (
                <p className="text-xs text-destructive">Session cancelled</p>
              ) : null}
            </div>
            {showWorkflowStepper ? (
              <WorkflowProgressReadonlyStepper
                progress={session.sessionWorkflowProgress}
                className="mt-2.5"
              />
            ) : null}
          </div>
        </button>
      </ItemListContent>
      <ItemListStatus className={itemListStatusClassName}>
        <StatusTag variant={session.sessionIssue ? 'rejected' : RUN_STATUS_VARIANT[runStatus]}>
          {session.sessionIssue === 'staff_leave'
            ? 'Staff leave'
            : session.sessionIssue === 'cancelled'
              ? 'Cancelled'
              : statusLabel}
        </StatusTag>
      </ItemListStatus>
      <EventSessionRowMenu
        eventId={session.id}
        session={session}
        canConfirm={canConfirmRow}
        canOperate={canOperate}
        canManage={canManage}
        canChangeSchedule={canChangeSchedule}
        canCheckIn={canCheckIn}
        onOpen={() => onOpen(session)}
        onChanged={onSessionChanged}
        onChangeSchedule={() => onChangeSchedule(session.occurrenceDate, session.id)}
      />
    </ItemListItem>
  )
}

type AttendeeFocusDaySessionsCardProps = {
  detail: CompanyEvent
  personalOnly?: boolean
  onSessionsChanged?: () => void
}

export function AttendeeFocusDaySessionsCard({
  detail,
  personalOnly = false,
  onSessionsChanged,
}: AttendeeFocusDaySessionsCardProps) {
  const { t, i18n } = useTranslation('calendar')
  const navigate = useNavigate()
  const activeRole = useAppSelector((s) => s.sessionRole.activeRole)
  const activeCompanyId = useAppSelector((s) => s.sessionRole.activeCompanyId)
  const currentUserId = useAppSelector((s) => s.auth.user?.id ?? null)
  const sources = useMemo(() => sessionSources(detail), [detail])
  const [now, setNow] = useState(() => new Date())
  const [occurrenceRefreshKey, setOccurrenceRefreshKey] = useState(0)
  const [changeScheduleTarget, setChangeScheduleTarget] = useState<{
    eventId: string
    occurrenceDate: string
  } | null>(null)

  const canManage = canManageCompanyEvents(activeRole, activeCompanyId)
  const canOperate = !personalOnly && canAccessCompanySession(activeRole, activeCompanyId)
  const canChangeSchedule = canChangeSession(activeRole, activeCompanyId, detail.viewerIsAssignedStaff)
  const canConfirmRow = !personalOnly && (canManage || detail.viewerIsAssignedStaff === true)
  const showServiceName = true

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 60_000)
    return () => window.clearInterval(id)
  }, [])

  const baseSessions = useMemo(() => {
    const all = sources.flatMap((source) => listEventSessionOccurrences(source))
    const deduped = new Map<string, CompanyEventOccurrence>()
    for (const session of all) {
      deduped.set(`${session.id}:${session.occurrenceDate}`, session)
    }
    return [...deduped.values()].sort((a, b) => a.occurrenceDate.localeCompare(b.occurrenceDate))
  }, [sources])

  const focusDate = useMemo(
    () => pickFocusOccurrenceDate(baseSessions, now),
    [baseSessions, now],
  )

  const occurrenceDateBounds = useMemo(() => {
    if (!focusDate) {
      return { from: detail.startsOn, to: detail.startsOn }
    }
    return { from: focusDate, to: focusDate }
  }, [detail.startsOn, focusDate])

  const [sessionsOnFocusDay, setSessionsOnFocusDay] = useState<CompanyEventOccurrence[]>([])

  useEffect(() => {
    if (!focusDate) {
      setSessionsOnFocusDay([])
      return
    }
    const onDay = baseSessions
      .filter((session) => session.occurrenceDate === focusDate)
      .sort((a, b) => a.startTime.localeCompare(b.startTime))
    let cancelled = false
    void eventsApi
      .listOccurrences(occurrenceDateBounds.from, occurrenceDateBounds.to)
      .then((occurrences) => {
        if (cancelled) return
        const byKey = new Map(
          occurrences.map((item) => [`${item.id}:${item.occurrenceDate}`, item] as const),
        )
        setSessionsOnFocusDay(
          onDay.map((session) => {
            const live = byKey.get(`${session.id}:${session.occurrenceDate}`)
            return live ? { ...session, ...live } : session
          }),
        )
      })
      .catch(() => {
        if (!cancelled) setSessionsOnFocusDay(onDay)
      })
    return () => {
      cancelled = true
    }
  }, [
    baseSessions,
    focusDate,
    occurrenceDateBounds.from,
    occurrenceDateBounds.to,
    occurrenceRefreshKey,
  ])

  const focusDateLabel = focusDate ? formatCalendarYmd(focusDate, i18n.language) : ''
  const focusWeekday = focusDate ? weekdayLabel(focusDate) : ''

  const openSession = useCallback(
    (session: CompanyEventOccurrence) => {
      navigate(`/calendar/events/${session.id}/sessions/${session.occurrenceDate}`)
    },
    [navigate],
  )

  function bumpSessionState() {
    setOccurrenceRefreshKey((value) => value + 1)
    onSessionsChanged?.()
  }

  const changeScheduleSession =
    changeScheduleTarget != null
      ? sessionsOnFocusDay.find(
          (item) =>
            item.id === changeScheduleTarget.eventId &&
            item.occurrenceDate === changeScheduleTarget.occurrenceDate,
        )
      : undefined

  const relatedMemberCount =
    changeScheduleSession?.timeMode === 'duration' && changeScheduleSession.attendeeUserId ? 1 : 0

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">{t('eventDetail.focusSession.title')}</CardTitle>
          <CardDescription>
            {focusDate
              ? t('eventDetail.focusSession.description', { date: focusDateLabel })
              : t('eventDetail.focusSession.noDateDescription')}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {sessionsOnFocusDay.length === 0 ? (
            <ItemListEmpty>{t('eventDetail.focusSession.empty')}</ItemListEmpty>
          ) : (
            <ItemList className="py-0">
              {sessionsOnFocusDay.map((session) => {
                const runStatus: SessionRunStatus = session.runStatus ?? 'scheduled'
                const issue = session.sessionIssue
                const statusLabel = issue
                  ? issue === 'staff_leave'
                    ? t('schedule.issue.staffLeaveShort')
                    : t('schedule.issue.cancelledShort')
                  : t(`sessionStatus.${runStatus}`)
                return (
                  <FocusOverviewSessionRow
                    key={`${session.id}:${session.occurrenceDate}`}
                    session={session}
                    showServiceName={showServiceName}
                    focusWeekday={focusWeekday}
                    statusLabel={statusLabel}
                    language={i18n.language}
                    canConfirmRow={canConfirmRow}
                    canOperate={canOperate}
                    canManage={canManage}
                    canChangeSchedule={canChangeSchedule}
                    canCheckIn={canPerformDurationCheckIn({
                      session,
                      personalOnly,
                      canOperate,
                      attendeeUserId: detail.attendeeUserId,
                      currentUserId,
                    })}
                    onOpen={openSession}
                    onSessionChanged={bumpSessionState}
                    onChangeSchedule={(occurrenceDate, eventId) =>
                      setChangeScheduleTarget({ occurrenceDate, eventId })
                    }
                  />
                )
              })}
            </ItemList>
          )}
        </CardContent>
      </Card>
      {changeScheduleSession && changeScheduleTarget ? (
        <ChangeSessionDialog
          open
          eventId={changeScheduleTarget.eventId}
          occurrenceDate={changeScheduleTarget.occurrenceDate}
          currentStartTime={changeScheduleSession.startTime}
          currentEndTime={changeScheduleSession.endTime}
          relatedMemberCount={relatedMemberCount}
          onOpenChange={(open) => {
            if (!open) {
              setChangeScheduleTarget(null)
              bumpSessionState()
            }
          }}
        />
      ) : null}
    </>
  )
}