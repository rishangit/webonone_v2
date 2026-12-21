import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { PlatformAlertConfirmDialog } from '@webonone/platform-embed'
import {
  DropdownMenuItem,
  DropdownMenuSeparator,
  ItemListMenu,
  itemListMenuClassName,
  useToast,
} from '@webonone/ui-kit'
import { isAllowedParentOrigin } from '@/features/auth/utils/identityConfig'
import { sessionTokensApi } from '@/features/calendar/services/sessionTokensApi'
import type { CompanyEventOccurrence, SessionRunStatus } from '@/features/calendar/types/event.types'

type EventSessionRowMenuProps = {
  eventId: string
  session: CompanyEventOccurrence
  canConfirm: boolean
  canOperate: boolean
  canManage: boolean
  canChangeSchedule: boolean
  canCheckIn?: boolean
  onOpen: () => void
  onChanged: () => void
  onChangeSchedule: () => void
}

export function EventSessionRowMenu({
  eventId,
  session,
  canConfirm,
  canOperate,
  canManage,
  canChangeSchedule,
  onOpen,
  onChanged,
  onChangeSchedule,
}: EventSessionRowMenuProps) {
  const { t, i18n } = useTranslation('calendar')
  const { toast } = useToast()
  const [busy, setBusy] = useState(false)
  const [cancelConfirmOpen, setCancelConfirmOpen] = useState(false)
  const runStatus: SessionRunStatus = session.runStatus ?? 'scheduled'
  const hasIssue = Boolean(session.sessionIssue)

  async function runAction(
    labelSuccess: string,
    labelFail: string,
    action: () => Promise<unknown>,
  ) {
    setBusy(true)
    try {
      await action()
      toast({ title: labelSuccess })
      onChanged()
    } catch (err) {
      const description = err instanceof Error ? err.message : undefined
      toast({ title: labelFail, description, variant: 'destructive' })
    } finally {
      setBusy(false)
    }
  }

  const showConfirm = canConfirm && runStatus === 'pending' && !hasIssue
  const showStart = canOperate && runStatus === 'scheduled' && !hasIssue
  const showEnd = canOperate && runStatus === 'started' && !hasIssue
  const showChange = canChangeSchedule && runStatus === 'scheduled' && !hasIssue
  const showCancel = canManage && session.sessionIssue !== 'cancelled' && runStatus !== 'ended'

  const dateLabel = new Date(`${session.occurrenceDate}T12:00:00`).toLocaleDateString(i18n.language, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })

  return (
    <>
    <ItemListMenu
      ariaLabel={t('sessionsList.menuAria', { date: dateLabel })}
      className={itemListMenuClassName}
    >
      <DropdownMenuItem disabled={busy} onSelect={onOpen}>
        {t('events.viewSession')}
      </DropdownMenuItem>
      {showConfirm || showStart || showEnd || showChange || showCancel ? (
        <DropdownMenuSeparator />
      ) : null}
      {showConfirm ? (
        <DropdownMenuItem
          disabled={busy}
          onSelect={() =>
            void runAction(
              t('eventDetail.approvePendingSuccess'),
              t('eventDetail.approvePendingFailed'),
              () => sessionTokensApi.confirmSchedule(eventId, session.occurrenceDate),
            )
          }
        >
          {t('sessionDetail.controls.confirmSession')}
        </DropdownMenuItem>
      ) : null}
      {showStart ? (
        <DropdownMenuItem
          disabled={busy}
          onSelect={() =>
            void runAction(
              t('sessionsList.toastStartSuccess'),
              t('sessionsList.toastStartFailed'),
              () => sessionTokensApi.start(eventId, session.occurrenceDate),
            )
          }
        >
          {t('sessionDetail.controls.startSession')}
        </DropdownMenuItem>
      ) : null}
      {showEnd ? (
        <DropdownMenuItem
          disabled={busy}
          onSelect={() =>
            void runAction(
              t('sessionsList.toastEndSuccess'),
              t('sessionsList.toastEndFailed'),
              () => sessionTokensApi.end(eventId, session.occurrenceDate),
            )
          }
        >
          {t('session.controls.end')}
        </DropdownMenuItem>
      ) : null}
      {showChange ? (
        <DropdownMenuItem disabled={busy} onSelect={onChangeSchedule}>
          {t('session.changeSession.button')}
        </DropdownMenuItem>
      ) : null}
      {showCancel ? (
        <>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            disabled={busy}
            className="text-destructive focus:text-destructive"
            onSelect={() => setCancelConfirmOpen(true)}
          >
            {t('sessionsList.cancelSession')}
          </DropdownMenuItem>
        </>
      ) : null}
    </ItemListMenu>
    <PlatformAlertConfirmDialog
      open={cancelConfirmOpen}
      title={t('sessionsList.cancelTitle')}
      description={t('sessionsList.cancelDescription')}
      isAllowedParentOrigin={isAllowedParentOrigin}
      submitLabel={t('sessionsList.cancelSession')}
      onOpenChange={setCancelConfirmOpen}
      onConfirm={() => {
        void runAction(
          t('sessionsList.toastCancelSuccess'),
          t('sessionsList.toastCancelFailed'),
          () => sessionTokensApi.cancel(eventId, session.occurrenceDate),
        )
      }}
    />
    </>
  )
}