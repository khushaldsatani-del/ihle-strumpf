import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { PageHeader } from '../components/ui.jsx'

export default function NotFound() {
  const { t } = useTranslation()
  return (
    <>
      <PageHeader title={t('notFound.title')} description={t('notFound.text')} />
      <Link to="/orders" className="btn btn-primary">
        {t('nav.orders')}
      </Link>
    </>
  )
}
