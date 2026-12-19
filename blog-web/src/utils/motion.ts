import { animate, stagger } from 'animejs'

export function motionEnabled() {
  return window.matchMedia?.('(prefers-reduced-motion: no-preference)').matches === true
}

export function reveal(items: HTMLElement[], delay = 0) {
  if (!items.length || !motionEnabled()) return
  const animation = animate(items, {
    opacity: [0, 1],
    y: [12, 0],
    ease: 'outCubic',
    duration: 460,
    delay: stagger(65, { start: delay }),
    onComplete: self => self.revert(),
  })
  return () => animation.revert()
}

export function dialogTransition(trigger: string) {
  let running: Animation[] = []
  function cancel() {
    running.forEach(animation => animation.cancel())
    running = []
  }

  function play(el: Element, done: () => void, entering: boolean) {
    cancel()
    const panel = el.querySelector<HTMLElement>('.el-dialog')
    if (!panel || !motionEnabled()) return done()
    const source = document.querySelector(trigger)?.getBoundingClientRect()
    const rect = panel.getBoundingClientRect()
    const x = source ? source.left + source.width / 2 - rect.left - rect.width / 2 : 0
    const y = source ? source.top + source.height / 2 - rect.top - rect.height / 2 : 12
    const options: KeyframeAnimationOptions = {
      duration: entering ? 350 : 220,
      easing: entering ? 'cubic-bezier(.2,.85,.25,1)' : 'ease-in',
      direction: entering ? 'normal' : 'reverse',
    }
    const popup = panel.animate([
      { transform: `translate(${x}px, ${y}px) scale(.16)`, opacity: 0 },
      { transform: 'none', opacity: 1 },
    ], options)
    running = [popup, el.animate([{ opacity: 0 }, { opacity: 1 }], options)]
    popup.onfinish = done
    if (entering) {
      panel.querySelectorAll('.el-dialog__body > *').forEach((item, index) => {
        running.push(item.animate([{ opacity: 0, translate: '0 8px' }, { opacity: 1, translate: '0 0' }],
          { duration: 200, delay: 80 + 65 * index, fill: 'backwards', easing: 'ease-out' }))
      })
    }
  }

  return {
    css: false,
    onEnter: (el: Element, done: () => void) => play(el, done, true),
    onLeave: (el: Element, done: () => void) => play(el, done, false),
    onEnterCancelled: cancel,
    onLeaveCancelled: cancel,
  }
}
