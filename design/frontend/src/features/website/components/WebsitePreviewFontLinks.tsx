type WebsitePreviewFontLinksProps = {
  urls: Array<string | null | undefined>
}

export function WebsitePreviewFontLinks({ urls }: WebsitePreviewFontLinksProps) {
  const unique = [...new Set(urls.map((url) => url?.trim()).filter((url): url is string => Boolean(url)))]
  if (unique.length === 0) return null
  return (
    <>
      {unique.map((url) => (
        <link key={url} rel="stylesheet" href={url} />
      ))}
    </>
  )
}