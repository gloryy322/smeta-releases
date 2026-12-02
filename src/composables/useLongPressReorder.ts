import { nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { loadStoredBlockOrder, saveStoredBlockOrder } from '../utils/block-order.js'

export interface LongPressReorderOptions<T extends string> {
  storageKey: string
  defaults: readonly T[]
  scrollerSelector?: string
  itemSelector?: string
  holdMs?: number
  jitterPx?: number
}

/**
 * Provides Android-WebView-safe long-press vertical reordering with edge auto-scroll,
 * Web Animations API FLIP sibling transitions, and persistent order in localStorage.
 */
export function useLongPressReorder<T extends string>(options: LongPressReorderOptions<T>) {
  const holdMs = options.holdMs ?? 320
  const jitterPx = options.jitterPx ?? 14
  const scrollerSelector = options.scrollerSelector ?? '.layout'
  const itemSelector = options.itemSelector ?? '.obj-block-item'

  const order = ref<T[]>(loadStoredBlockOrder(options.storageKey, options.defaults))
  const containerRef = ref<HTMLElement | null>(null)
  const draggingId = ref<T | null>(null)
  const holdingId = ref<T | null>(null)
  const dragOffsetY = ref(0)

  let holdTimer: ReturnType<typeof setTimeout> | null = null
  let holdStartX = 0
  let holdStartY = 0
  let lastClientY = 0
  let dragAnchorY = 0
  let autoScrollFrame = 0
  let swapping = false
  let suppressClickUntil = 0

  function clearHoldTimer() {
    if (holdTimer !== null) {
      clearTimeout(holdTimer)
      holdTimer = null
    }
    holdingId.value = null
  }

  function stopAutoScroll() {
    if (autoScrollFrame) {
      cancelAnimationFrame(autoScrollFrame)
      autoScrollFrame = 0
    }
  }

  async function checkSwap(clientY: number) {
    if (swapping || !draggingId.value) return
    const container = containerRef.value
    if (!container) return
    const activeId = draggingId.value
    const items = Array.from(container.querySelectorAll<HTMLElement>(itemSelector))
    const draggedIdx = order.value.indexOf(activeId)
    const draggedEl = items[draggedIdx]
    if (!draggedEl || draggedIdx < 0) return

    const draggedRect = draggedEl.getBoundingClientRect()
    const draggedCenter = draggedRect.top + draggedRect.height / 2

    for (let i = 0; i < items.length; i++) {
      if (i === draggedIdx) continue
      const otherRect = items[i].getBoundingClientRect()
      const otherCenter = otherRect.top + otherRect.height / 2
      const shouldSwap = (i < draggedIdx && draggedCenter < otherCenter) || (i > draggedIdx && draggedCenter > otherCenter)
      if (!shouldSwap) continue

      swapping = true
      const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
      const beforeTops = new Map<string, number>()
      for (const el of items) {
        const id = el.dataset.blockId
        if (id && id !== activeId) beforeTops.set(id, el.getBoundingClientRect().top)
      }
      const oldTop = draggedEl.offsetTop
      const next = [...order.value]
      const [moved] = next.splice(draggedIdx, 1)
      next.splice(i, 0, moved)
      order.value = next
      await nextTick()

      const afterItems = Array.from(container.querySelectorAll<HTMLElement>(itemSelector))
      const updatedDraggedEl = afterItems.find(el => el.dataset.blockId === activeId)
      if (updatedDraggedEl) {
        dragAnchorY += updatedDraggedEl.offsetTop - oldTop
        dragOffsetY.value = clientY - dragAnchorY
      }
      if (!reducedMotion) {
        for (const el of afterItems) {
          const id = el.dataset.blockId
          if (!id || id === activeId) continue
          const oldY = beforeTops.get(id)
          if (oldY === undefined) continue
          const delta = oldY - el.getBoundingClientRect().top
          if (Math.abs(delta) > 1) {
            el.animate(
              [{ transform: `translateY(${delta}px)` }, { transform: 'translateY(0)' }],
              { duration: 240, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' }
            )
          }
        }
      }
      swapping = false
      navigator.vibrate?.(8)
      break
    }
  }

  function startAutoScroll() {
    stopAutoScroll()
    const tick = () => {
      if (!draggingId.value) return
      const scroller = document.querySelector<HTMLElement>(scrollerSelector) || document.scrollingElement
      if (scroller) {
        let step = 0
        if (lastClientY < 88) step = -Math.ceil((88 - lastClientY) / 7)
        else if (lastClientY > window.innerHeight - 128) step = Math.ceil((lastClientY - (window.innerHeight - 128)) / 7)
        if (step !== 0) {
          const before = scroller.scrollTop
          scroller.scrollTop += step
          const delta = scroller.scrollTop - before
          if (delta !== 0) {
            dragAnchorY -= delta
            dragOffsetY.value = lastClientY - dragAnchorY
            void checkSwap(lastClientY)
          }
        }
      }
      autoScrollFrame = requestAnimationFrame(tick)
    }
    autoScrollFrame = requestAnimationFrame(tick)
  }

  function beginHold(blockId: T, clientX: number, clientY: number, target: HTMLElement | null) {
    if (draggingId.value) return
    if (target?.closest('input, textarea, select')) return
    window.getSelection?.()?.removeAllRanges()
    clearHoldTimer()
    holdStartX = clientX
    holdStartY = clientY
    lastClientY = clientY
    holdingId.value = blockId
    holdTimer = setTimeout(() => {
      holdTimer = null
      holdingId.value = null
      draggingId.value = blockId
      dragAnchorY = lastClientY
      dragOffsetY.value = 0
      window.getSelection?.()?.removeAllRanges()
      navigator.vibrate?.(18)
      startAutoScroll()
    }, holdMs)
  }

  function onItemTouchStart(event: TouchEvent, blockId: T) {
    if (event.touches.length !== 1) {
      clearHoldTimer()
      return
    }
    const touch = event.touches[0]
    beginHold(blockId, touch.clientX, touch.clientY, event.target as HTMLElement | null)
  }

  function onItemMouseDown(event: MouseEvent, blockId: T) {
    if (event.button !== 0) return
    beginHold(blockId, event.clientX, event.clientY, event.target as HTMLElement | null)
  }

  function handleMove(clientX: number, clientY: number): boolean {
    lastClientY = clientY
    if (holdingId.value && !draggingId.value) {
      if (Math.hypot(clientX - holdStartX, clientY - holdStartY) > jitterPx) clearHoldTimer()
      return false
    }
    if (!draggingId.value) return false
    dragOffsetY.value = clientY - dragAnchorY
    void checkSwap(clientY)
    return true
  }

  function onTouchMove(event: TouchEvent) {
    const touch = event.touches[0]
    if (!touch) return
    if (handleMove(touch.clientX, touch.clientY) && event.cancelable) event.preventDefault()
  }

  function onMouseMove(event: MouseEvent) {
    handleMove(event.clientX, event.clientY)
  }

  function finishDrag() {
    clearHoldTimer()
    stopAutoScroll()
    if (!draggingId.value) return
    draggingId.value = null
    dragOffsetY.value = 0
    suppressClickUntil = Date.now() + 320
    saveStoredBlockOrder(options.storageKey, order.value)
  }

  function onClickCapture(event: Event) {
    if (Date.now() < suppressClickUntil) {
      event.stopPropagation()
      event.preventDefault()
    }
  }

  onMounted(() => {
    document.addEventListener('touchmove', onTouchMove, { passive: false, capture: true })
    document.addEventListener('touchend', finishDrag, { capture: true })
    document.addEventListener('touchcancel', finishDrag, { capture: true })
    document.addEventListener('mousemove', onMouseMove)
    document.addEventListener('mouseup', finishDrag)
  })

  onBeforeUnmount(() => {
    clearHoldTimer()
    stopAutoScroll()
    document.removeEventListener('touchmove', onTouchMove, { capture: true })
    document.removeEventListener('touchend', finishDrag, { capture: true })
    document.removeEventListener('touchcancel', finishDrag, { capture: true })
    document.removeEventListener('mousemove', onMouseMove)
    document.removeEventListener('mouseup', finishDrag)
  })

  return {
    order,
    containerRef,
    draggingId,
    holdingId,
    dragOffsetY,
    onItemTouchStart,
    onItemMouseDown,
    onClickCapture
  }
}
