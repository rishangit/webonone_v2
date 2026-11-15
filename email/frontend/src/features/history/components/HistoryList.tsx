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
import type { HistoryItem } from '@/shared/types/email.types'
import { formatDisplayDateTime } from '@/shared/utils/formatDisplayDate'

interface HistoryListProps {
  items: HistoryItem[]
}

export function HistoryList({ items }: HistoryListProps) {
  const { t, i18n } = useTranslation('shell')
  const rows = Array.isArray(items) ? items : []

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
        id: 'recipient',
        header: 'Recipient',
        sortable: true,
        compare: (a: HistoryItem, b: HistoryItem) =>
          a.recipient.localeCompare(b.recipient, undefined, { sensitivity: 'base' }),
        cell: (item: HistoryItem) => item.recipient,
      },
      {
        id: 'template',
        header: t('historyColumnTemplate'),
        sortable: true,
        compare: (a: HistoryItem, b: HistoryItem) =>
          a.templateSlug.localeCompare(b.templateSlug, undefined, { sensitivity: 'base' }),
        cell: (item: HistoryItem) => (
          <span className="text-muted-foreground">{item.templateSlug}</span>
        ),
      },
      {
        id: 'status',
        header: 'Status',
        cell: (item: HistoryItem) => statusLabel(item.status),
      },
      dateSortColumn<HistoryItem>(
        'sent',
        'Sent',
        (item) => item.sentAt,
        (iso) => formatDisplayDateTime(iso, i18n.language),
      ),
    ],
    [i18n.language, statusLabel, t],
  )

  function renderRowMenu(item: HistoryItem) {
    return (
      <ItemListMenu ariaLabel={t('historyActionsFor', { name: item.recipient })}>
        <DropdownMenuItem disabled>{statusLabel(item.status)}</DropdownMenuItem>
      </ItemListMenu>
    )
  }

  function rowBody(item: HistoryItem) {
    return (
      <>
        <p className="font-medium">{item.recipient}</p>
        <p className="text-xs text-muted-foreground">
          {item.templateSlug} · {statusLabel(item.status)} ·{' '}
          {item.sentAt ? formatDisplayDateTime(item.sentAt, i18n.language) : '—'}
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
