import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { photoUrl } from '../../utils/api.js'

/**
 * Phones: the product's photos side by side, swiped with the finger, with one small circle per photo below.
 * The browser's own scrolling does the sliding (scroll snap), so swiping stays smooth and needs no library.
 */
export default function PhotoSlider({ photos, shown, alt, onChange }) {
  const { t } = useTranslation()
  const track = useRef(null)
  const start = useRef(shown)

  // open on the photo that is already chosen (e.g. after turning a tablet)
  useEffect(() => {
    track.current.scrollLeft = start.current * track.current.clientWidth
  }, [])

  const onScroll = ({ currentTarget: { scrollLeft, clientWidth } }) => {
    if (!clientWidth) return // hidden on larger screens
    const index = Math.min(Math.max(Math.round(scrollLeft / clientWidth), 0), photos.length - 1)
    if (index !== shown) onChange(index)
  }

  const goTo = (index) => {
    const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    track.current.scrollTo({ left: index * track.current.clientWidth, behavior: smooth ? 'smooth' : 'auto' })
  }

  return (
    <div role="group" aria-label={t('product.images')} className="photo-slider">
      <div ref={track} className="photo-slider__track" tabIndex={0} onScroll={onScroll}>
        {photos.map((photo, index) => (
          <div key={photo.name} className="photo-slider__slide">
            <img
              src={photoUrl(photo, 'large')}
              alt={`${alt}, ${t('product.image', { number: index + 1 })}`}
              loading={index ? 'lazy' : 'eager'}
              draggable="false"
              className="size-full object-contain p-[10%]"
            />
          </div>
        ))}
      </div>

      <div className="photo-slider__dots">
        {photos.map((photo, index) => (
          <button
            key={photo.name}
            type="button"
            aria-label={t('product.image', { number: index + 1 })}
            aria-current={index === shown || undefined}
            onClick={() => goTo(index)}
          />
        ))}
      </div>
    </div>
  )
}
