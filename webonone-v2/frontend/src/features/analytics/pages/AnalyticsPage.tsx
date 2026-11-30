import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import {
  Alert,
  AlertDescription,
  DatePicker,
  FeaturePage,
  FormField,
  ListFilterPanel,
  ListFilterTrigger,
  PriceDisplay,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  useToast,
} from '@webonone/ui-kit'
import { useAppDispatch, useAppSelector } from '@/app/store/hooks'
import { usePlatformLoading } from '@/features/shell/context/PlatformLoadingContext'
import { canAccessCompanySession } from '@/features/session/utils/canAccessCompanySession'
import { formatLkr } from '@/shared/utils/formatMoney'
import { analyticsActions } from '@/features/analytics/store'
import {
  analyticsDateRange,
  analyticsYmdFromDate,
} from '@/features/analytics/utils/analyticsRange'
import type { NamedAmount, NamedCount } from '@/features/analytics/types/analytics.types'
import {
  ANALYTICS_FILTER_RANGE_KEYS,
  type AnalyticsFilterRangeKey,
} from '@/features/analytics/schemas/analyticsRange'
import { StatCard } from '@/shared/components/StatCard'
import { AnalyticsChartCard } from '@/features/analytics/components/AnalyticsChartCard'
import { AnalyticsLineChart } from '@/features/analytics/components/charts/AnalyticsLineChart'
import { AnalyticsPieChart } from '@/features/analytics/components/charts/AnalyticsPieChart'
import { AnalyticsBarChart } from '@/features/analytics/components/charts/AnalyticsBarChart'

function ymdToLocalDate(ymd: string): Date {
  return new Date(`${ymd}T12:00:00`)
}

function hasPositive(values: Array<{ amount?: number; value?: number; count?: number; profit?: number }>): boolean {
  return values.some((item) => (item.amount ?? item.value ?? item.count ?? item.profit ?? 0) > 0)
}

function amountsToPie(items: NamedAmount[], labelOf: (key: string) => string) {
  return items.map((item) => ({ name: labelOf(item.key) || item.label, value: item.amount }))
}

function countsToPie(items: NamedCount[], labelOf: (key: string) => string) {
  return items.map((item) => ({ name: labelOf(item.key) || item.label, value: item.count }))
}

function amountsToBars(items: NamedAmount[]) {
  return items.map((item) => ({ name: item.label, value: item.amount }))
}

function countsToBars(items: NamedCount[], labelOf: (key: string) => string) {
  return items.map((item) => ({ name: labelOf(item.key) || item.label, value: item.count }))
}

