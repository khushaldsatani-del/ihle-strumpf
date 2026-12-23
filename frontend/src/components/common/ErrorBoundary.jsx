import { CircleAlert } from 'lucide-react'
import { Component } from 'react'
import { useTranslation } from 'react-i18next'
import RollText from './RollText.jsx'

function ErrorScreen() {
  const { t } = useTranslation()
  return (
    <section className="flex min-h-[60vh] flex-col items-center justify-center gap-4 px-6 py-16 text-center" role="alert">
      <CircleAlert size={48} strokeWidth={1.25} aria-hidden="true" className="text-[#b64558]" />
      <h1 className="type-page-title">{t('common.loadErrorTitle')}</h1>
      <button type="button" className="auth-btn mt-2" onClick={() => window.location.reload()}>
        <RollText>{t('common.retry')}</RollText>
      </button>
    </section>
  )
}

// If a page fails while rendering, header and footer stay and the page shows a message with a reload button instead
// of a blank screen (the cart survives a reload). resetKey (the current path) clears the error on another page.
export default class ErrorBoundary extends Component {
  state = { error: null, key: this.props.resetKey }

  static getDerivedStateFromError(error) {
    return { error }
  }

  static getDerivedStateFromProps(props, state) {
    return props.resetKey !== state.key ? { error: null, key: props.resetKey } : null
  }

  componentDidCatch(error, info) {
    console.error('Shop page crashed:', error, info.componentStack)
  }

  render() {
    return this.state.error ? <ErrorScreen /> : this.props.children
  }
}
