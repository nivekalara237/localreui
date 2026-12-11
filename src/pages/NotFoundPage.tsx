import { NotFoundState } from '@/components/organisms/ErrorState'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { useI18n } from '@/i18n'

export function NotFoundPage() {
  const { t } = useI18n()
  useDocumentTitle(t('error.notFound.title'))
  return <NotFoundState />
}
