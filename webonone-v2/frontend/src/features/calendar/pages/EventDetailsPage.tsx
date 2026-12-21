import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  Alert,
  AlertDescription,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EditableSectionCard,
  FeaturePage,
  ImageCarousel,
  useToast,
} from '@webonone/ui-kit'
import { useAppDispatch, useAppSelector } from '@/app/store/hooks'
import { overlayIdentityFromSessionUser } from '@/shared/utils/overlayIdentityFromSessionUser'
import { WebononeCopyToAiButton } from '@/features/ai/components/WebononeCopyToAiButton'
import {
  EventDetailSectionTabs,
  type EventDetailTabId,
} from '@/features/calendar/components/EventDetailSectionTabs'
import { EventFormDialog } from '@/features/calendar/components/EventFormDialog'
import { AttendeeFocusDaySessionsCard } from '@/features/calendar/components/EventDurationGroupedOverview'
import { EventSessionsList } from '@/features/calendar/components/EventSessionsList'
import { SessionTokenUserIdentity } from '@/features/calendar/components/SessionTokenUserIdentity'
import {
  formatRecurrenceLabel,
  formatTimeModeLabel,
  formatWeekdaysLabel,
  type EventWizardStep,
} from '@/features/calendar/schemas/eventSchemas'
import { eventsActions } from '@/features/calendar/store'
import { eventsApi } from '@/features/calendar/services/eventsApi'
import { formatLocaleDateTime } from '@/shared/utils/formatLocaleDate'
import type { CompanyEvent } from '@/features/calendar/types/event.types'
import { combineEventGalleryImages } from '@/features/calendar/utils/combineEventGalleryImages'
import { CompanyServiceWorkflowOverviewCard } from '@/features/company-catalog/components/CompanyServiceWorkflowOverviewCard'
import { CompanyCatalogReviewsPanel } from '@/features/reviews/components/CompanyCatalogReviewsPanel'
import {
  canAccessCompanySession,
  canManageCompanyEvents,
  isPersonalCalendarSession,
} from '@/features/session/utils/canAccessCompanySession'
import { usePlatformLoading } from '@/features/shell/context/PlatformLoadingContext'
import { useDetailTabParam } from '@/shared/hooks/useDetailTabParam'

const EVENT_DETAIL_TAB_PARAM = ['overview', 'upcoming', 'past', 'sessions'] as const

function DetailField({ label, value }: { label: string; value: string }) {
  return (
    <div className="space-y-1">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <p className="text-sm text-foreground">{value}</p>
    </div>
  )
}

