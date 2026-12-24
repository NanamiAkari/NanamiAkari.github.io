import { sleeveHit } from './arms.js'
import { FACE } from './eyes.js'
import { camera, puppet } from './puppet.js'
import { renderer } from './render.js'

const controls = {
  zoom: ['切换全身与近景', 'M10 3a7 7 0 1 0 0 14 7 7 0 1 0 0-14 M15 15l6 6 M7 10h6'],
  wave: ['挥手打招呼', 'M6 13l-2-6a1.35 1.35 0 0 1 2.5-1l2 5-1.6-7a1.35 1.35 0 0 1 2.6-.6l1.7 6.3-.5-6a1.35 1.35 0 0 1 2.7-.3l.9 6.8.6-4a1.3 1.3 0 0 1 2.6.4L17 14l2-2a1.5 1.5 0 0 1 2 2l-4 5q-6 6-10-3Z M2 14q0 4 3 6 M19 3l2 3'],
  wink: ['眨眼', 'M3 10q9 9 18 0 M5 12l-2 3 M9 14l-1 3 M15 14l1 3 M19 12l2 3'],
  hide: ['收起看板娘', 'M5 12h14'],
  restore: ['唤出看板娘', 'M11 3Q12 12 20 13Q12 14 11 22Q10 14 2 13Q10 12 11 3Z M19 2v6 M16 5h6']
}

function button(name) {
  const [title, path] = controls[name]
  return `<button type="button" class="akari-${name}" data-action="${name}" aria-label="${title}" title="${title}">
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8" aria-hidden="true"><path d="${path}"/></svg>
  </button>`
}

async function assets() {
  const files = ['body.webp', 'tail.webp', 'tuft.png', 'rose.png', 'gold.png',
    'upperL.webp', 'upperR.webp', 'sleeveL.webp', 'sleeveR.webp', 'handL.webp', 'handR.webp', 'palm.webp']
  const entries = await Promise.all(files.map(async file => {
    const image = new Image()
    image.src = new URL(file, import.meta.url)
    await image.decode()
    return [file.split('.')[0], image]
  }))
  return Object.fromEntries(entries)
}

