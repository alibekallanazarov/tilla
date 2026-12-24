import { useTranslation } from 'react-i18next'

import { NotFoundState } from '~/shared/ui/empty-state'

export function NotFoundPage() {
  const { t } = useTranslation()

  return <NotFoundState title={t('errors.notFound')} />
}
