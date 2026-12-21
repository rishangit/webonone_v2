import { useCallback, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { PlatformAlertConfirmDialog } from '@webonone/platform-embed'
import {
  CollectionListView,
  DropdownMenuItem,
  DropdownMenuSeparator,
  ImagePreview,
  ItemListCollectionCard,
  itemListCardImageClassName,
  ItemListContent,
  ItemListEmpty,
  ItemListItem,
  ItemListMenu,
  itemListThumbClassName,
  useToast,
} from '@webonone/ui-kit'
import { useAppDispatch, useAppSelector } from '@/app/store/hooks'
import { WebononeCopyToAiMenuItem } from '@/features/ai/components/WebononeCopyToAiMenuItem'
import { isAllowedParentOrigin } from '@/features/auth/utils/identityConfig'
import { EventListSessionStatusTag } from '@/features/calendar/components/EventListSessionStatusTag'
import { formatEventWhen } from '@/features/calendar/schemas/eventSchemas'
import { eventsActions } from '@/features/calendar/store'
import { eventsApi } from '@/features/calendar/services/eventsApi'
import type { CompanyEvent, CompanyEventOccurrence } from '@/features/calendar/types/event.types'
import {
  eventListSessionStatus,
  isEventOccurrenceRow,
} from '@/features/calendar/utils/eventListItemStatus'
import { formatCalendarYmd } from '@/shared/utils/formatLocaleDate'
import {
  overlayIdentityFromSessionUser,
  type SessionIdentityProfile,
} from '@/shared/utils/overlayIdentityFromSessionUser'

const ASSIGNED_USER_THUMB_CLASS = 'h-8 w-8 shrink-0 rounded-md'

type AssignedDurationUser = {
  displayName: string
  avatarUrl: string | null
}

/** Duration events show the assigned attendee. Specific-time token sessions do not. */
function assignedDurationUser(
  item: EventListRow,
  sessionUser: SessionIdentityProfile | null | undefined,
): AssignedDurationUser | null {
  if (item.timeMode !== 'duration') return null
  const overlaid = overlayIdentityFromSessionUser(item, sessionUser, {
    userId: 'attendeeUserId',
    displayName: 'attendeeDisplayName',
    avatarUrl: 'attendeeImageUrl',
  })
  const displayName = overlaid.attendeeDisplayName?.trim()
  if (!displayName) return null
  return { displayName, avatarUrl: overlaid.attendeeImageUrl }
}

type EventListRow = CompanyEvent | CompanyEventOccurrence

function hasMultiServiceAttendeeGroup(item: EventListRow): boolean {
  return (
    !isEventOccurrenceRow(item) && (item.attendeeGroupedServiceNames?.length ?? 0) > 1
  )
}

function listRowTitle(item: EventListRow, sessionUser: SessionIdentityProfile | null | undefined): string {
  if (hasMultiServiceAttendeeGroup(item)) {
    const user = assignedDurationUser(item, sessionUser)
    if (user) return user.displayName
  }
  return item.serviceName
}

function listRowServicesSubtitle(item: EventListRow): string | null {
  if (!hasMultiServiceAttendeeGroup(item)) return null
  return item.attendeeGroupedServiceNames!.join(', ')
}

function formatListItemWhen(item: EventListRow, language: string): string {
  if (isEventOccurrenceRow(item)) {
    const date = formatCalendarYmd(item.occurrenceDate, language)
    return `${date} · ${item.startTime}–${item.endTime}`
  }
  const focus = item.listSessionStatus?.occurrenceDate
  if (focus) {
    const date = formatCalendarYmd(focus, language)
    return `${date} · ${item.startTime}–${item.endTime}`
  }
  return formatEventWhen(item)
}

type EventsListProps = {
  items: EventListRow[]
  canManage?: boolean
  emptyMessage?: string
  /** When true, rows represent sessions in the selected date range. */
  sessionFilterActive?: boolean
  onRemoved: () => void
}

export function EventsList({
  items,
  canManage = true,
  emptyMessage,
  sessionFilterActive = false,
  onRemoved,
}: EventsListProps) {
  const { t, i18n } = useTranslation('calendar')
  const { t: tc } = useTranslation('common')
  const navigate = useNavigate()
  const dispatch = useAppDispatch()
  const sessionUser = useAppSelector((s) => s.auth.user)
  const { toast } = useToast()
  const [removingId, setRemovingId] = useState<string | null>(null)
  const [pendingRemove, setPendingRemove] = useState<CompanyEvent | null>(null)

  const empty =
    emptyMessage ?? (canManage ? t('events.emptyAdmin') : t('events.emptyMember'))

  const openRow = useCallback(
    (item: EventListRow) => {
      if (sessionFilterActive && isEventOccurrenceRow(item)) {
        navigate(`/calendar/events/${item.id}/sessions/${item.occurrenceDate}`)
        return
      }
      navigate(`/calendar/events/${item.id}`)
    },
    [navigate, sessionFilterActive],
  )

  const columns = useMemo(
    () => [
      {
        id: 'service',
        header: t('events.columnService'),
        sortable: true,
        compare: (a: EventListRow, b: EventListRow) =>
          listRowTitle(a, sessionUser).localeCompare(listRowTitle(b, sessionUser), undefined, {
            sensitivity: 'base',
          }),
        cell: (item: EventListRow) => (
          <button
            type="button"
            className="rounded-md text-left font-medium text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
            onClick={() => openRow(item)}
          >
            <span className="block">{listRowTitle(item, sessionUser)}</span>
            {listRowServicesSubtitle(item) ? (
              <span className="mt-0.5 block text-xs font-normal text-muted-foreground">
                {listRowServicesSubtitle(item)}
              </span>
            ) : null}
          </button>
        ),
      },
      {
        id: 'when',
        header: t('events.columnWhen'),
        sortable: true,
        compare: (a: EventListRow, b: EventListRow) => {
          const left = isEventOccurrenceRow(a)
            ? `${a.occurrenceDate}${a.startTime}`
            : `${a.startsOn}${a.startTime}`
          const right = isEventOccurrenceRow(b)
            ? `${b.occurrenceDate}${b.startTime}`
            : `${b.startsOn}${b.startTime}`
          return left.localeCompare(right)
        },
        cell: (item: EventListRow) => formatListItemWhen(item, i18n.language),
      },
      {
        id: 'user',
        header: t('events.columnUser'),
        sortable: true,
        compare: (a: CompanyEvent, b: CompanyEvent) =>
          (assignedDurationUser(a, sessionUser)?.displayName ?? '').localeCompare(
            assignedDurationUser(b, sessionUser)?.displayName ?? '',
            undefined,
            { sensitivity: 'base' },
          ),
        cell: (item: CompanyEvent) => {
          const user = assignedDurationUser(item, sessionUser)
          if (!user) return '—'
          return (
            <span className="flex min-w-0 items-center gap-2">
              <ImagePreview
                src={user.avatarUrl}
                alt={user.displayName}
                mode="view"
                className={ASSIGNED_USER_THUMB_CLASS}
              />
              <span className="truncate">{user.displayName}</span>
            </span>
          )
        },
      },
      {
        id: 'status',
        header: t('events.columnStatus'),
        sortable: true,
        compare: (a: EventListRow, b: EventListRow) => {
          const left = eventListSessionStatus(a)
          const right = eventListSessionStatus(b)
          const leftKey = left
            ? `${left.sessionIssue ?? ''}:${left.runStatus}`
            : ''
          const rightKey = right
            ? `${right.sessionIssue ?? ''}:${right.runStatus}`
            : ''
          return leftKey.localeCompare(rightKey)
        },
        cell: (item: EventListRow) => (
          <EventListSessionStatusTag status={eventListSessionStatus(item)} t={t} />
        ),
      },
    ],
    [i18n.language, openRow, sessionUser, t],
  )

  async function handleRemove(item: CompanyEvent) {
    setRemovingId(item.id)
    try {
      await eventsApi.delete(item.id)
      dispatch(eventsActions.deleteSucceeded(item.id))
      toast({ title: t('events.toastRemoved') })
      onRemoved()
    } catch (err) {
      const message = err instanceof Error ? err.message : t('events.toastRemoveFailed')
      toast({ title: t('events.toastRemoveFailed'), description: message, variant: 'destructive' })
    } finally {
      setRemovingId(null)
    }
  }

  function renderRowMenu(item: EventListRow) {
    const openEvent = () => navigate(`/calendar/events/${item.id}`)
    return (
      <ItemListMenu ariaLabel={t('actionsFor', { name: listRowTitle(item, sessionUser) })}>
        <DropdownMenuItem onSelect={() => openRow(item)}>
          {sessionFilterActive && isEventOccurrenceRow(item)
            ? t('events.viewSession')
            : t('events.viewDetails')}
        </DropdownMenuItem>
        {sessionFilterActive && isEventOccurrenceRow(item) ? (
          <DropdownMenuItem onSelect={openEvent}>{t('events.viewDetails')}</DropdownMenuItem>
        ) : null}
        <WebononeCopyToAiMenuItem kind="event" id={item.id} label={item.serviceName} />
        {canManage ? (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              disabled={removingId === item.id}
              onSelect={() => setPendingRemove(item)}
              className="text-destructive focus:text-destructive"
            >
              {removingId === item.id ? t('events.removing') : tc('remove')}
            </DropdownMenuItem>
          </>
        ) : null}
      </ItemListMenu>
    )
  }

  function eventCardHeroImage(item: EventListRow) {
    const user = assignedDurationUser(item, sessionUser)
    if (user) {
      return (
        <ImagePreview
          src={user.avatarUrl}
          alt={user.displayName}
          mode="view"
          className={itemListCardImageClassName}
        />
      )
    }
    return (
      <ImagePreview
        src={item.serviceImageUrl}
        alt={item.serviceName}
        mode="view"
        className={itemListCardImageClassName}
      />
    )
  }

  function eventDetails(item: EventListRow, options?: { hideAssignedUserRow?: boolean }) {
    const user = assignedDurationUser(item, sessionUser)
    const listStatus = eventListSessionStatus(item)
    const multiService = hasMultiServiceAttendeeGroup(item)
    const showAssignedUserRow = user && !options?.hideAssignedUserRow && !multiService
    const title = listRowTitle(item, sessionUser)
    const servicesSubtitle = listRowServicesSubtitle(item)
    return (
      <div className="min-w-0 space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="truncate font-medium text-foreground">{title}</p>
          <EventListSessionStatusTag status={listStatus} t={t} className="shrink-0" />
        </div>
        {servicesSubtitle ? (
          <p className="truncate text-xs text-muted-foreground">{servicesSubtitle}</p>
        ) : null}
        <p className="truncate text-xs text-muted-foreground">
          {t('staffLabel', { name: item.staffDisplayName })}
        </p>
        {showAssignedUserRow ? (
          <div className="flex min-w-0 items-center gap-2">
            <ImagePreview
              src={user.avatarUrl}
              alt={user.displayName}
              mode="view"
              className={ASSIGNED_USER_THUMB_CLASS}
            />
            <p className="truncate text-xs text-foreground">{user.displayName}</p>
          </div>
        ) : null}
        {user && options?.hideAssignedUserRow ? (
          <p className="truncate text-xs text-foreground">{user.displayName}</p>
        ) : null}
        <p className="truncate text-xs text-muted-foreground">
          {formatListItemWhen(item, i18n.language)}
        </p>
      </div>
    )
  }

  function rowBody(item: EventListRow) {
    return (
      <div className="flex items-start gap-3">
        <ImagePreview
          src={item.serviceImageUrl}
          alt={item.serviceName}
          mode="view"
          className={itemListThumbClassName}
        />
        {eventDetails(item)}
      </div>
    )
  }

  return (
    <>
      <CollectionListView
        items={items}
        getRowKey={(item) =>
          isEventOccurrenceRow(item) ? `${item.id}:${item.occurrenceDate}` : item.id
        }
        columns={columns}
        empty={<ItemListEmpty>{empty}</ItemListEmpty>}
        renderGridActions={renderRowMenu}
        renderListItem={(item) => (
          <ItemListItem>
            <ItemListContent>
              <button
                type="button"
                className="w-full rounded-md text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"
                onClick={() => openRow(item)}
              >
                {rowBody(item)}
              </button>
            </ItemListContent>
            <EventListSessionStatusTag status={eventListSessionStatus(item)} t={t} />
            {renderRowMenu(item)}
          </ItemListItem>
        )}
        renderCard={(item) => {
          const durationWithUser =
            assignedDurationUser(item, sessionUser) !== null &&
            !hasMultiServiceAttendeeGroup(item)
          const details = eventDetails(item, { hideAssignedUserRow: durationWithUser })
          return (
            <ItemListCollectionCard
              image={eventCardHeroImage(item)}
              menu={renderRowMenu(item)}
              onBodyClick={() => openRow(item)}
            >
              {durationWithUser ? (
                <div className="flex items-start gap-3">
                  <ImagePreview
                    src={item.serviceImageUrl}
                    alt={item.serviceName}
                    mode="view"
                    className={itemListThumbClassName}
                  />
                  <div className="min-w-0 flex-1">{details}</div>
                </div>
              ) : (
                details
              )}
            </ItemListCollectionCard>
          )
        }}
      />
      {canManage ? (
        <PlatformAlertConfirmDialog
          open={pendingRemove !== null}
          title={
            pendingRemove
              ? t('events.removeTitleNamed', { name: pendingRemove.serviceName })
              : t('events.removeTitle')
          }
          description={t('events.removeDescription')}
          isAllowedParentOrigin={isAllowedParentOrigin}
          submitLabel={tc('remove')}
          onOpenChange={(open) => {
            if (!open) setPendingRemove(null)
          }}
          onConfirm={() => {
            if (pendingRemove) void handleRemove(pendingRemove)
          }}
        />
      ) : null}
    </>
  )
}
