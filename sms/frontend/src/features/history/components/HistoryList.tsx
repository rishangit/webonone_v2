import { useCallback, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import {
  CollectionListView,
  DropdownMenuItem,
  ItemListContent,
  ItemListEmpty,
  ItemListItem,
  ItemListMenu,
  dateSortColumn,
} from '@webonone/ui-kit'
import type { HistoryItem } from '@/shared/types/sms.types'
import { formatDisplayDateTime } from '@/shared/utils/formatDisplayDate'

interface HistoryListProps {
  items: HistoryItem[]
}

export function HistoryList({ items }: HistoryListProps) {
  const { t, i18n } = useTranslation('shell')
  const { t: tQueue } = useTranslation('queue')
  const rows = Array.isArray(items) ? items : []

  const templateLabel = useCallback(
    (item: HistoryItem): string => item.templateSlug?.trim() || tQueue('freeform'),
    [tQueue],
  )

  const statusLabel = useCallback(
    (status: HistoryItem['status']): string => {
      if (status === 'sent') return t('statusSent')
      if (status === 'skipped') return t('statusSkipped')
      return t('statusFailed')
    },
    [t],
  )

  const columns = useMemo(
    () => [
      {
        id: 'to',
        header: 'To',
        sortable: true,
        compare: (a: HistoryItem, b: HistoryItem) =>
          a.toNumber.localeCompare(b.toNumber, undefined, { sensitivity: 'base' }),
        cell: (item: HistoryItem) => item.toNumber,
      },
      {
        id: 'template',
        header: t('historyColumnTemplate'),
        sortable: true,
        compare: (a: HistoryItem, b: HistoryItem) =>
          templateLabel(a).localeCompare(templateLabel(b), undefined, { sensitivity: 'base' }),
        cell: (item: HistoryItem) => (
          <span className="text-muted-foreground">{templateLabel(item)}</span>
        ),
      },
      {
        id: 'status',
        header: 'Status',
        cell: (item: HistoryItem) => statusLabel(item.status),
      },
      dateSortColumn<HistoryItem>(
        'created',
        'Created',
        (item) => item.createdAt,
        (iso) => formatDisplayDateTime(iso, i18n.language),
      ),
    ],
    [i18n.language, statusLabel, t, templateLabel],
  )

  function renderRowMenu(item: HistoryItem) {
    return (
      <ItemListMenu ariaLabel={t('historyActionsFor', { name: item.toNumber })}>
        <DropdownMenuItem disabled>{statusLabel(item.status)}</DropdownMenuItem>
      </ItemListMenu>
    )
  }

  function rowBody(item: HistoryItem) {
    return (
      <>
        <p className="font-medium">{item.toNumber}</p>
        <p className="text-xs text-muted-foreground">
          {templateLabel(item)} · {statusLabel(item.status)} ·{' '}
          {item.createdAt ? formatDisplayDateTime(item.createdAt, i18n.language) : '—'}
        </p>
        {item.errorMessage ? (
          <p
            className={`mt-1 line-clamp-2 text-xs ${
              item.status === 'skipped' ? 'text-muted-foreground' : 'text-destructive'
            }`}
          >
            {item.errorMessage === 'template_inactive'
              ? t('historySkipTemplateInactive')
              : item.errorMessage}
          </p>
        ) : null}
      </>
    )
  }

  return (
    <CollectionListView
      cardLayout={false}
      items={rows}
      getRowKey={(item) => item.id}
      columns={columns}
      empty={<ItemListEmpty>{t('historyEmpty')}</ItemListEmpty>}
      renderGridActions={renderRowMenu}
      renderListItem={(item) => (
        <ItemListItem>
          <ItemListContent>{rowBody(item)}</ItemListContent>
          {renderRowMenu(item)}
        </ItemListItem>
      )}
    />
  )
}
