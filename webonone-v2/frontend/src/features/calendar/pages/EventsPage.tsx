import { useEffect, useMemo, useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  Alert,
  AlertDescription,
  DatePicker,
  FeaturePage,
  FormField,
  ItemListViewToggle,
  ListAddButton,
  ListFilterPanel,
  ListFilterTrigger,
  ListPageActions,
  ListPageBody,
  ListPageFooter,
  SearchInput,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  useToast,
} from '@webonone/ui-kit'
import { useListDisplayModeControl } from '@/shared/hooks/useListDisplayModeControl'
import { useAppSelector } from '@/app/store/hooks'
import { usePlatformLoading } from '@/features/shell/context/PlatformLoadingContext'
import { EventFormDialog } from '@/features/calendar/components/EventFormDialog'
import { EventsList } from '@/features/calendar/components/EventsList'
import { eventsActions } from '@/features/calendar/store'
import {
  canAccessCompanySession,
  canBrowseCalendar,
  canManageCompanyEvents,
  isPersonalCalendarSession,
} from '@/features/session/utils/canAccessCompanySession'
import { useEpicCatalogList } from '@/shared/hooks/useEpicCatalogList'
import {
  EVENT_LIST_RANGE_KEYS,
  eventListPresetRange,
  eventListYmdFromDate,
  type EventListRangeKey,
} from '@/features/calendar/utils/eventListDateRange'
import { collapseDurationEventsForList } from '@/features/calendar/utils/collapseDurationEventsForList'
import type { CompanyEvent } from '@/features/calendar/types/event.types'

function ymdToLocalDate(ymd: string): Date {
  return new Date(`${ymd}T12:00:00`)
}

