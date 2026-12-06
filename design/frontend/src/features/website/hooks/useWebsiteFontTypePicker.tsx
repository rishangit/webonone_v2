import { useEffect, useRef, type ReactNode } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  PLATFORM_EMBED_QUERY,
  isPlatformPeerDialogNestedCancelMessage,
  isPlatformPeerDialogNestedResultMessage,
  resolvePlatformEmbedParentOrigin,
  sendPlatformPeerDialogNestedRequest,
} from '@webonone/platform-embed'
import { isAllowedParentOrigin } from '@/features/auth/utils/identityConfig'
import { ThemeFontTypePickerDialog } from '../components/theme-editor/ThemeFontTypePickerDialog'
import type { ThemeTokenOption } from '../components/theme-editor/ThemeTokenSelect'
import {
  WEBSITE_FONT_TYPE_PICKER_DIALOG_SIZE,
  WEBSITE_FONT_TYPE_PICKER_EMBED_PATH,
  createFontTypePickerNestedRequestId,
  writeWebsiteFontTypePickerSession,
} from '../utils/websiteFontTypePickerSession'

type UseWebsiteFontTypePickerArgs = {
  chrome: 'dialog' | 'embed-page'
  open: boolean
  onOpenChange: (open: boolean) => void
  value: string
  options: ThemeTokenOption[]
  onChange: (fontId: string) => void
  allowNone?: boolean
  noneLabel?: string
  /** When chrome is embed-page, defaults to DIALOG_REQUEST_ID from the URL. */
  peerDialogRequestId?: string | null
}

export function useWebsiteFontTypePicker({
  chrome,
  open,
  onOpenChange,
  value,
  options,
  onChange,
  allowNone = true,
  noneLabel,
  peerDialogRequestId: peerDialogRequestIdProp,
}: UseWebsiteFontTypePickerArgs): { fontPickerDialog: ReactNode } {
  const { t } = useTranslation('website')
  const { t: tc } = useTranslation('common')
  const [searchParams] = useSearchParams()
  const parentOrigin = resolvePlatformEmbedParentOrigin(searchParams, isAllowedParentOrigin)
  const peerDialogRequestId =
    peerDialogRequestIdProp ??
    (chrome === 'embed-page'
      ? (searchParams.get(PLATFORM_EMBED_QUERY.DIALOG_REQUEST_ID)?.trim() ?? null)
      : null)
  const inPeerDialogBody = chrome === 'embed-page' && Boolean(parentOrigin && peerDialogRequestId)
  const nestedRequestIdRef = useRef<string | null>(null)
  const nestedOpenRef = useRef(false)

  useEffect(() => {
    if (!open || !inPeerDialogBody || !parentOrigin || !peerDialogRequestId) {
      nestedOpenRef.current = false
      return
    }
    if (nestedOpenRef.current) return
    nestedOpenRef.current = true

    const nestedRequestId = createFontTypePickerNestedRequestId()
    nestedRequestIdRef.current = nestedRequestId
    writeWebsiteFontTypePickerSession(nestedRequestId, {
      value,
      options,
      allowNone,
      noneLabel,
    })
    sendPlatformPeerDialogNestedRequest(parentOrigin, {
      parentRequestId: peerDialogRequestId,
      requestId: nestedRequestId,
      path: WEBSITE_FONT_TYPE_PICKER_EMBED_PATH,
      title: t('selectFontTypeTitle'),
      description: t('selectFontTypeDescription'),
      cancelLabel: tc('cancel'),
      submitLabel: null,
      ...WEBSITE_FONT_TYPE_PICKER_DIALOG_SIZE,
    })
  }, [
    allowNone,
    inPeerDialogBody,
    noneLabel,
    open,
    options,
    parentOrigin,
    peerDialogRequestId,
    t,
    tc,
    value,
  ])

  useEffect(() => {
    if (!inPeerDialogBody || !parentOrigin || !peerDialogRequestId) return

    function handleMessage(event: MessageEvent) {
      if (event.origin !== parentOrigin || event.source !== window.parent) return
      const nestedId = nestedRequestIdRef.current
      if (!nestedId) return

      if (
        isPlatformPeerDialogNestedResultMessage(event.data) &&
        event.data.parentRequestId === peerDialogRequestId &&
        event.data.requestId === nestedId
      ) {
        const payload = event.data.payload as { fontId?: string } | undefined
        if (typeof payload?.fontId === 'string') {
          onChange(payload.fontId)
        }
        nestedRequestIdRef.current = null
        nestedOpenRef.current = false
        onOpenChange(false)
        return
      }

      if (
        isPlatformPeerDialogNestedCancelMessage(event.data) &&
        event.data.parentRequestId === peerDialogRequestId &&
        event.data.requestId === nestedId
      ) {
        nestedRequestIdRef.current = null
        nestedOpenRef.current = false
        onOpenChange(false)
      }
    }

    window.addEventListener('message', handleMessage)
    return () => window.removeEventListener('message', handleMessage)
  }, [inPeerDialogBody, onChange, onOpenChange, parentOrigin, peerDialogRequestId])

  const fontPickerDialog = inPeerDialogBody ? null : (
    <ThemeFontTypePickerDialog
      open={open}
      onOpenChange={onOpenChange}
      value={value}
      options={options}
      allowNone={allowNone}
      noneLabel={noneLabel}
      onChange={onChange}
      stackLevel={1}
    />
  )

  return { fontPickerDialog }
}