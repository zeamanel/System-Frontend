import { Link, useLocation } from 'react-router-dom'
import { AlertIcon } from '../../components/icons'
import { EmptyState } from '../../components/ui'
import { TEMPLATE_PAGES_PATH } from '../../content/templates/catalog'
import { useI18n } from '../../i18n'
import { localizedPath } from '../../seo/site'
import { InfoLayout } from './InfoLayout'

/** A mistyped or old address, for visitors who are not signed in. */
export default function PublicNotFoundPage() {
  const { t, locale } = useI18n()
  const { pathname } = useLocation()
  return (
    <InfoLayout title={t('notFound.title')} description={t('notFound.body')} path={pathname} noindex>
      <EmptyState
        icon={<AlertIcon size={22} />}
        title={t('notFound.title')}
        description={t('notFound.body')}
        action={
          <div className="info__not-found-links">
            <Link className="btn btn--primary btn--md" to={localizedPath('/', locale)}>
              {t('notFound.action')}
            </Link>
            <Link className="btn btn--secondary btn--md" to={localizedPath(TEMPLATE_PAGES_PATH, locale)}>
              {t('publicTemplates.title')}
            </Link>
          </div>
        }
      />
    </InfoLayout>
  )
}
