import { lazy, Suspense, type ReactNode } from 'react'
import { createBrowserRouter } from 'react-router-dom'
import { basePath, publishEnabled } from '@/config'
import { ProductLayout } from '@/layouts/ProductLayout'
import { RootLayout } from '@/layouts/RootLayout'
import { CatalogPage } from '@/pages/CatalogPage'
import { NotFoundPage } from '@/pages/NotFoundPage'
import { OverviewPage } from '@/pages/OverviewPage'
import { ArtifactsPage, NotesPage } from '@/pages/ReleasePage'
import { UnavailablePage } from '@/pages/UnavailablePage'
import { VersionPage } from '@/pages/VersionPage'
import { ListSkeleton } from '@/components/organisms/Loading'

// Markdown, highlighting and the publish wizard load with their page only.
const InstallPage = lazy(() => import('@/pages/InstallPage').then((m) => ({ default: m.InstallPage })))
const PublishPage = lazy(() => import('@/pages/PublishPage').then((m) => ({ default: m.PublishPage })))

const page = (node: ReactNode) => (
  <Suspense
    fallback={
      <div className="mx-auto max-w-6xl px-4 py-6">
        <ListSkeleton rows={3} />
      </div>
    }
  >
    {node}
  </Suspense>
)

export const router = createBrowserRouter(
  [
    {
      element: <RootLayout />,
      children: [
        { path: '/', element: <CatalogPage /> },
        {
          path: 'products/:slug',
          element: <ProductLayout />,
          children: [
            { index: true, element: <OverviewPage /> },
            { path: 'notes', element: <NotesPage /> },
            { path: 'artifacts', element: <ArtifactsPage /> },
            { path: 'install', element: page(<InstallPage />) },
            { path: 'versions/:version', element: <VersionPage /> },
          ],
        },
        ...(publishEnabled ? [{ path: 'publish', element: page(<PublishPage />) }] : []),
        { path: 'unavailable', element: <UnavailablePage /> },
        { path: '*', element: <NotFoundPage /> },
      ],
    },
  ],
  { basename: basePath || undefined },
)
