import { lazy } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useSearchParams } from 'react-router-dom'
import { useRedirectThemeBootstrap } from '@webonone/theme'
import { ToastProvider } from '@webonone/ui-kit'
import { AppLayout } from '@/app/AppLayout'
import { LazyRoute } from '@/app/LazyRoute'
import { RoleRoute } from '@/app/RoleRoute'
import { AuthCallbackPage } from '@/features/auth/pages/AuthCallbackPage'
import { LoginPage } from '@/features/auth/pages/LoginPage'
import { useAppSelector } from '@/app/store/hooks'
import { hasAnyPlatformHandoff } from '@/features/auth/utils/platformReturn'
import { getCompanyPublicHostSlug } from '@/features/website/utils/companyPublicHost'

const FormsPage = lazy(() =>
  import('@/features/forms/pages/FormsPage').then((m) => ({ default: m.FormsPage })),
)
const FormDesignerPage = lazy(() =>
  import('@/features/forms/pages/FormDesignerPage').then((m) => ({ default: m.FormDesignerPage })),
)
const FormFillPage = lazy(() =>
  import('@/features/forms/pages/FormFillPage').then((m) => ({ default: m.FormFillPage })),
)
const FormCreateEmbedPage = lazy(() =>
  import('@/features/forms/pages/FormCreateEmbedPage').then((m) => ({
    default: m.FormCreateEmbedPage,
  })),
)
const FormFillEmbedPage = lazy(() =>
  import('@/features/forms/pages/FormFillEmbedPage').then((m) => ({
    default: m.FormFillEmbedPage,
  })),
)
const FormFieldPropertiesPanelEmbedPage = lazy(() =>
  import('@/features/forms/pages/FormFieldPropertiesPanelEmbedPage').then((m) => ({
    default: m.FormFieldPropertiesPanelEmbedPage,
  })),
)
const WebsitePagesPage = lazy(() =>
  import('@/features/website/pages/WebsitePagesPage').then((m) => ({ default: m.WebsitePagesPage })),
)
const WebsiteLibraryPickerEmbedPage = lazy(() =>
  import('@/features/website/pages/WebsiteLibraryPickerEmbedPage').then((m) => ({
    default: m.WebsiteLibraryPickerEmbedPage,
  })),
)
const WebsiteAddSourceEmbedPage = lazy(() =>
  import('@/features/website/pages/WebsiteAddSourceEmbedPage').then((m) => ({
    default: m.WebsiteAddSourceEmbedPage,
  })),
)
const WebsitePagesFilterEmbedPage = lazy(() =>
  import('@/features/website/pages/WebsitePagesFilterEmbedPage').then((m) => ({
    default: m.WebsitePagesFilterEmbedPage,
  })),
)
const WebsiteHeadersPage = lazy(() =>
  import('@/features/website/pages/WebsiteChromePage').then((m) => ({ default: m.WebsiteHeadersPage })),
)
const WebsiteLayoutsPage = lazy(() =>
  import('@/features/website/pages/WebsiteLayoutsPage').then((m) => ({ default: m.WebsiteLayoutsPage })),
)
const WebsiteFootersPage = lazy(() =>
  import('@/features/website/pages/WebsiteChromePage').then((m) => ({ default: m.WebsiteFootersPage })),
)
const WebsiteThemesPage = lazy(() =>
  import('@/features/website/pages/WebsiteThemesPage').then((m) => ({ default: m.WebsiteThemesPage })),
)
const WebsiteFontLibraryPage = lazy(() =>
  import('@/features/website/pages/WebsiteFontLibraryPage').then((m) => ({
    default: m.WebsiteFontLibraryPage,
  })),
)
const WebsiteColorLibraryPage = lazy(() =>
  import('@/features/website/pages/WebsiteColorLibraryPage').then((m) => ({
    default: m.WebsiteColorLibraryPage,
  })),
)
const WebsiteColorLibraryDetailPage = lazy(() =>
  import('@/features/website/pages/WebsiteColorLibraryDetailPage').then((m) => ({
    default: m.WebsiteColorLibraryDetailPage,
  })),
)
const WebsiteTextLibraryPage = lazy(() =>
  import('@/features/website/pages/WebsiteTextLibraryPage').then((m) => ({
    default: m.WebsiteTextLibraryPage,
  })),
)
const WebsiteButtonLibraryPage = lazy(() =>
  import('@/features/website/pages/WebsiteButtonLibraryPage').then((m) => ({
    default: m.WebsiteButtonLibraryPage,
  })),
)
const WebsiteTextLibraryDetailPage = lazy(() =>
  import('@/features/website/pages/WebsiteTextLibraryDetailPage').then((m) => ({
    default: m.WebsiteTextLibraryDetailPage,
  })),
)
const WebsiteButtonLibraryDetailPage = lazy(() =>
  import('@/features/website/pages/WebsiteButtonLibraryDetailPage').then((m) => ({
    default: m.WebsiteButtonLibraryDetailPage,
  })),
)
const WebsiteButtonLibraryDialogEmbedPage = lazy(() =>
  import('@/features/website/pages/WebsiteLibraryElementDialogEmbedPage').then((m) => ({
    default: m.WebsiteButtonLibraryDialogEmbedPage,
  })),
)
const WebsiteTextLibraryDialogEmbedPage = lazy(() =>
  import('@/features/website/pages/WebsiteLibraryElementDialogEmbedPage').then((m) => ({
    default: m.WebsiteTextLibraryDialogEmbedPage,
  })),
)
const WebsiteFontTypePickerEmbedPage = lazy(() =>
  import('@/features/website/pages/WebsiteFontTypePickerEmbedPage').then((m) => ({
    default: m.WebsiteFontTypePickerEmbedPage,
  })),
)
const WebsiteColorLibraryDialogEmbedPage = lazy(() =>
  import('@/features/website/pages/WebsiteColorPaletteDialogEmbedPage').then((m) => ({
    default: m.WebsiteColorLibraryDialogEmbedPage,
  })),
)
const WebsiteThemeColorPaletteAddEmbedPage = lazy(() =>
  import('@/features/website/pages/WebsiteColorPaletteDialogEmbedPage').then((m) => ({
    default: m.WebsiteThemeColorPaletteAddEmbedPage,
  })),
)
const WebsiteThemeColorPaletteEditEmbedPage = lazy(() =>
  import('@/features/website/pages/WebsiteColorPaletteDialogEmbedPage').then((m) => ({
    default: m.WebsiteThemeColorPaletteEditEmbedPage,
  })),
)
const WebsiteThemeTextStyleDetailPage = lazy(() =>
  import('@/features/website/pages/WebsiteThemeTextStyleDetailPage').then((m) => ({
    default: m.WebsiteThemeTextStyleDetailPage,
  })),
)
const WebsiteThemeButtonStyleDetailPage = lazy(() =>
  import('@/features/website/pages/WebsiteThemeButtonStyleDetailPage').then((m) => ({
    default: m.WebsiteThemeButtonStyleDetailPage,
  })),
)
const WebsiteThemeColorPaletteDetailPage = lazy(() =>
  import('@/features/website/pages/WebsiteThemeColorPaletteDetailPage').then((m) => ({
    default: m.WebsiteThemeColorPaletteDetailPage,
  })),
)
const WebsiteThemeEditorPage = lazy(() =>
  import('@/features/website/pages/WebsiteThemeEditorPage').then((m) => ({
    default: m.WebsiteThemeEditorPage,
  })),
)
const WebsiteMediaPage = lazy(() =>
  import('@/features/website/pages/WebsiteMediaPage').then((m) => ({ default: m.WebsiteMediaPage })),
)
const WebsiteSettingsPage = lazy(() =>
  import('@/features/website/pages/WebsiteSettingsPage').then((m) => ({
    default: m.WebsiteSettingsPage,
  })),
)
const WebsiteDesignerPage = lazy(() =>
  import('@/features/website/pages/WebsiteDesignerPage').then((m) => ({ default: m.WebsiteDesignerPage })),
)
const WebsitePresetsPage = lazy(() =>
  import('@/features/website/pages/WebsitePresetsPage').then((m) => ({ default: m.WebsitePresetsPage })),
)
const WebsiteDatasetsPage = lazy(() =>
  import('@/features/website/pages/WebsiteDatasetsPage').then((m) => ({
    default: m.WebsiteDatasetsPage,
  })),
)
const WebsitePresetCreateEmbedPage = lazy(() =>
  import('@/features/website/pages/WebsitePresetCreateEmbedPage').then((m) => ({
    default: m.WebsitePresetCreateEmbedPage,
  })),
)
const WebsiteDatasetCreateEmbedPage = lazy(() =>
  import('@/features/website/pages/WebsiteDatasetCreateEmbedPage').then((m) => ({
    default: m.WebsiteDatasetCreateEmbedPage,
  })),
)
const WebsitePublicPage = lazy(() =>
  import('@/features/website/pages/WebsitePublicPage').then((m) => ({ default: m.WebsitePublicPage })),
)
const WebsitePageCreateEmbedPage = lazy(() =>
  import('@/features/website/pages/WebsitePageCreateEmbedPage').then((m) => ({
    default: m.WebsitePageCreateEmbedPage,
  })),
)
const WebsiteChromeCreateEmbedPage = lazy(() =>
  import('@/features/website/pages/WebsiteChromeCreateEmbedPage').then((m) => ({
    default: m.WebsiteChromeCreateEmbedPage,
  })),
)
const WebsiteLayoutCreateEmbedPage = lazy(() =>
  import('@/features/website/pages/WebsiteLayoutCreateEmbedPage').then((m) => ({
    default: m.WebsiteLayoutCreateEmbedPage,
  })),
)
const WebsiteThemeCreateEmbedPage = lazy(() =>
  import('@/features/website/pages/WebsiteChromeCreateEmbedPage').then((m) => ({
    default: m.WebsiteThemeCreateEmbedPage,
  })),
)
const WebsiteThemePaletteImportEmbedPage = lazy(() =>
  import('@/features/website/pages/WebsiteThemePaletteImportEmbedPage').then((m) => ({
    default: m.WebsiteThemePaletteImportEmbedPage,
  })),
)
const WebsiteThemeTokenEmbedPage = lazy(() =>
  import('@/features/website/pages/WebsiteThemeTokenEmbedPage').then((m) => ({
    default: m.WebsiteThemeTokenEmbedPage,
  })),
)

