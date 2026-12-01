import { useEffect, useState } from 'react'

// Size unit of the product list (px). Like 1rem it grows with the window, but it also follows the window's height, so
// two rows of cards fit on the screen; never below 14px, so text stays readable.
const read = () => {
  const rem = Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || 16
  return Math.max(14, Math.min(rem, window.innerHeight * 0.017))
}

export default function useListUnit() {
  const [unit, setUnit] = useState(read)

  useEffect(() => {
    let frame = 0
    const update = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => setUnit(read()))
    }
    window.addEventListener('resize', update)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('resize', update)
    }
  }, [])

  return unit
}
