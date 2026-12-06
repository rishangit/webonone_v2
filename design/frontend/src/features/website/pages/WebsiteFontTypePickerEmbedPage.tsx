import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  PLATFORM_EMBED_QUERY,
  getPlatformEmbedParentOrigin,
  sendPlatformPeerDialogComplete,
  sendPlatformPeerDialogDismiss,
} from '@webonone/platform-embed'
import { Alert, AlertDescription, LoadingState } from '@webonone/ui-kit'
import { isAllowedParentOrigin } from '@/features/auth/utils/identityConfig'
import { ThemeFontTypePickerDialog } from '../components/theme-editor/ThemeFontTypePickerDialog'
import {
  clearWebsiteFontTypePickerSession,
  readWebsiteFontTypePickerSession,
} from '../utils/websiteFontTypePickerSession'

export function WebsiteFontTypePickerEmbedPage() {
  const { t } = useTranslation('website')
  const [searchParams] = useSearchParams()
  const parentOrigin = getPlatformEmbedParentOrigin(searchParams, isAllowedParentOrigin)
  const requestId = searchParams.get(PLATFORM_EMBED_QUERY.DIALOG_REQUEST_ID)?.trim() ?? ''
  const session = readWebsiteFontTypePickerSession(requestId)
  const [value, setValue] = useState(session?.value ?? '')

  useEffect(() => {
    if (session) setValue(session.value)
    return () => {
      if (requestId) clearWebsiteFontTypePickerSession(requestId)
    }
  }, [requestId, session])

  if (!parentOrigin || !requestId) {
    return (
      <div className="flex min-h-[200px] items-center justify-center p-6">
        <Alert variant="destructive" className="max-w-sm">
          <AlertDescription>This page is available only for platform peer dialog embeds.</AlertDescription>
        </Alert>
      </div>
    )
  }

  if (!session) {
    return (
      <div className="flex min-h-[200px] items-center justify-center p-6">
        <LoadingState label={t('loading')} />
      </div>
    )
  }

  const origin = parentOrigin

  function complete(fontId: string) {
    sendPlatformPeerDialogComplete(origin, requestId, { fontId })
  }

  return (
    <ThemeFontTypePickerDialog
      chrome="embed-page"
      open
      onOpenChange={(next) => {
        if (!next) sendPlatformPeerDialogDismiss(origin, requestId)
      }}
      value={value}
      options={session.options}
      allowNone={session.allowNone}
      noneLabel={session.noneLabel}
      onChange={complete}
    />
  )
}