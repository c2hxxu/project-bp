import { useCallback, useEffect, useRef, useState } from 'react'
import type { PointerEvent, ReactNode } from 'react'

type SwipeCarouselProps = {
  label: string
  className?: string
  children: ReactNode
}

const DRAG_THRESHOLD_PX = 6

// 카드 목록을 가로로 넘겨 보는 영역.
// 터치·트랙패드는 브라우저 기본 가로 스크롤(scroll-snap)로, 마우스는 드래그와 좌우 버튼으로 넘긴다.
function SwipeCarousel({ label, className, children }: SwipeCarouselProps) {
  const trackRef = useRef<HTMLDivElement>(null)
  const dragRef = useRef<{
    pointerId: number
    startX: number
    startScrollLeft: number
    moved: boolean
  } | null>(null)
  const [canScrollPrev, setCanScrollPrev] = useState(false)
  const [canScrollNext, setCanScrollNext] = useState(false)
  const [isDragging, setIsDragging] = useState(false)

  const updateScrollState = useCallback(() => {
    const track = trackRef.current
    if (!track) {
      return
    }
    const maxScrollLeft = track.scrollWidth - track.clientWidth
    setCanScrollPrev(track.scrollLeft > 1)
    setCanScrollNext(track.scrollLeft < maxScrollLeft - 1)
  }, [])

  useEffect(() => {
    const track = trackRef.current
    if (!track) {
      return
    }
    const frame = requestAnimationFrame(updateScrollState)
    const resizeObserver = new ResizeObserver(updateScrollState)
    resizeObserver.observe(track)
    track.addEventListener('scroll', updateScrollState, { passive: true })
    return () => {
      cancelAnimationFrame(frame)
      resizeObserver.disconnect()
      track.removeEventListener('scroll', updateScrollState)
    }
  }, [updateScrollState, children])

  function scrollByPage(direction: -1 | 1) {
    const track = trackRef.current
    if (!track) {
      return
    }
    const firstCard = track.firstElementChild as HTMLElement | null
    const gap = parseFloat(getComputedStyle(track).columnGap) || 0
    const step = firstCard ? firstCard.offsetWidth + gap : track.clientWidth
    track.scrollBy({ left: direction * step, behavior: 'smooth' })
  }

  function handlePointerDown(event: PointerEvent<HTMLDivElement>) {
    // 터치는 브라우저 기본 스와이프를 쓰고, 버튼·입력 요소 위에서는 드래그를 시작하지 않는다.
    if (
      event.pointerType !== 'mouse' ||
      event.button !== 0 ||
      (event.target as HTMLElement).closest('button, a, input, select, textarea')
    ) {
      return
    }
    const track = trackRef.current
    if (!track) {
      return
    }
    // 글자 선택·브라우저 기본 드래그가 시작되면 pointercancel로 드래그가 끊기므로 막는다.
    event.preventDefault()
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startScrollLeft: track.scrollLeft,
      moved: false,
    }
  }

  function handlePointerMove(event: PointerEvent<HTMLDivElement>) {
    const drag = dragRef.current
    const track = trackRef.current
    if (!drag || !track || drag.pointerId !== event.pointerId) {
      return
    }
    const deltaX = event.clientX - drag.startX
    if (!drag.moved && Math.abs(deltaX) < DRAG_THRESHOLD_PX) {
      return
    }
    if (!drag.moved) {
      drag.moved = true
      track.setPointerCapture(event.pointerId)
      // 클래스가 렌더링되기 전에도 바로 적용되도록 인라인으로 스냅·부드러운 스크롤을 끈다.
      track.style.scrollSnapType = 'none'
      track.style.scrollBehavior = 'auto'
      setIsDragging(true)
    }
    track.scrollLeft = drag.startScrollLeft - deltaX
  }

  function endDrag(event: PointerEvent<HTMLDivElement>) {
    const drag = dragRef.current
    const track = trackRef.current
    if (!drag || drag.pointerId !== event.pointerId) {
      return
    }
    dragRef.current = null
    if (drag.moved && track) {
      if (track.hasPointerCapture(event.pointerId)) {
        track.releasePointerCapture(event.pointerId)
      }
      track.style.scrollSnapType = ''
      track.style.scrollBehavior = ''
      setIsDragging(false)
      // 놓은 위치에서 가장 가까운 카드로 맞춘다.
      const firstCard = track.firstElementChild as HTMLElement | null
      const gap = parseFloat(getComputedStyle(track).columnGap) || 0
      if (firstCard) {
        const step = firstCard.offsetWidth + gap
        track.scrollTo({
          left: Math.round(track.scrollLeft / step) * step,
          behavior: 'smooth',
        })
      }
    }
  }

  return (
    <div className="swipe-carousel" role="region" aria-roledescription="carousel" aria-label={label}>
      <div
        ref={trackRef}
        className={`swipe-carousel-track${isDragging ? ' is-dragging' : ''}${className ? ` ${className}` : ''}`}
        tabIndex={0}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onDragStart={(event) => event.preventDefault()}
        onKeyDown={(event) => {
          if (event.target !== event.currentTarget) {
            return
          }
          if (event.key === 'ArrowLeft') {
            event.preventDefault()
            scrollByPage(-1)
          } else if (event.key === 'ArrowRight') {
            event.preventDefault()
            scrollByPage(1)
          }
        }}
      >
        {children}
      </div>
      {(canScrollPrev || canScrollNext) && (
        <div className="swipe-carousel-controls">
          <span className="swipe-carousel-hint">옆으로 밀어서 더 보기</span>
          <button
            className="swipe-carousel-button"
            type="button"
            onClick={() => scrollByPage(-1)}
            disabled={!canScrollPrev}
            aria-label="이전 카드"
          >
            ‹
          </button>
          <button
            className="swipe-carousel-button"
            type="button"
            onClick={() => scrollByPage(1)}
            disabled={!canScrollNext}
            aria-label="다음 카드"
          >
            ›
          </button>
        </div>
      )}
    </div>
  )
}

export default SwipeCarousel