export function AnalyticsPage() {
  const { t, i18n } = useTranslation('analytics')
  const { toast } = useToast()
  const dispatch = useAppDispatch()
  const activeRole = useAppSelector((s) => s.sessionRole.activeRole)
  const activeCompanyId = useAppSelector((s) => s.sessionRole.activeCompanyId)
  const selectionComplete = useAppSelector((s) => s.sessionRole.selectionComplete)
  const { company, platform, status, error, lastFetchedAt } = useAppSelector((s) => s.analytics)
  const [filterOpen, setFilterOpen] = useState(false)
  const [appliedRangeKey, setAppliedRangeKey] = useState<AnalyticsFilterRangeKey>('30d')
  const [appliedCustomFrom, setAppliedCustomFrom] = useState<string | undefined>()
  const [appliedCustomTo, setAppliedCustomTo] = useState<string | undefined>()
  const [draftRangeKey, setDraftRangeKey] = useState<AnalyticsFilterRangeKey>('30d')
  const [draftCustomFrom, setDraftCustomFrom] = useState<Date | undefined>()
  const [draftCustomTo, setDraftCustomTo] = useState<Date | undefined>()
  const [filtersApplied, setFiltersApplied] = useState(false)

  const range = useMemo(() => {
    if (appliedRangeKey === 'custom') {
      if (appliedCustomFrom && appliedCustomTo) {
        return { from: appliedCustomFrom, to: appliedCustomTo }
      }
      return analyticsDateRange('30d')
    }
    return analyticsDateRange(appliedRangeKey)
  }, [appliedCustomFrom, appliedCustomTo, appliedRangeKey])

  useEffect(() => {
    if (!filterOpen) return
    setDraftRangeKey(appliedRangeKey)
    if (appliedRangeKey === 'custom') {
      setDraftCustomFrom(appliedCustomFrom ? ymdToLocalDate(appliedCustomFrom) : undefined)
      setDraftCustomTo(appliedCustomTo ? ymdToLocalDate(appliedCustomTo) : undefined)
    } else {
      setDraftCustomFrom(undefined)
      setDraftCustomTo(undefined)
    }
  }, [appliedCustomFrom, appliedCustomTo, appliedRangeKey, filterOpen])

  function applyDateFilters() {
    if (draftRangeKey === 'custom') {
      const from = analyticsYmdFromDate(draftCustomFrom)
      const to = analyticsYmdFromDate(draftCustomTo)
      if (!from || !to) {
        toast({
          title: t('filterCustomRangeRequired'),
          variant: 'destructive',
        })
        return
      }
      if (to < from) {
        toast({
          title: t('filterCustomRangeOrder'),
          variant: 'destructive',
        })
        return
      }
      setAppliedRangeKey('custom')
      setAppliedCustomFrom(from)
      setAppliedCustomTo(to)
      setFiltersApplied(true)
      setFilterOpen(false)
      return
    }
    setAppliedRangeKey(draftRangeKey)
    setAppliedCustomFrom(undefined)
    setAppliedCustomTo(undefined)
    setFiltersApplied(true)
    setFilterOpen(false)
  }

  function clearDateFilters() {
    setAppliedRangeKey('30d')
    setAppliedCustomFrom(undefined)
    setAppliedCustomTo(undefined)
    setDraftRangeKey('30d')
    setDraftCustomFrom(undefined)
    setDraftCustomTo(undefined)
    setFiltersApplied(false)
  }

  const isSuperAdmin = activeRole === 'super_admin'
  const isCompanyAdmin = activeRole === 'company_admin'
  const hasCompany = canAccessCompanySession(activeRole, activeCompanyId)
  const showRevenue = isCompanyAdmin
  const kind = isSuperAdmin ? 'platform' : 'company'
  const sessionKey = `${activeRole ?? ''}:${activeCompanyId ?? ''}:${kind}:${range.from}:${range.to}`
  const awaitingFirstLoad =
    selectionComplete &&
    (isSuperAdmin || hasCompany) &&
    lastFetchedAt === null &&
    !error

  usePlatformLoading(awaitingFirstLoad || status === 'loading' ? t('loading') : null)

  useEffect(() => {
    if (!selectionComplete) return
    if (isSuperAdmin) {
      dispatch(
        analyticsActions.loadRequested({
          kind: 'platform',
          from: range.from,
          to: range.to,
          sessionKey,
        }),
      )
      return
    }
    if (!hasCompany) return
    dispatch(
      analyticsActions.loadRequested({
        kind: 'company',
        from: range.from,
        to: range.to,
        sessionKey,
      }),
    )
  }, [selectionComplete, isSuperAdmin, hasCompany, range.from, range.to, sessionKey, dispatch])

  const pageActions = (
    <ListFilterTrigger
      active={filterOpen || filtersApplied}
      onClick={() => setFilterOpen(!filterOpen)}
      aria-label={t('filterAria')}
    />
  )

  const filterPanel = (
    <ListFilterPanel
      open={filterOpen}
      onOpenChange={setFilterOpen}
      title={t('filterTitle')}
      onApply={applyDateFilters}
      onClear={clearDateFilters}
    >
      <div className="grid gap-4">
        <FormField label={t('filterDateRange')} htmlFor="analytics-date-range">
          <Select
            value={draftRangeKey}
            onValueChange={(value) => setDraftRangeKey(value as AnalyticsFilterRangeKey)}
          >
            <SelectTrigger id="analytics-date-range" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {ANALYTICS_FILTER_RANGE_KEYS.map((key) => (
                <SelectItem key={key} value={key}>
                  {t(`range.${key}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FormField>
        {draftRangeKey === 'custom' ? (
          <>
            <FormField label={t('filterFrom')} htmlFor="analytics-filter-from">
              <DatePicker
                id="analytics-filter-from"
                withIcon
                value={draftCustomFrom}
                onChange={setDraftCustomFrom}
                placeholder={t('filterFrom')}
              />
            </FormField>
            <FormField label={t('filterTo')} htmlFor="analytics-filter-to">
              <DatePicker
                id="analytics-filter-to"
                withIcon
                value={draftCustomTo}
                onChange={setDraftCustomTo}
                placeholder={t('filterTo')}
              />
            </FormField>
          </>
        ) : null}
      </div>
    </ListFilterPanel>
  )

  const pageDescription =
    isSuperAdmin && selectionComplete ? t('platformDescription') : t('description')

  let body: ReactNode = null

  if (selectionComplete && !isSuperAdmin && !hasCompany) {
    body = (
      <Alert>
        <AlertDescription>{t('needCompany')}</AlertDescription>
      </Alert>
    )
  } else if (isSuperAdmin) {
    body = (
      <>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <StatCard title={t('kpis.companies')} value={platform?.kpis.companyCount ?? '—'} />
          <StatCard title={t('kpis.staff')} value={platform?.kpis.staffCount ?? '—'} />
        </div>
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
          <AnalyticsChartCard
            title={t('charts.companiesByStatus')}
            emptyLabel={platform && hasPositive(platform.companiesByStatus) ? null : t('emptyChart')}
          >
            <AnalyticsPieChart
              data={countsToPie(platform?.companiesByStatus ?? [], (key) => t(`progress.${key}`))}
              formatValue={(value) => String(value)}
            />
          </AnalyticsChartCard>
          <AnalyticsChartCard
            title={t('charts.companiesOverTime')}
            emptyLabel={platform && hasPositive(platform.companiesOverTime) ? null : t('emptyChart')}
          >
            <AnalyticsLineChart
              data={platform?.companiesOverTime ?? []}
              valueLabel={t('value.count')}
              language={i18n.language}
            />
          </AnalyticsChartCard>
        </div>
      </>
    )
  } else {
    const catalogMix = amountsToPie(company?.revenueByKind ?? [], (key) => t(`kind.${key}`))
    const paymentMix = amountsToPie(company?.revenueByPaymentMethod ?? [], (key) => t(`payment.${key}`))
    const runStatus = countsToPie(company?.eventRunStatus ?? [], (key) => t(`runStatus.${key}`))
    const tokenBars = countsToBars(company?.tokenStatus ?? [], (key) => t(`tokenStatus.${key}`))

    body = (
      <>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {showRevenue ? (
          <>
            <StatCard
              title={t('kpis.revenue')}
              value={
                company ? <PriceDisplay value={company.kpis.revenueTotal} size="lg" /> : '—'
              }
            />
            <StatCard
              title={t('kpis.profit')}
              value={
                company ? <PriceDisplay value={company.kpis.profitTotal} size="lg" /> : '—'
              }
            />
            <StatCard title={t('kpis.sales')} value={company?.kpis.saleCount ?? '—'} />
            <StatCard title={t('kpis.customers')} value={company?.kpis.uniqueCustomers ?? '—'} />
          </>
        ) : null}
        <StatCard title={t('kpis.staff')} value={company?.kpis.staffCount ?? '—'} />
        <StatCard title={t('kpis.products')} value={company?.kpis.productCount ?? '—'} />
        <StatCard title={t('kpis.services')} value={company?.kpis.serviceCount ?? '—'} />
        <StatCard title={t('kpis.spaces')} value={company?.kpis.spaceCount ?? '—'} />
        <StatCard title={t('kpis.occurrences')} value={company?.kpis.occurrenceCount ?? '—'} />
        <StatCard title={t('kpis.checkIns')} value={company?.kpis.checkInCount ?? '—'} />
        <StatCard
          title={t('progress.title')}
          value={company ? t(`progress.${company.companyProgress.status}`) : '—'}
        />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        {showRevenue ? (
          <>
            <AnalyticsChartCard
              title={t('charts.revenueOverTime')}
              emptyLabel={company && hasPositive(company.revenueOverTime) ? null : t('emptyChart')}
            >
              <AnalyticsLineChart
                data={company?.revenueOverTime ?? []}
                valueLabel={t('value.revenue')}
                profitLabel={t('value.profit')}
                formatValue={formatLkr}
                language={i18n.language}
              />
            </AnalyticsChartCard>
            <AnalyticsChartCard
              title={t('charts.revenueByKind')}
              emptyLabel={hasPositive(catalogMix) ? null : t('emptyChart')}
            >
              <AnalyticsPieChart data={catalogMix} formatValue={formatLkr} />
            </AnalyticsChartCard>
            <AnalyticsChartCard
              title={t('charts.revenueByPayment')}
              emptyLabel={hasPositive(paymentMix) ? null : t('emptyChart')}
            >
              <AnalyticsPieChart data={paymentMix} formatValue={formatLkr} />
            </AnalyticsChartCard>
            <AnalyticsChartCard
              title={t('charts.topProducts')}
              emptyLabel={
                company && hasPositive(company.topItems.product) ? null : t('emptyChart')
              }
            >
              <AnalyticsBarChart
                data={amountsToBars(company?.topItems.product ?? [])}
                valueLabel={t('value.revenue')}
                formatValue={formatLkr}
              />
            </AnalyticsChartCard>
            <AnalyticsChartCard
              title={t('charts.topServices')}
              emptyLabel={
                company && hasPositive(company.topItems.service) ? null : t('emptyChart')
              }
            >
              <AnalyticsBarChart
                data={amountsToBars(company?.topItems.service ?? [])}
                valueLabel={t('value.revenue')}
                formatValue={formatLkr}
              />
            </AnalyticsChartCard>
            <AnalyticsChartCard
              title={t('charts.topSpaces')}
              emptyLabel={company && hasPositive(company.topItems.space) ? null : t('emptyChart')}
            >
              <AnalyticsBarChart
                data={amountsToBars(company?.topItems.space ?? [])}
                valueLabel={t('value.revenue')}
                formatValue={formatLkr}
              />
            </AnalyticsChartCard>
            <AnalyticsChartCard
              title={t('charts.topCustomers')}
              emptyLabel={company && hasPositive(company.topCustomers) ? null : t('emptyChart')}
            >
              <AnalyticsBarChart
                data={amountsToBars(company?.topCustomers ?? [])}
                valueLabel={t('value.revenue')}
                formatValue={formatLkr}
              />
            </AnalyticsChartCard>
            <AnalyticsChartCard
              title={t('charts.salesByStaff')}
              emptyLabel={company && hasPositive(company.salesByStaff) ? null : t('emptyChart')}
            >
              <AnalyticsBarChart
                data={amountsToBars(company?.salesByStaff ?? [])}
                valueLabel={t('value.revenue')}
                formatValue={formatLkr}
              />
            </AnalyticsChartCard>
          </>
        ) : null}

        <AnalyticsChartCard
          title={t('charts.eventRunStatus')}
          emptyLabel={hasPositive(runStatus) ? null : t('emptyChart')}
        >
          <AnalyticsPieChart data={runStatus} />
        </AnalyticsChartCard>
        <AnalyticsChartCard
          title={t('charts.tokenStatus')}
          emptyLabel={hasPositive(tokenBars) ? null : t('emptyChart')}
        >
          <AnalyticsBarChart
            data={tokenBars}
            valueLabel={t('value.count')}
            layout="horizontal"
          />
        </AnalyticsChartCard>
        <AnalyticsChartCard
          title={t('charts.checkInsOverTime')}
          emptyLabel={company && hasPositive(company.checkInsOverTime) ? null : t('emptyChart')}
        >
          <AnalyticsLineChart
            data={company?.checkInsOverTime ?? []}
            valueLabel={t('value.count')}
            language={i18n.language}
          />
        </AnalyticsChartCard>
      </div>
      </>
    )
  }

  const showError =
    error &&
    (isSuperAdmin || hasCompany) &&
    !(selectionComplete && !isSuperAdmin && !hasCompany)

  return (
    <FeaturePage title={t('title')} description={pageDescription} actions={pageActions}>
      {filterPanel}
      {showError ? (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}
      {body}
    </FeaturePage>
  )
}
