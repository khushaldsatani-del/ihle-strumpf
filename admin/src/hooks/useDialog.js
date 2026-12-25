import { useEffect, useRef, useState } from 'react'

const FOCUSABLE = 'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), summary'

// Keyboard and focus of an open dialog: Escape closes it, Tab stays inside, the page behind doesn't scroll, and the
// focus goes back to the button that opened it. Returns the ref for the dialog element (it needs tabIndex={-1}).
export default function useDialog(onClose) {
  const dialog = useRef(null)
  const [opener] = useState(() => document.activeElement)

  useEffect(() => {
    const onKey = (event) => {
      if (event.key === 'Escape') return onClose()
      if (event.key !== 'Tab') return
      const items = [...dialog.current.querySelectorAll(FOCUSABLE)].filter((item) => item.tabIndex >= 0 && item.offsetParent !== null)
      const index = items.indexOf(document.activeElement)
      const leaving = event.shiftKey ? index <= 0 : index === -1 || index === items.length - 1
      if (!leaving) return
      event.preventDefault()
      items.at(event.shiftKey ? -1 : 0)?.focus()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  // After every render: when it opens, and when the focused field has just disappeared
  useEffect(() => {
    if (!dialog.current.contains(document.activeElement)) dialog.current.focus()
  })

  useEffect(() => {
    const { overflow } = document.body.style
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = overflow
      // the opener can be gone, e.g. the button of a deleted entry
      const target = opener?.isConnected && opener !== document.body ? opener : document.getElementById('content')
      target?.focus({ preventScroll: true })
    }
  }, [opener])

  return dialog
}