function mount(images) {
  if (document.getElementById('akari-live2d')) return
  const root = document.createElement('aside')
  root.id = 'akari-live2d'
  root.setAttribute('aria-label', 'Gemini 猫猫')
  root.innerHTML = `
    <div class="akari-stage">
      <canvas aria-hidden="true" class="akari-model"></canvas>
      <canvas aria-hidden="true" class="akari-details"></canvas>
      <span class="akari-message" role="status" hidden></span>
      <div class="akari-tools">${button('zoom')}${button('wave')}${button('wink')}${button('hide')}</div>
    </div>${button('restore')}`
  const stage = root.querySelector('.akari-stage')
  const message = root.querySelector('.akari-message')
  const restore = root.querySelector('.akari-restore')
  const zoom = root.querySelector('.akari-zoom')
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const model = puppet()
  const painter = renderer(root, images)
  const storageKey = 'gemini_l2d_hidden'
  let rect, view, pointer, last, frame, messageTimer, animateUntil = 0
  let greeted = false, nextSide = 'R'
  let hidden = false
  let expanded = false
  try { hidden = localStorage.getItem(storageKey) === '1' } catch {}
  document.body.appendChild(root)

  function schedule() {
    if (!frame && !stage.hidden && !document.hidden && view) frame = requestAnimationFrame(tick)
  }

  function tick(now) {
    frame = 0
    const dt = last ? Math.min(0.1, (now - last) / 1000) : 1 / 60
    if (dt >= 1 / 65 || reduced.matches) {
      last = now
      if (!greeted) {
        greeted = true
        if (!reduced.matches && !root.classList.contains('in-margin')) model.play('waveR')
      }
      painter.draw(model.update(dt, pointer, rect, view, reduced.matches), view)
    }
    if (!reduced.matches || now < animateUntil) schedule()
  }

  function reset() {
    pointer = null
    root.classList.remove('near')
    schedule()
  }

  function layout() {
    cancelAnimationFrame(frame)
    frame = 0
    last = 0
    rect = root.getBoundingClientRect()
    view = null
    if (stage.hidden || document.hidden || !rect.height || !rect.width) return
    view = camera(rect, root.classList.contains('close-up'))
    painter.resize(rect.width, rect.height)
    schedule()
  }

  function fold(collapsed) {
    model.reset()
    reset()
    message.hidden = true
    restore.hidden = !collapsed
    stage.hidden = collapsed
    layout()
  }

  function play(name) {
    model.play(reduced.matches && name.startsWith('wave') ? 'wink' : name)
    animateUntil = performance.now() + 1800
    clearTimeout(messageTimer)
    message.textContent = ({ pat: '喵～ ✦', wink: '今天也要开心呀！', bow: '谢谢你来看我～', stretch: '伸个懒腰～' })[name] || '嗨，欢迎回来！'
    message.hidden = false
    messageTimer = setTimeout(() => { message.hidden = true }, 1800)
    schedule()
  }

  function track(event) {
    if (!view || !event.isPrimary) return
    const { clientX: x, clientY: y } = event
    pointer = { x, y }
    root.classList.toggle('near', x <= Math.max(rect.right + 12, 110) && y >= rect.top - 36 && y <= rect.bottom)
    schedule()
  }

  function toggleZoom(close) {
    root.classList.toggle('close-up', close)
    zoom.setAttribute('aria-pressed', String(close))
    zoom.title = close ? '切换到全身' : '切换到近景'
    zoom.querySelector('path').setAttribute('d', controls.zoom[1] + (close ? '' : ' M10 7v6'))
  }

  root.addEventListener('click', event => {
    const action = event.target.closest('button')?.dataset.action
    if (!action) return
    event.stopPropagation()
    if (action === 'zoom') {
      toggleZoom(!root.classList.contains('close-up'))
      layout()
    } else if (action === 'wave') {
      play('wave' + nextSide)
      nextSide = nextSide === 'R' ? 'L' : 'R'
    } else if (action === 'wink') {
      play('wink')
    } else {
      hidden = action === 'hide'
      expanded = !hidden
      fold(hidden)
      try {
        if (hidden) localStorage.setItem(storageKey, '1')
        else localStorage.removeItem(storageKey)
      } catch {}
      if (!event.detail) (hidden ? restore : zoom).focus()
    }
  })

  // Observe clicks without intercepting links, selection or scrolling.
  window.addEventListener('click', event => {
    if (!view || event.defaultPrevented || !event.detail || event.target.closest(
      'a,button,input,textarea,select,summary,label,[role="button"],[contenteditable],video,audio'
    ) || !getSelection()?.isCollapsed) return
    const { pose } = model
    const x = view.x + (event.clientX - rect.left) * view.w / rect.width
    const y = view.y + (event.clientY - rect.top) * view.h / rect.height
    if (x < view.x || x > view.x + view.w || y < view.y || y > view.y + view.h) return
    const hit = pose.arms.find(arm => sleeveHit(arm, x, y))
    if (hit) return play('wave' + hit.a.id)
    if (Math.abs(x - FACE.x - pose.x) < 234 && y - pose.y > 80 && y - pose.y < 510) {
      play(y - pose.y < 330 ? 'pat' : 'wink')
    } else if (Math.abs(x - FACE.x - pose.bx) < 160 && y > 540 && y < 1190) {
      play(y < 900 ? 'bow' : 'stretch')
    }
  })
  window.addEventListener('pointermove', track, { passive: true })
  window.addEventListener('pointerdown', track, { passive: true })
  window.addEventListener('pointerup', event => { if (event.pointerType !== 'mouse') reset() })
  window.addEventListener('pointercancel', reset)
  window.addEventListener('pointerout', event => { if (!event.relatedTarget) reset() })
  window.addEventListener('blur', reset)
  // The article's actual gutter changes with the sidebar and PJAX navigation.
  // Keep automatic docking separate from the visitor's explicit hide choice.
  const articleObserver = new ResizeObserver(fitMargin)
  function fitMargin() {
    const article = document.getElementById('article-container')
    const available = article ? article.getBoundingClientRect().left - 10 : Infinity
    const compact = available < 67
    const useMargin = article && !compact
    root.classList.toggle('narrow-article', compact)
    root.classList.toggle('in-margin', !!useMargin)
    if (useMargin) root.style.setProperty('--margin-height', Math.floor(available / 0.62) + 'px')
    else root.style.removeProperty('--margin-height')
    const shouldFold = hidden || (compact && !expanded)
    if (stage.hidden !== shouldFold) fold(shouldFold)
    else layout()
  }
  function pageChanged() {
    expanded = false
    articleObserver.disconnect()
    const article = document.getElementById('article-container')
    if (article) articleObserver.observe(article)
    toggleZoom(false)
    fitMargin()
  }
  window.addEventListener('resize', fitMargin)
  document.addEventListener('pjax:complete', pageChanged)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      model.reset()
      reset()
    }
    layout()
  })
  reduced.addEventListener('change', layout)
  new ResizeObserver(layout).observe(root)

  restore.hidden = true
  pageChanged()
}

assets().then(mount).catch(error => console.warn('看板娘加载失败', error))