export function EventDetailsPage() {
  const { eventId } = useParams<{ eventId: string }>()
  const navigate = useNavigate()
  const dispatch = useAppDispatch()
  const activeRole = useAppSelector((s) => s.sessionRole.activeRole)
  const activeCompanyId = useAppSelector((s) => s.sessionRole.activeCompanyId)
  const selectionComplete = useAppSelector((s) => s.sessionRole.selectionComplete)
  const sessionUser = useAppSelector((s) => s.auth.user)
  const rawDetail = useAppSelector((s) => s.events.detail) as CompanyEvent | null
  const detail = rawDetail
    ? overlayIdentityFromSessionUser(rawDetail, sessionUser, {
        userId: 'attendeeUserId',
        displayName: 'attendeeDisplayName',
        email: 'attendeeEmail',
        avatarUrl: 'attendeeImageUrl',
      })
    : null
  const detailStatus = useAppSelector((s) => s.events.detailStatus)
  const detailError = useAppSelector((s) => s.events.detailError)

  const { t, i18n } = useTranslation('calendar')
  const [dialog, setDialog] = useState<{ initialStep: EventWizardStep } | null>(null)
  const [approvingPending, setApprovingPending] = useState(false)
  const { toast } = useToast()
  const [rawTab, setTab] = useDetailTabParam(EVENT_DETAIL_TAB_PARAM, 'overview')
  const tab: EventDetailTabId = rawTab === 'sessions' ? 'upcoming' : rawTab

  const loading = detailStatus === 'loading' && !detail
  usePlatformLoading(loading ? 'Loading event…' : null)

  useEffect(() => {
    if (rawTab !== 'sessions') return
    setTab('upcoming')
  }, [rawTab, setTab])

  useEffect(() => {
    if (!eventId) return
    dispatch(eventsActions.fetchDetailRequested({ id: eventId, force: true }))
    return () => {
      dispatch(eventsActions.resetDetail())
    }
  }, [dispatch, eventId])

  const canEdit = selectionComplete && canManageCompanyEvents(activeRole, activeCompanyId)
  const isDuration = detail?.timeMode === 'duration'
  const isPersonal = isPersonalCalendarSession(activeRole, activeCompanyId)
  const pendingCount = detail?.pendingOccurrenceDates?.length ?? 0
  const canApproveWebBookings =
    !isPersonal &&
    pendingCount > 0 &&
    (canEdit || detail?.viewerIsAssignedStaff === true)

  async function approveAllPending() {
    if (!eventId) return
    setApprovingPending(true)
    try {
      await eventsApi.confirmPendingAppointments(eventId)
      dispatch(eventsActions.fetchDetailRequested({ id: eventId, force: true }))
      toast({ title: t('eventDetail.approvePendingSuccess') })
    } catch (err) {
      const message = err instanceof Error ? err.message : t('eventDetail.approvePendingFailed')
      toast({
        title: t('eventDetail.approvePendingFailed'),
        description: message,
        variant: 'destructive',
      })
    } finally {
      setApprovingPending(false)
    }
  }

  function refreshEventDetail(updated?: CompanyEvent) {
    const targetId = updated?.id ?? eventId
    if (updated && targetId !== eventId) {
      navigate(`/calendar/events/${targetId}`, { replace: true })
    }
    if (updated) {
      dispatch(eventsActions.fetchDetailSucceeded(updated))
    }
    if (targetId) {
      dispatch(eventsActions.fetchDetailRequested({ id: targetId, force: true }))
    }
    dispatch(eventsActions.loadListRequested({ force: true }))
  }

  function openWizard(initialStep: EventWizardStep) {
    setDialog({ initialStep })
  }

  if (
    selectionComplete &&
    !canAccessCompanySession(activeRole, activeCompanyId) &&
    !isPersonalCalendarSession(activeRole, activeCompanyId)
  ) {
    return (
      <FeaturePage title="Event" description="Event details">
        <Alert variant="destructive">
          <AlertDescription>Company session required.</AlertDescription>
        </Alert>
      </FeaturePage>
    )
  }

  if (loading) {
    return null
  }

  if (detailError && !detail) {
    return (
      <FeaturePage
        title="Event"
        description="Event details"
        onBack={() => navigate('/calendar/events')}
        backLabel="Back"
      >
        <Alert variant="destructive">
          <AlertDescription>{detailError}</AlertDescription>
        </Alert>
      </FeaturePage>
    )
  }

  if (!detail || !eventId) {
    return null
  }

  const showAttendee = isDuration || Boolean(detail.attendeeDisplayName || detail.attendeeUserId)
  const attendeeGroupedCount = detail.attendeeGroupedEvents?.length ?? 0
  const showServiceWorkflowOverview =
    detail.timeMode === 'duration'
      ? attendeeGroupedCount <= 1
      : !showAttendee
  const pageTitle =
    isDuration &&
    attendeeGroupedCount > 1 &&
    detail.attendeeDisplayName?.trim()
      ? detail.attendeeDisplayName.trim()
      : detail.serviceName
  const overviewGalleryImages = combineEventGalleryImages(detail)
  const durationAttendeeOverview = isDuration && Boolean(detail.attendeeUserId)

  const overviewPanel = (
    <div className="grid grid-cols-1 items-start gap-3 lg:grid-cols-3">
      <div className="flex flex-col gap-3 lg:col-span-2">
        {pendingCount > 0 ? (
          <Alert variant={canApproveWebBookings ? 'default' : undefined}>
            <AlertDescription className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1">
                <p className="font-medium text-foreground">
                  {canApproveWebBookings
                    ? t('eventDetail.pendingAppointmentsTitle')
                    : t('eventDetail.pendingAppointmentsCustomer')}
                </p>
                {canApproveWebBookings ? (
                  <p className="text-sm text-muted-foreground">
                    {t('eventDetail.pendingAppointmentsDescription', { count: pendingCount })}
                  </p>
                ) : null}
              </div>
              {canApproveWebBookings ? (
                <Button
                  type="button"
                  size="sm"
                  disabled={approvingPending}
                  onClick={() => void approveAllPending()}
                >
                  {t('eventDetail.approvePendingAppointments')}
                </Button>
              ) : null}
            </AlertDescription>
          </Alert>
        ) : null}
        {durationAttendeeOverview ? (
          <AttendeeFocusDaySessionsCard
            detail={detail}
            personalOnly={isPersonal}
            onSessionsChanged={() => refreshEventDetail()}
          />
        ) : (
          <>
            <EditableSectionCard
              title="Service"
              description="Catalog service for this event"
              canEdit={canEdit}
              onEdit={() => openWizard(1)}
            >
              {overviewGalleryImages.length > 0 ? (
                <div className="overflow-hidden rounded-md">
                  <ImageCarousel images={overviewGalleryImages} alt={detail.serviceName} />
                </div>
              ) : null}
              <DetailField label="Name" value={detail.serviceName} />
              <DetailField label="Time mode" value={formatTimeModeLabel(detail.timeMode)} />
            </EditableSectionCard>

            <CompanyCatalogReviewsPanel
              companyId={detail.companyId}
              entityKind="service"
              entityId={detail.serviceId}
            />

            <EditableSectionCard
              title="When"
              description={
                isDuration ? 'Date, start time, and optional recurrence' : 'Weekdays, date range, and times'
              }
              canEdit={canEdit}
              onEdit={() => openWizard(isDuration ? 3 : 2)}
            >
              {isDuration ? (
                <>
                  <DetailField
                    label="Schedule"
                    value={formatRecurrenceLabel(detail.recurrence, {
                      startsOn: detail.startsOn,
                      weekdays: detail.weekdays,
                    })}
                  />
                  <DetailField
                    label={detail.recurrence === 'none' ? 'Date' : 'From'}
                    value={detail.startsOn}
                  />
                  {detail.recurrence !== 'none' ? (
                    <DetailField label="Until" value={detail.recurrenceUntil ?? '—'} />
                  ) : null}
                  <DetailField label="Time" value={`${detail.startTime}–${detail.endTime}`} />
                </>
              ) : (
                <>
                  <DetailField
                    label="Weekdays"
                    value={detail.weekdays.length > 0 ? formatWeekdaysLabel(detail.weekdays) : '—'}
                  />
                  <DetailField label="From" value={detail.startsOn} />
                  <DetailField label="Until" value={detail.recurrenceUntil ?? '—'} />
                  <DetailField label="Time" value={`${detail.startTime}–${detail.endTime}`} />
                </>
              )}
            </EditableSectionCard>
          </>
        )}
      </div>

      <div className="flex flex-col gap-3 lg:col-span-1">
        {showAttendee ? (
          <EditableSectionCard
            title="Attendee"
            description="Identity user attending this event"
            canEdit={canEdit && isDuration}
            onEdit={isDuration ? () => openWizard(2) : undefined}
          >
            {isDuration ? (
              <SessionTokenUserIdentity
                displayName={detail.attendeeDisplayName?.trim() || '—'}
                email={detail.attendeeEmail}
                avatarUrl={detail.attendeeImageUrl}
                size="hero"
                nameSize="lg"
                noEmailLabel="No email"
              />
            ) : (
              <>
                <DetailField label="Name" value={detail.attendeeDisplayName ?? '—'} />
                <DetailField label="Email" value={detail.attendeeEmail ?? '—'} />
              </>
            )}
          </EditableSectionCard>
        ) : null}

        {showServiceWorkflowOverview ? (
          <CompanyServiceWorkflowOverviewCard
            serviceId={detail.serviceId}
            companyId={activeCompanyId ?? undefined}
          />
        ) : null}

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Record</CardTitle>
            <CardDescription>Event record metadata</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <DetailField
              label="Created"
              value={formatLocaleDateTime(detail.createdAt, i18n.language)}
            />
            <DetailField
              label="Updated"
              value={formatLocaleDateTime(detail.updatedAt, i18n.language)}
            />
          </CardContent>
        </Card>
      </div>
    </div>
  )

  return (
    <FeaturePage
      title={pageTitle}
      description={
        attendeeGroupedCount > 1
          ? t('eventDetail.groupedAttendeeDescription')
          : 'Company calendar event details.'
      }
      onBack={() => navigate('/calendar/events')}
      backLabel="Back"
      actions={<WebononeCopyToAiButton kind="event" id={eventId} label={pageTitle} />}
    >
      <EventDetailSectionTabs
        ariaLabel={t('eventDetail.ariaSections')}
        tab={tab}
        onTabChange={(next) => setTab(next)}
        overview={overviewPanel}
        upcoming={
          <EventSessionsList
            event={detail}
            listTab="upcoming"
            personalOnly={isPersonal}
            canExpand={canEdit}
            onSessionsChanged={refreshEventDetail}
            onExpanded={refreshEventDetail}
          />
        }
        past={
          <EventSessionsList
            event={detail}
            listTab="past"
            personalOnly={isPersonal}
            canExpand={canEdit}
            onSessionsChanged={refreshEventDetail}
            onExpanded={refreshEventDetail}
          />
        }
      />

      {dialog && canEdit ? (
        <EventFormDialog
          open
          id={eventId}
          initialStep={dialog.initialStep}
          onOpenChange={(open) => {
            if (!open) setDialog(null)
          }}
          onSaved={() => {
            dispatch(eventsActions.fetchDetailRequested({ id: eventId, force: true }))
            setDialog(null)
          }}
        />
      ) : null}
    </FeaturePage>
  )
}