function PrivateRoute({ children }: { children: React.ReactNode }) {
  const accessToken = useAppSelector((s) => s.auth.accessToken)
  const [searchParams] = useSearchParams()

  if (!accessToken && !hasAnyPlatformHandoff(searchParams)) {
    return <Navigate to="/login" replace />
  }

  return children
}

const companyRoles = ['super_admin', 'company_admin', 'member'] as const
const manageRoles = ['super_admin', 'company_admin'] as const

export function App() {
  useRedirectThemeBootstrap()
  const tenantSlug = getCompanyPublicHostSlug()

  if (tenantSlug) {
    return (
      <ToastProvider>
        <BrowserRouter>
          <Routes>
            <Route
              path="*"
              element={
                <LazyRoute>
                  <WebsitePublicPage />
                </LazyRoute>
              }
            />
          </Routes>
        </BrowserRouter>
      </ToastProvider>
    )
  }

  return (
    <ToastProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/callback" element={<AuthCallbackPage />} />
          <Route
            path="/s/:companyId"
            element={
              <LazyRoute>
                <WebsitePublicPage />
              </LazyRoute>
            }
          />
          <Route
            path="/s/:companyId/*"
            element={
              <LazyRoute>
                <WebsitePublicPage />
              </LazyRoute>
            }
          />
          <Route
            element={
              <PrivateRoute>
                <AppLayout />
              </PrivateRoute>
            }
          >
            <Route path="/" element={<Navigate to="/forms" replace />} />
            <Route
              path="/forms"
              element={
                <RoleRoute roles={[...companyRoles]}>
                  <LazyRoute>
                    <FormsPage />
                  </LazyRoute>
                </RoleRoute>
              }
            />
            <Route
              path="/forms/:id/edit"
              element={
                <RoleRoute roles={[...companyRoles]}>
                  <LazyRoute>
                    <FormDesignerPage />
                  </LazyRoute>
                </RoleRoute>
              }
            />
            <Route
              path="/forms/:id/fill"
              element={
                <RoleRoute roles={[...companyRoles]}>
                  <LazyRoute>
                    <FormFillPage />
                  </LazyRoute>
                </RoleRoute>
              }
            />
            <Route
              path="/embed/dialogs/forms/create"
              element={
                <RoleRoute roles={[...manageRoles]}>
                  <LazyRoute>
                    <FormCreateEmbedPage />
                  </LazyRoute>
                </RoleRoute>
              }
            />
            <Route
              path="/embed/dialogs/forms/:id/fill"
              element={
                <RoleRoute roles={[...companyRoles]}>
                  <LazyRoute>
                    <FormFillEmbedPage />
                  </LazyRoute>
                </RoleRoute>
              }
            />
            <Route
              path="/embed/panels/forms/field-properties"
              element={
                <RoleRoute roles={[...manageRoles]}>
                  <LazyRoute>
                    <FormFieldPropertiesPanelEmbedPage />
                  </LazyRoute>
                </RoleRoute>
              }
            />
            <Route path="/website" element={<Navigate to="/website/pages" replace />} />
            <Route
              path="/website/pages"
              element={
                <RoleRoute roles={[...companyRoles]}>
                  <LazyRoute>
                    <WebsitePagesPage />
                  </LazyRoute>
                </RoleRoute>
              }
            />
            <Route
              path="/website/pages/:id/edit"
              element={
                <RoleRoute roles={[...companyRoles]}>
                  <LazyRoute>
                    <WebsiteDesignerPage kind="pages" />
                  </LazyRoute>
                </RoleRoute>
              }
            />
            <Route
              path="/website/layouts"
              element={
                <RoleRoute roles={[...companyRoles]}>
                  <LazyRoute>
                    <WebsiteLayoutsPage />
                  </LazyRoute>
                </RoleRoute>
              }
            />
            <Route
              path="/website/headers"
              element={
                <RoleRoute roles={[...companyRoles]}>
                  <LazyRoute>
                    <WebsiteHeadersPage />
                  </LazyRoute>
                </RoleRoute>
              }
            />
            <Route
              path="/website/headers/:id/edit"
              element={
                <RoleRoute roles={[...companyRoles]}>
                  <LazyRoute>
                    <WebsiteDesignerPage kind="headers" />
                  </LazyRoute>
                </RoleRoute>
              }
            />
            <Route
              path="/website/footers"
              element={
                <RoleRoute roles={[...companyRoles]}>
                  <LazyRoute>
                    <WebsiteFootersPage />
                  </LazyRoute>
                </RoleRoute>
              }
            />
            <Route
              path="/website/footers/:id/edit"
              element={
                <RoleRoute roles={[...companyRoles]}>
                  <LazyRoute>
                    <WebsiteDesignerPage kind="footers" />
                  </LazyRoute>
                </RoleRoute>
              }
            />
            <Route
              path="/website/presets"
              element={
                <RoleRoute roles={[...companyRoles]}>
                  <LazyRoute>
                    <WebsitePresetsPage />
                  </LazyRoute>
                </RoleRoute>
              }
            />
            <Route
              path="/website/presets/:id/edit"
              element={
                <RoleRoute roles={[...companyRoles]}>
                  <LazyRoute>
                    <WebsiteDesignerPage kind="presets" />
                  </LazyRoute>
                </RoleRoute>
              }
            />
            <Route
              path="/website/datasets"
              element={
                <RoleRoute roles={[...companyRoles]}>
                  <LazyRoute>
                    <WebsiteDatasetsPage />
                  </LazyRoute>
                </RoleRoute>
              }
            />
            <Route
              path="/website/themes"
              element={
                <RoleRoute roles={[...companyRoles]}>
                  <LazyRoute>
                    <WebsiteThemesPage />
                  </LazyRoute>
                </RoleRoute>
              }
            />
            <Route
              path="/website/fonts"
              element={
                <RoleRoute roles={['super_admin']}>
                  <LazyRoute>
                    <WebsiteFontLibraryPage />
                  </LazyRoute>
                </RoleRoute>
              }
            />
            <Route
              path="/website/colors"
              element={
                <RoleRoute roles={['super_admin']}>
                  <LazyRoute>
                    <WebsiteColorLibraryPage />
                  </LazyRoute>
                </RoleRoute>
              }
            />
            <Route
              path="/website/colors/:itemId"
              element={
                <RoleRoute roles={['super_admin']}>
                  <LazyRoute>
                    <WebsiteColorLibraryDetailPage />
                  </LazyRoute>
                </RoleRoute>
              }
            />
            <Route
              path="/website/texts"
              element={
                <RoleRoute roles={['super_admin']}>
                  <LazyRoute>
                    <WebsiteTextLibraryPage />
                  </LazyRoute>
                </RoleRoute>
              }
            />
            <Route
              path="/website/texts/:itemId"
              element={
                <RoleRoute roles={['super_admin']}>
                  <LazyRoute>
                    <WebsiteTextLibraryDetailPage />
                  </LazyRoute>
                </RoleRoute>
              }
            />
            <Route
              path="/website/buttons"
              element={
                <RoleRoute roles={['super_admin']}>
                  <LazyRoute>
                    <WebsiteButtonLibraryPage />
                  </LazyRoute>
                </RoleRoute>
              }
            />
            <Route
              path="/website/buttons/:itemId"
              element={
                <RoleRoute roles={['super_admin']}>
                  <LazyRoute>
                    <WebsiteButtonLibraryDetailPage />
                  </LazyRoute>
                </RoleRoute>
              }
            />
            <Route
              path="/website/themes/:themeId/texts/:styleId"
              element={
                <RoleRoute roles={[...companyRoles]}>
                  <LazyRoute>
                    <WebsiteThemeTextStyleDetailPage />
                  </LazyRoute>
                </RoleRoute>
              }
            />
            <Route
              path="/website/themes/:themeId/buttons/:styleId"
              element={
                <RoleRoute roles={[...companyRoles]}>
                  <LazyRoute>
                    <WebsiteThemeButtonStyleDetailPage />
                  </LazyRoute>
                </RoleRoute>
              }
            />
            <Route
              path="/website/themes/:themeId/palettes/:paletteId"
              element={
                <RoleRoute roles={[...companyRoles]}>
                  <LazyRoute>
                    <WebsiteThemeColorPaletteDetailPage />
                  </LazyRoute>
                </RoleRoute>
              }
            />
            <Route
              path="/website/themes/:id"
              element={
                <RoleRoute roles={[...companyRoles]}>
                  <LazyRoute>
                    <WebsiteThemeEditorPage />
                  </LazyRoute>
                </RoleRoute>
              }
            />
            <Route
              path="/website/media"
              element={
                <RoleRoute roles={[...companyRoles]}>
                  <LazyRoute>
                    <WebsiteMediaPage />
                  </LazyRoute>
                </RoleRoute>
              }
            />
            <Route
              path="/website/settings"
              element={
                <RoleRoute roles={[...companyRoles]}>
                  <LazyRoute>
                    <WebsiteSettingsPage />
                  </LazyRoute>
                </RoleRoute>
              }
            />
            <Route
              path="/embed/dialogs/website/add-source/:kind"
              element={
                <RoleRoute roles={[...manageRoles]}>
                  <LazyRoute>
                    <WebsiteAddSourceEmbedPage />
                  </LazyRoute>
                </RoleRoute>
              }
            />
            <Route
              path="/embed/dialogs/website/library/:kind"
              element={
                <RoleRoute roles={[...manageRoles]}>
                  <LazyRoute>
                    <WebsiteLibraryPickerEmbedPage />
                  </LazyRoute>
                </RoleRoute>
              }
            />
            <Route
              path="/embed/dialogs/website/font-type-picker"
              element={
                <RoleRoute roles={['super_admin']}>
                  <LazyRoute>
                    <WebsiteFontTypePickerEmbedPage />
                  </LazyRoute>
                </RoleRoute>
              }
            />
            <Route
              path="/embed/dialogs/website/button-library/create"
              element={
                <RoleRoute roles={['super_admin']}>
                  <LazyRoute>
                    <WebsiteButtonLibraryDialogEmbedPage />
                  </LazyRoute>
                </RoleRoute>
              }
            />
            <Route
              path="/embed/dialogs/website/button-library/:itemId"
              element={
                <RoleRoute roles={['super_admin']}>
                  <LazyRoute>
                    <WebsiteButtonLibraryDialogEmbedPage />
                  </LazyRoute>
                </RoleRoute>
              }
            />
            <Route
              path="/embed/dialogs/website/text-library/create"
              element={
                <RoleRoute roles={['super_admin']}>
                  <LazyRoute>
                    <WebsiteTextLibraryDialogEmbedPage />
                  </LazyRoute>
                </RoleRoute>
              }
            />
            <Route
              path="/embed/dialogs/website/text-library/:itemId"
              element={
                <RoleRoute roles={['super_admin']}>
                  <LazyRoute>
                    <WebsiteTextLibraryDialogEmbedPage />
                  </LazyRoute>
                </RoleRoute>
              }
            />
            <Route
              path="/embed/dialogs/website/color-library/create"
              element={
                <RoleRoute roles={['super_admin']}>
                  <LazyRoute>
                    <WebsiteColorLibraryDialogEmbedPage />
                  </LazyRoute>
                </RoleRoute>
              }
            />
            <Route
              path="/embed/dialogs/website/color-library/:itemId"
              element={
                <RoleRoute roles={['super_admin']}>
                  <LazyRoute>
                    <WebsiteColorLibraryDialogEmbedPage />
                  </LazyRoute>
                </RoleRoute>
              }
            />
            <Route
              path="/embed/dialogs/website/themes/:themeId/palettes/add"
              element={
                <RoleRoute roles={[...manageRoles]}>
                  <LazyRoute>
                    <WebsiteThemeColorPaletteAddEmbedPage />
                  </LazyRoute>
                </RoleRoute>
              }
            />
            <Route
              path="/embed/dialogs/website/themes/:themeId/palettes/:paletteId/edit"
              element={
                <RoleRoute roles={[...manageRoles]}>
                  <LazyRoute>
                    <WebsiteThemeColorPaletteEditEmbedPage />
                  </LazyRoute>
                </RoleRoute>
              }
            />
            <Route
              path="/embed/panels/website/pages/filters"
              element={
                <RoleRoute roles={[...companyRoles]}>
                  <LazyRoute>
                    <WebsitePagesFilterEmbedPage />
                  </LazyRoute>
                </RoleRoute>
              }
            />
            <Route
              path="/embed/dialogs/website/pages/create"
              element={
                <RoleRoute roles={[...manageRoles]}>
                  <LazyRoute>
                    <WebsitePageCreateEmbedPage />
                  </LazyRoute>
                </RoleRoute>
              }
            />
            <Route
              path="/embed/dialogs/website/pages/:id"
              element={
                <RoleRoute roles={[...manageRoles]}>
                  <LazyRoute>
                    <WebsitePageCreateEmbedPage />
                  </LazyRoute>
                </RoleRoute>
              }
            />
            <Route
              path="/embed/dialogs/website/layouts/create"
              element={
                <RoleRoute roles={[...manageRoles]}>
                  <LazyRoute>
                    <WebsiteLayoutCreateEmbedPage />
                  </LazyRoute>
                </RoleRoute>
              }
            />
            <Route
              path="/embed/dialogs/website/layouts/:id"
              element={
                <RoleRoute roles={[...manageRoles]}>
                  <LazyRoute>
                    <WebsiteLayoutCreateEmbedPage />
                  </LazyRoute>
                </RoleRoute>
              }
            />
            <Route
              path="/embed/dialogs/website/headers/create"
              element={
                <RoleRoute roles={[...manageRoles]}>
                  <LazyRoute>
                    <WebsiteChromeCreateEmbedPage kind="headers" />
                  </LazyRoute>
                </RoleRoute>
              }
            />
            <Route
              path="/embed/dialogs/website/headers/:id"
              element={
                <RoleRoute roles={[...manageRoles]}>
                  <LazyRoute>
                    <WebsiteChromeCreateEmbedPage kind="headers" />
                  </LazyRoute>
                </RoleRoute>
              }
            />
            <Route
              path="/embed/dialogs/website/footers/create"
              element={
                <RoleRoute roles={[...manageRoles]}>
                  <LazyRoute>
                    <WebsiteChromeCreateEmbedPage kind="footers" />
                  </LazyRoute>
                </RoleRoute>
              }
            />
            <Route
              path="/embed/dialogs/website/footers/:id"
              element={
                <RoleRoute roles={[...manageRoles]}>
                  <LazyRoute>
                    <WebsiteChromeCreateEmbedPage kind="footers" />
                  </LazyRoute>
                </RoleRoute>
              }
            />
            <Route
              path="/embed/dialogs/website/presets/create"
              element={
                <RoleRoute roles={[...manageRoles]}>
                  <LazyRoute>
                    <WebsitePresetCreateEmbedPage />
                  </LazyRoute>
                </RoleRoute>
              }
            />
            <Route
              path="/embed/dialogs/website/presets/:id"
              element={
                <RoleRoute roles={[...manageRoles]}>
                  <LazyRoute>
                    <WebsitePresetCreateEmbedPage />
                  </LazyRoute>
                </RoleRoute>
              }
            />
            <Route
              path="/embed/dialogs/website/datasets/create"
              element={
                <RoleRoute roles={[...manageRoles]}>
                  <LazyRoute>
                    <WebsiteDatasetCreateEmbedPage />
                  </LazyRoute>
                </RoleRoute>
              }
            />
            <Route
              path="/embed/dialogs/website/datasets/:id"
              element={
                <RoleRoute roles={[...manageRoles]}>
                  <LazyRoute>
                    <WebsiteDatasetCreateEmbedPage />
                  </LazyRoute>
                </RoleRoute>
              }
            />
            <Route
              path="/embed/dialogs/website/themes/create"
              element={
                <RoleRoute roles={[...manageRoles]}>
                  <LazyRoute>
                    <WebsiteThemeCreateEmbedPage />
                  </LazyRoute>
                </RoleRoute>
              }
            />
            <Route
              path="/embed/dialogs/website/themes/import-palette"
              element={
                <RoleRoute roles={[...manageRoles]}>
                  <LazyRoute>
                    <WebsiteThemePaletteImportEmbedPage />
                  </LazyRoute>
                </RoleRoute>
              }
            />
            <Route
              path="/embed/dialogs/website/themes/:themeId/fonts/create"
              element={
                <RoleRoute roles={[...manageRoles]}>
                  <LazyRoute>
                    <WebsiteThemeTokenEmbedPage kind="fonts" />
                  </LazyRoute>
                </RoleRoute>
              }
            />
            <Route
              path="/embed/dialogs/website/themes/:themeId/fonts/:tokenId"
              element={
                <RoleRoute roles={[...manageRoles]}>
                  <LazyRoute>
                    <WebsiteThemeTokenEmbedPage kind="fonts" />
                  </LazyRoute>
                </RoleRoute>
              }
            />
            <Route
              path="/embed/dialogs/website/themes/:themeId/colors/create"
              element={
                <RoleRoute roles={[...manageRoles]}>
                  <LazyRoute>
                    <WebsiteThemeTokenEmbedPage kind="colors" />
                  </LazyRoute>
                </RoleRoute>
              }
            />
            <Route
              path="/embed/dialogs/website/themes/:themeId/colors/:tokenId"
              element={
                <RoleRoute roles={[...manageRoles]}>
                  <LazyRoute>
                    <WebsiteThemeTokenEmbedPage kind="colors" />
                  </LazyRoute>
                </RoleRoute>
              }
            />
            <Route
              path="/embed/dialogs/website/themes/:themeId/texts/create"
              element={
                <RoleRoute roles={[...manageRoles]}>
                  <LazyRoute>
                    <WebsiteThemeTokenEmbedPage kind="texts" />
                  </LazyRoute>
                </RoleRoute>
              }
            />
            <Route
              path="/embed/dialogs/website/themes/:themeId/texts/:tokenId"
              element={
                <RoleRoute roles={[...manageRoles]}>
                  <LazyRoute>
                    <WebsiteThemeTokenEmbedPage kind="texts" />
                  </LazyRoute>
                </RoleRoute>
              }
            />
            <Route
              path="/embed/dialogs/website/themes/:themeId/buttons/create"
              element={
                <RoleRoute roles={[...manageRoles]}>
                  <LazyRoute>
                    <WebsiteThemeTokenEmbedPage kind="buttons" />
                  </LazyRoute>
                </RoleRoute>
              }
            />
            <Route
              path="/embed/dialogs/website/themes/:themeId/buttons/:tokenId"
              element={
                <RoleRoute roles={[...manageRoles]}>
                  <LazyRoute>
                    <WebsiteThemeTokenEmbedPage kind="buttons" />
                  </LazyRoute>
                </RoleRoute>
              }
            />
          </Route>
        </Routes>
      </BrowserRouter>
    </ToastProvider>
  )
}