function CompanyEventsPage({ personal }: { personal: boolean }) {
  const { t } = useTranslation('calendar')
  const { toast } = useToast()
  const navigate = useNavigate()
  const [dialog, setDialog] = useState<{ id?: string } | null>(null)
  const list = useEpicCatalogList((s) => s.events, eventsActions)
  const { mode: listDisplayMode, setMode: setListDisplayMode } = useListDisplayModeControl()
  const [appliedRangeKey, setAppliedRangeKey] = useState<EventListRangeKey>('all')
  const [filtersApplied, setFiltersApplied] = useState(false)
  const [draftRangeKey, setDraftRangeKey] = useState<EventListRangeKey>('all')
  const [draftCustomFrom, setDraftCustomFrom] = useState<Date | undefined>()
  const [draftCustomTo, setDraftCustomTo] = useState<Date | undefined>()
  const activeRole = useAppSelector((s) => s.sessionRole.activeRole)
  const activeCompanyId = useAppSelector((s) => s.sessionRole.activeCompanyId)
  const canManage = !personal && canManageCompanyEvents(activeRole, activeCompanyId)
  usePlatformLoading(list.loading ? t('events.loading') : null)
  const description = personal
    ? t('events.descriptionMember')
    : canManage
      ? t('events.descriptionAdmin')
      : t('events.descriptionStaff')
  const emptyMessage = personal
    ? t('events.emptyMember')
    : canManage
      ? t('events.emptyAdmin')
      : t('events.emptyStaff')

  const sessionFilterActive = Boolean(list.extraFilters.from && list.extraFilters.to)

  const listItems = useMemo(() => {
    if (sessionFilterActive) return list.items
    return collapseDurationEventsForList(list.items)
  }, [list.items, sessionFilterActive])

  useEffect(() => {
    if (!list.filterOpen) return
    setDraftRangeKey(appliedRangeKey)
    if (appliedRangeKey === 'custom') {
      const fromYmd = list.extraFilters.from
      const toYmd = list.extraFilters.to
      setDraftCustomFrom(fromYmd ? ymdToLocalDate(fromYmd) : undefined)
      setDraftCustomTo(toYmd ? ymdToLocalDate(toYmd) : undefined)
    } else {
      setDraftCustomFrom(undefined)
      setDraftCustomTo(undefined)
    }
  }, [appliedRangeKey, list.extraFilters.from, list.extraFilters.to, list.filterOpen])

  function applyDateFilters() {
    if (draftRangeKey === 'all') {
      setAppliedRangeKey('all')
      setFiltersApplied(false)
      list.setExtraFilters({})
      list.setFilterOpen(false)
      return
    }
    if (draftRangeKey === 'custom') {
      const from = eventListYmdFromDate(draftCustomFrom)
      const to = eventListYmdFromDate(draftCustomTo)
      if (!from || !to) {
        toast({
          title: t('events.filterCustomRangeRequired'),
          variant: 'destructive',
        })
        return
      }
      if (to < from) {
        toast({
          title: t('events.filterCustomRangeOrder'),
          variant: 'destructive',
        })
        return
      }
      setAppliedRangeKey('custom')
      setFiltersApplied(true)
      list.setExtraFilters({ from, to })
      list.setFilterOpen(false)
      return
    }
    const { from, to } = eventListPresetRange(draftRangeKey)
    setAppliedRangeKey(draftRangeKey)
    setFiltersApplied(true)
    list.setExtraFilters({ from, to })
    list.setFilterOpen(false)
  }

  function clearDateFilters() {
    setAppliedRangeKey('all')
    setFiltersApplied(false)
    setDraftRangeKey('all')
    setDraftCustomFrom(undefined)
    setDraftCustomTo(undefined)
    list.setExtraFilters({})
  }

  return (
    <FeaturePage
      title={t('events.title')}
      description={description}
      actions={
        <ListPageActions>
          <SearchInput
            value={list.q}
            onChange={(event) => list.setQ(event.target.value)}
            onClear={() => list.setQ('')}
            placeholder={t('events.searchPlaceholder')}
            className="w-64"
            aria-label={t('events.searchAria')}
          />
          <ListFilterTrigger
            active={list.filterOpen || filtersApplied}
            onClick={() => list.setFilterOpen(!list.filterOpen)}
            aria-label={t('events.filterAria')}
          />
          <ItemListViewToggle value={listDisplayMode} onChange={setListDisplayMode} />
          {canManage ? (
            <ListAddButton onClick={() => setDialog({})}>{t('events.addEvent')}</ListAddButton>
          ) : null}
        </ListPageActions>
      }
    >
      <ListFilterPanel
        open={list.filterOpen}
        onOpenChange={list.setFilterOpen}
        title={t('events.filterTitle')}
        onApply={applyDateFilters}
        onClear={clearDateFilters}
      >
        <div className="grid gap-4">
          <FormField label={t('events.filterDateRange')} htmlFor="events-date-range">
            <Select
              value={draftRangeKey}
              onValueChange={(value) => setDraftRangeKey(value as EventListRangeKey)}
            >
              <SelectTrigger id="events-date-range" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {EVENT_LIST_RANGE_KEYS.map((key) => (
                  <SelectItem key={key} value={key}>
                    {t(`events.datePresets.${key}`)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </FormField>
          {draftRangeKey === 'custom' ? (
            <>
              <FormField label={t('events.filterFrom')} htmlFor="events-filter-from">
                <DatePicker
                  id="events-filter-from"
                  withIcon
                  value={draftCustomFrom}
                  onChange={setDraftCustomFrom}
                  placeholder={t('events.filterFrom')}
                />
              </FormField>
              <FormField label={t('events.filterTo')} htmlFor="events-filter-to">
                <DatePicker
                  id="events-filter-to"
                  withIcon
                  value={draftCustomTo}
                  onChange={setDraftCustomTo}
                  placeholder={t('events.filterTo')}
                />
              </FormField>
            </>
          ) : null}
        </div>
      </ListFilterPanel>

      {list.error ? (
        <Alert variant="destructive">
          <AlertDescription>{list.error}</AlertDescription>
        </Alert>
      ) : null}

      <ListPageBody>
        <div className="flex-1">
          {!list.loading ? (
            <EventsList
              items={listItems}
              canManage={canManage}
              emptyMessage={emptyMessage}
              sessionFilterActive={sessionFilterActive}
              onRemoved={() => list.load(list.page, list.pageSize, true)}
            />
          ) : null}
        </div>
        <ListPageFooter
          className="mt-auto"
          totalCount={list.total}
          currentPage={list.page}
          pageSize={list.pageSize}
          loadedCount={list.items.length}
          hasMore={list.hasMore}
          loadingMore={list.loadingMore}
          onPageChange={(page) => list.load(page, list.pageSize)}
          onPageSizeChange={(pageSize) => list.load(1, pageSize, true)}
          pageSizeOptions={[12, 24, 48]}
          onLoadMore={list.loadMore}
          onModeChange={() => list.load(1, list.pageSize, true)}
        />
      </ListPageBody>

      {dialog && canManage ? (
        <EventFormDialog
          open
          id={dialog.id}
          onOpenChange={(open) => {
            if (!open) setDialog(null)
          }}
          onSaved={(item: CompanyEvent) => {
            list.load(1, list.pageSize, true)
            if (!dialog.id) {
              navigate(`/calendar/events/${item.id}`)
            }
          }}
        />
      ) : null}
    </FeaturePage>
  )
}

export function EventsPage() {
  const activeRole = useAppSelector((s) => s.sessionRole.activeRole)
  const activeCompanyId = useAppSelector((s) => s.sessionRole.activeCompanyId)
  const selectionComplete = useAppSelector((s) => s.sessionRole.selectionComplete)

  if (selectionComplete && !canBrowseCalendar(activeRole)) {
    return <Navigate to="/" replace />
  }

  const personal = isPersonalCalendarSession(activeRole, activeCompanyId)
  if (
    selectionComplete &&
    !canAccessCompanySession(activeRole, activeCompanyId) &&
    !personal
  ) {
    return <Navigate to="/" replace />
  }

  return <CompanyEventsPage personal={personal} />
}
