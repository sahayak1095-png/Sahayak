import { useEffect, useState } from 'react'
import VisualIcon from './VisualIcon'
import './homepage-promotions.css'

interface HomepagePromoCarouselProps {
  lang: string
  onNavigate: (page: string) => void
  onOpenRequirement: () => void
}

interface PromoSlide {
  eyebrow: string
  title: string
  description: string
  action: string
  icon: 'tools' | 'home' | 'spark'
  actionType: 'services' | 'requirement' | 'property'
  tone: 'service' | 'property' | 'community'
  knEyebrow: string
  knTitle: string
  knDescription: string
  knAction: string
}

const slides: PromoSlide[] = [
  {
    eyebrow: 'EVERYDAY HELP, MADE SIMPLE',
    title: 'A little help can make your day easier.',
    description: 'Find support for repairs, cleaning, maintenance and everyday tasks.',
    action: 'Explore services',
    icon: 'tools',
    actionType: 'services',
    tone: 'service',
    knEyebrow: 'ದೈನಂದಿನ ಕೆಲಸಗಳಿಗೆ ಸರಳ ಸಹಾಯ',
    knTitle: 'ಸಣ್ಣ ಸಹಾಯವೂ ನಿಮ್ಮ ದಿನವನ್ನು ಸುಲಭಗೊಳಿಸಬಹುದು.',
    knDescription: 'ರಿಪೇರಿ, ಸ್ವಚ್ಛತೆ, ನಿರ್ವಹಣೆ ಮತ್ತು ದೈನಂದಿನ ಕೆಲಸಗಳಿಗೆ ಸಹಾಯ ಹುಡುಕಿ.',
    knAction: 'ಸೇವೆಗಳನ್ನು ನೋಡಿ'
  },
  {
    eyebrow: 'FIND A PLACE THAT FEELS RIGHT',
    title: 'Looking for land or a home?',
    description: 'Share what you need and let the Saha-yak team help you explore suitable options.',
    action: 'Share your requirement',
    icon: 'home',
    actionType: 'requirement',
    tone: 'property',
    knEyebrow: 'ನಿಮ್ಮ ಕನಸಿನ ಆಸ್ತಿ ಹುಡುಕಿ',
    knTitle: 'ಜಮೀನು ಅಥವಾ ಮನೆ ಹುಡುಕುತ್ತಿದ್ದೀರಾ?',
    knDescription: 'ನಿಮ್ಮ ಅಗತ್ಯ ತಿಳಿಸಿ. ಸೂಕ್ತ ಆಯ್ಕೆಗಳನ್ನು ಹುಡುಕಲು ಸಹಾಯಕ ತಂಡ ನೆರವಾಗುತ್ತದೆ.',
    knAction: 'ನಿಮ್ಮ ಅಗತ್ಯ ತಿಳಿಸಿ'
  },
  {
    eyebrow: 'HAVE A PROPERTY TO LIST?',
    title: 'Your next property connection starts here.',
    description: 'Explore the property section to discover buying, selling and listing options.',
    action: 'Explore properties',
    icon: 'spark',
    actionType: 'property',
    tone: 'community',
    knEyebrow: 'ಆಸ್ತಿ ಪಟ್ಟಿ ಮಾಡಲು ಬಯಸುವಿರಾ?',
    knTitle: 'ನಿಮ್ಮ ಮುಂದಿನ ಆಸ್ತಿ ಸಂಪರ್ಕ ಇಲ್ಲಿಂದ ಆರಂಭ.',
    knDescription: 'ಖರೀದಿ, ಮಾರಾಟ ಮತ್ತು ಆಸ್ತಿ ಪಟ್ಟಿ ಮಾಡುವ ಆಯ್ಕೆಗಳನ್ನು ಅನ್ವೇಷಿಸಿ.',
    knAction: 'ಆಸ್ತಿಗಳನ್ನು ನೋಡಿ'
  }
]

export default function HomepagePromoCarousel({ lang, onNavigate, onOpenRequirement }: HomepagePromoCarouselProps) {
  const [activeIndex, setActiveIndex] = useState(0)
  const [paused, setPaused] = useState(false)
  const kn = lang === 'kn'
  const activeSlide = slides[activeIndex]

  useEffect(() => {
    if (paused || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const timer = window.setInterval(() => {
      setActiveIndex(current => (current + 1) % slides.length)
    }, 6000)
    return () => window.clearInterval(timer)
  }, [paused, activeIndex])

  const activate = () => {
    if (activeSlide.actionType === 'requirement') onOpenRequirement()
    else onNavigate(activeSlide.actionType)
  }

  return (
    <section
      className={`homepage-promo homepage-promo--${activeSlide.tone}`}
      aria-label={kn ? 'ಸಹಾಯಕ ಪ್ರಕಟಣೆಗಳು' : 'Saha-yak highlights'}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={event => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setPaused(false)
      }}
    >
      <div className="homepage-promo-content" aria-live="polite" aria-atomic="true">
        <div className="homepage-promo-copy">
          <span className="homepage-promo-eyebrow"><i />{kn ? activeSlide.knEyebrow : activeSlide.eyebrow}</span>
          <h2>{kn ? activeSlide.knTitle : activeSlide.title}</h2>
          <p>{kn ? activeSlide.knDescription : activeSlide.description}</p>
          <button type="button" className="homepage-promo-action" onClick={activate}>
            {kn ? activeSlide.knAction : activeSlide.action}
            <VisualIcon name="arrow" size={17} />
          </button>
        </div>
        <div className="homepage-promo-art" aria-hidden="true">
          <span className="homepage-promo-orbit homepage-promo-orbit-one" />
          <span className="homepage-promo-orbit homepage-promo-orbit-two" />
          <span className="homepage-promo-icon"><VisualIcon name={activeSlide.icon} size={42} /></span>
          <span className="homepage-promo-spark homepage-promo-spark-one">✦</span>
          <span className="homepage-promo-spark homepage-promo-spark-two">✧</span>
        </div>
      </div>
      <div className="homepage-promo-controls" aria-label={kn ? 'ಪ್ರಚಾರ ಆಯ್ಕೆಗಳು' : 'Promotion controls'}>
        <span className="homepage-promo-count">{String(activeIndex + 1).padStart(2, '0')} / {String(slides.length).padStart(2, '0')}</span>
        <div className="homepage-promo-dots">
          {slides.map((slide, index) => (
            <button
              type="button"
              key={slide.actionType}
              className={index === activeIndex ? 'is-active' : ''}
              aria-label={`Show promotion ${index + 1}`}
              aria-pressed={index === activeIndex}
              onClick={() => setActiveIndex(index)}
            />
          ))}
        </div>
        <button
          type="button"
          className="homepage-promo-pause"
          aria-label={paused ? 'Resume automatic promotions' : 'Pause automatic promotions'}
          onClick={() => setPaused(value => !value)}
        >
          <VisualIcon name={paused ? 'play' : 'pause'} size={15} />
        </button>
      </div>
    </section>
  )
}
