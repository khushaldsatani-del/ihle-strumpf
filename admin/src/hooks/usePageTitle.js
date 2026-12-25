import { useEffect } from 'react'

// Browser tab and history: "Orders – Ihle Admin"
export default function usePageTitle(title) {
  useEffect(() => {
    document.title = `${title} – Ihle Admin`
  }, [title])
}
