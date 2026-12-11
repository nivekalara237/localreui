import { createBrowserRouter } from 'react-router-dom'
import { ProductLayout } from '@/layouts/ProductLayout'
import { RootLayout } from '@/layouts/RootLayout'
import { CatalogPage } from '@/pages/CatalogPage'
import { InstallPage } from '@/pages/InstallPage'
import { NotFoundPage } from '@/pages/NotFoundPage'
import { OverviewPage } from '@/pages/OverviewPage'
import { ArtifactsPage, NotesPage } from '@/pages/ReleasePage'
import { UnavailablePage } from '@/pages/UnavailablePage'
import { VersionPage } from '@/pages/VersionPage'

export const router = createBrowserRouter([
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
          { path: 'install', element: <InstallPage /> },
          { path: 'versions/:version', element: <VersionPage /> },
        ],
      },
      { path: 'unavailable', element: <UnavailablePage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
])
