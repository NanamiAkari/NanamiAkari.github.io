(() => {
  if (window.__geminiLive2DLoaded) return
  window.__geminiLive2DLoaded = true

  const BASE = '/img/gemini-l2d/'
  const ASSET_KEYS = [
    'tail', 'back_hair', 'body', 'arm_l', 'arm_r',
    'ear_l', 'ear_r', 'ahoge', 'head_sclera',
    'iris_l', 'iris_r', 'lash_l', 'lash_r',
  ]

  const LINES = {
    greet: [
      '你好呀！我是 Gemini 猫猫 ✦',
      '欢迎来访！鼠标移到哪里我都会看着你哦喵♪',
    ],
    wave: [
      '嗨嗨～今天也要元气满满喵 ✦',
      '招招手打个招呼！PJSK AUTO 随时待命喵♪',
    ],
    wink: [
      '俏皮 Wink ✦ 有没有被异色瞳电到呀喵？',
      '左红右金的双子星眨眼，专治代码卡壳喵♪',
    ],
    curious: [
      '歪头观察中…你在看哪一段架构图呀喵？',
      '嗯嗯？这个技术细节很感兴趣对吧 ✦',
    ],
    headpat: [
      '喵呜…摸头最舒服了（耳朵软下来了喵）✦',
      '呼噜呼噜…再摸一会儿算力就要溢出来啦♪',
      '你说的太对了喵～（开心蹭蹭）',
    ],
    ear: [
      '呜哇！猫耳很敏感的不要乱戳喵！',
      '耳朵抖掉拍子啦，好痒喵♪',
    ],
    tail: [
      '呀！星空尾巴不能随便抓哦喵！',
      '渐变大尾巴可是用来保持平衡的 ✦',
    ],
    tap: [
      'PJSK AUTO v1.1.0 已经全链路支持「+」定数啦 ✦',
      '记得从游戏本体启动，别从 PlayCover 点开哦喵♪',
      '点右下角小按钮可以让我招手、Wink 或摸摸头哦 ✦',
    ],
  }

  const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v)
  const lerp = (a, b, t) => a + (b - a) * t

  class Spring {
    constructor(k = 90, d = 13, initial = 0) {
      this.k = k
      this.d = d
      this.x = initial
      this.v = 0
      this.target = initial
    }
    step(dt) {
      const a = (this.target - this.x) * this.k - this.v * this.d
      this.v += a * dt
      this.x += this.v * dt
      return this.x
    }
    impulse(dv) {
      this.v += dv
    }
  }

  function drawGeminiStar(ctx, x, y, r, rot, alpha) {
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(rot)
    ctx.globalAlpha = alpha
    const grad = ctx.createLinearGradient(-r, -r, r, r)
    grad.addColorStop(0, '#5eead4')
    grad.addColorStop(0.45, '#818cf8')
    grad.addColorStop(0.82, '#f472b6')
    grad.addColorStop(1, '#fde68a')
    ctx.beginPath()
    const inner = r * 0.27
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4
      const rad = i % 2 === 0 ? r : inner
      const px = Math.cos(a) * rad
      const py = Math.sin(a) * rad
      if (i === 0) ctx.moveTo(px, py)
      else ctx.lineTo(px, py)
    }
    ctx.closePath()
    ctx.shadowColor = 'rgba(129, 140, 248, 0.55)'
    ctx.shadowBlur = 8
    ctx.fillStyle = grad
    ctx.fill()
    ctx.strokeStyle = 'rgba(255,255,255,0.88)'
    ctx.lineWidth = 0.9
    ctx.stroke()
    ctx.restore()
  }

  function mountGeminiLive2D() {
    if (document.getElementById('gemini-live2d-root')) return

    const root = document.createElement('div')
    root.id = 'gemini-live2d-root'
    root.className = 'gemini-l2d-root'
    root.innerHTML = `
      <div class="gemini-l2d-bubble" id="geminiL2DBubble" aria-live="polite"></div>
      <div class="gemini-l2d-stage" id="geminiL2DStage">
        <canvas class="gemini-l2d-canvas" id="geminiL2DCanvas"></canvas>
        <div class="gemini-l2d-tools" id="geminiL2DTools">
          <button type="button" class="gemini-l2d-btn" data-act="wave" title="招手打招呼">👋</button>
          <button type="button" class="gemini-l2d-btn" data-act="wink" title="单眼 Wink">😉</button>
          <button type="button" class="gemini-l2d-btn" data-act="pat" title="摸摸头">✨</button>
          <button type="button" class="gemini-l2d-btn" data-act="hide" title="收起看板娘">✕</button>
        </div>
      </div>
      <button type="button" class="gemini-l2d-summon" id="geminiL2DSummon" hidden>✦ 唤出 Gemini 猫猫</button>
    `
    document.body.appendChild(root)

    const stage = root.querySelector('#geminiL2DStage')
    const canvas = root.querySelector('#geminiL2DCanvas')
    const bubbleEl = root.querySelector('#geminiL2DBubble')
    const summonBtn = root.querySelector('#geminiL2DSummon')
    const ctx = canvas.getContext('2d')

    const resize = () => {
      const rect = stage.getBoundingClientRect()
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      const w = Math.max(160, Math.round(rect.width || 240))
      const h = Math.max(210, Math.round(rect.height || 320))
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      return { w, h }
    }
    let dims = resize()
    window.addEventListener('resize', () => { dims = resize() })

    // Preload all 13 separated Live2D layers
    const imgs = {}
    let loadedCount = 0
    let allReady = false
    for (const key of ASSET_KEYS) {
      const im = new Image()
      im.crossOrigin = 'anonymous'
      im.onload = () => {
        imgs[key] = im
        loadedCount += 1
        if (loadedCount === ASSET_KEYS.length) {
          allReady = true
          if (!st.hidden) {
            setTimeout(() => startMotion('wave', pick(LINES.greet)), 550)
          }
        }
      }
      im.src = `${BASE}${key}.png`
    }

    // Live2D Cubism-style physics & joint springs
    const sp = {
      angleX: new Spring(72, 13, 0),    // Head yaw (-1..1)
      angleY: new Spring(72, 13, 0),    // Head pitch (-1..1)
      angleZ: new Spring(65, 12, 0),    // Head roll (-1..1)
      bodyX: new Spring(48, 11, 0),     // Body follow X
      bodyZ: new Spring(48, 11, 0),     // Body lean Z
      bodyHop: new Spring(180, 14, 0),  // Vertical bounce/hop
      eyeBallX: new Spring(145, 17, 0), // Crisp responsive eye gaze X (-1..1)
      eyeBallY: new Spring(145, 17, 0), // Crisp responsive eye gaze Y (-1..1)
      earL: new Spring(170, 11, 0),     // Left ear angle
      earR: new Spring(170, 11, 0),     // Right ear angle
      earDroop: new Spring(85, 12, 0),  // Happy ear fold on headpat
      ahoge: new Spring(145, 8.5, 0),   // Top ahoge spring pendulum
      hairLag: new Spring(46, 8.0, 0),  // Back hair inertia pendulum
      armL: new Spring(110, 13, 0),     // Left arm shoulder rotation
      armR: new Spring(115, 12, 0),     // Right arm shoulder rotation
      blush: new Spring(55, 11, 0),     // Cheek blush opacity
    }

    const st = {
      t: 0,
      hidden: false,
      mouseNX: 0,
      mouseNY: 0,
      lastMouseAt: 0,
      // Independent left/right eye open (1 = open, 0 = closed)
      eyeLOpen: 1,
      eyeROpen: 1,
      nextBlink: 2.5,
      blinkTime: -1,
      nextIdleAct: 9.0,
      nextEarFlick: 4.5,
      tailPhase: 0,
      tailExcited: 0,
      // Active choreographed motion ('none' | 'wave' | 'wink' | 'curious' | 'headpat')
      motion: 'none',
      motionT: 0,
      motionDur: 0,
      particles: [],
      starPulse: 0,
    }

    try {
      if (localStorage.getItem('gemini_l2d_hidden') === '1') {
        st.hidden = true
        stage.hidden = true
        summonBtn.hidden = false
      }
    } catch {}

    let bubbleTimer = null
    const speak = (text, ms = 3400) => {
      if (st.hidden || !text) return
      bubbleEl.textContent = text
      bubbleEl.classList.add('show')
      clearTimeout(bubbleTimer)
      bubbleTimer = setTimeout(() => bubbleEl.classList.remove('show'), ms)
    }
    const pick = arr => arr[Math.floor(Math.random() * arr.length)]

    const spawnParticles = (nx, ny, kind = 'heart', count = 5) => {
      for (let i = 0; i < count; i++) {
        const ang = -Math.PI * 0.85 + (Math.PI * 0.7 * i) / Math.max(1, count - 1) + (Math.random() - 0.5) * 0.25
        const spd = 22 + Math.random() * 28
        st.particles.push({
          x: nx * dims.w,
          y: ny * dims.h,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 14,
          life: 1.0,
          size: 4 + Math.random() * 3.5,
          kind,
        })
      }
    }

    const startMotion = (name, line = null) => {
      st.motion = name
      st.motionT = 0
      if (name === 'wave') {
        st.motionDur = 2.1
        sp.bodyHop.impulse(-2.2)
        sp.earL.impulse(4.0)
        sp.earR.impulse(4.0)
        sp.ahoge.impulse(4.8)
        st.tailExcited = 0.9
        if (line !== false) speak(line || pick(LINES.wave), 3400)
      } else if (name === 'wink') {
        st.motionDur = 1.45
        sp.ahoge.impulse(-4.0)
        sp.earL.impulse(-3.2)
        sp.earR.impulse(2.8)
        st.starPulse = 1.0
        spawnParticles(0.84, 0.20, 'star', 5)
        if (line !== false) speak(line || pick(LINES.wink), 3200)
      } else if (name === 'curious') {
        st.motionDur = 2.8
        sp.earL.impulse(-2.5)
        sp.earR.impulse(3.5)
        sp.ahoge.impulse(3.0)
        if (line !== false) speak(line || pick(LINES.curious), 3000)
      } else if (name === 'headpat') {
        st.motionDur = 2.4
        sp.ahoge.impulse(3.5)
        spawnParticles(0.50, 0.11, 'heart', 5)
        if (line !== false) speak(line || pick(LINES.headpat), 3200)
      }
    }

    // Global mouse tracking across the ENTIRE viewport (responsive & crisp!)
    const updatePointer = (clientX, clientY) => {
      if (st.hidden) return
      const rect = stage.getBoundingClientRect()
      // Anchor gaze target directly at her eye center on screen!
      const eyeScreenX = rect.left + rect.width * 0.507
      const eyeScreenY = rect.top + rect.height * 0.221
      const dx = (clientX - eyeScreenX) / Math.max(220, window.innerWidth * 0.36)
      const dy = (clientY - eyeScreenY) / Math.max(180, window.innerHeight * 0.36)
      st.mouseNX = clamp(dx, -1, 1)
      st.mouseNY = clamp(dy, -1, 1)
      st.lastMouseAt = performance.now()
    }
    window.addEventListener('pointermove', ev => updatePointer(ev.clientX, ev.clientY), { passive: true })
    window.addEventListener('mousemove', ev => updatePointer(ev.clientX, ev.clientY), { passive: true })

    // Direct interactive hit-zones on Gemini Neko-chan
    canvas.addEventListener('click', ev => {
      const rect = canvas.getBoundingClientRect()
      const u = (ev.clientX - rect.left) / rect.width
      const v = (ev.clientY - rect.top) / rect.height

      // Left / right floating Gemini stars
      if (Math.hypot(u - 0.14, v - 0.23) < 0.11 || Math.hypot(u - 0.86, v - 0.19) < 0.11) {
        startMotion('wink')
        return
      }
      // Left / right cat ears
      if (v >= 0.05 && v <= 0.145 && u >= 0.34 && u <= 0.45) {
        sp.earL.impulse(-7.8)
        sp.angleZ.impulse(-1.2)
        sp.bodyHop.impulse(-1.8)
        st.blinkTime = 0
        speak(pick(LINES.ear), 2800)
        return
      }
      if (v >= 0.05 && v <= 0.145 && u >= 0.55 && u <= 0.67) {
        sp.earR.impulse(-7.8)
        sp.angleZ.impulse(1.2)
        sp.bodyHop.impulse(-1.8)
        st.blinkTime = 0
        speak(pick(LINES.ear), 2800)
        return
      }
      // Crown headpat
      if (v <= 0.18 && u >= 0.38 && u <= 0.63) {
        startMotion('headpat')
        return
      }
      // Face click -> playful wink!
      if (v > 0.18 && v <= 0.29 && u >= 0.40 && u <= 0.61) {
        startMotion('wink')
        return
      }
      // Right / left arm click -> wave hello!
      if (v >= 0.34 && v <= 0.66 && (u < 0.36 || u > 0.65)) {
        startMotion('wave')
        return
      }
      // Blue-pink cat tail click
      if (v >= 0.78 && u >= 0.22 && u <= 0.43) {
        st.tailExcited = 1.6
        sp.bodyHop.impulse(-3.2)
        sp.earL.impulse(5.5)
        sp.earR.impulse(5.5)
        sp.armL.impulse(2.6)
        sp.armR.impulse(-2.6)
        speak(pick(LINES.tail), 3000)
        return
      }
      // Body tap -> curious tilt or friendly line
      startMotion('curious', pick(LINES.tap))
    })

    // Hover toolbar actions
    root.querySelector('#geminiL2DTools').addEventListener('click', ev => {
      const btn = ev.target.closest('[data-act]')
      if (!btn) return
      const act = btn.dataset.act
      if (act === 'wave') startMotion('wave')
      else if (act === 'wink') startMotion('wink')
      else if (act === 'pat') startMotion('headpat')
      else if (act === 'hide') {
        st.hidden = true
        stage.hidden = true
        bubbleEl.classList.remove('show')
        summonBtn.hidden = false
        try { localStorage.setItem('gemini_l2d_hidden', '1') } catch {}
      }
    })

    summonBtn.addEventListener('click', () => {
      st.hidden = false
      stage.hidden = false
      summonBtn.hidden = true
      dims = resize()
      try { localStorage.removeItem('gemini_l2d_hidden') } catch {}
      startMotion('wave', '我回来啦 ✦')
    })

    // Natural Live2D blink curve (fast close 72ms -> brief rest 36ms -> ease-out open 125ms)
    const evalBlinkOpen = bt => {
      if (bt < 0) return 1.0
      if (bt < 0.072) {
        const p = bt / 0.072
        return 1.0 - p * p
      }
      if (bt < 0.108) return 0.0
      if (bt < 0.233) {
        const p = (bt - 0.108) / 0.125
        return 1.0 - Math.pow(1.0 - p, 2.2)
      }
      return -1 // finished
    }

    // Draw one true Live2D eye (clipped iris inside white sclera + descending real painted upper lash!)
    const drawClippedEye = (side, cxNorm, cyNorm, openVal, gazeX, gazeY, W, H) => {
      const irisImg = imgs[`iris_${side}`]
      const lashImg = imgs[`lash_${side}`]
      if (!irisImg || !lashImg) return

      const cx = cxNorm * W
      const cy = cyNorm * H
      const rx = 0.032 * W
      const yTopOpen = 0.2122 * H
      const yBot = 0.2332 * H

      // Eye-lid subtle follow with vertical gaze (Live2D tutorial best practice!)
      const gazeLidOffset = clamp(gazeY, -1, 1) * 0.0022 * H
      const topLimit = yTopOpen + gazeLidOffset
      const yLid = lerp(yBot - 0.0008 * H, topLimit, clamp(openVal, 0, 1))

      // 1. Sclera Clipping Mask -> draw real painted iris shifting crisply with mouse!
      if (openVal > 0.04) {
        ctx.save()
        ctx.beginPath()
        ctx.ellipse(cx, cy, rx, 0.0128 * H, 0, 0, Math.PI * 2)
        ctx.clip()

        // Upper lid descending clip rect
        ctx.beginPath()
        ctx.rect(cx - rx * 1.25, yLid, rx * 2.5, (yBot + 0.01 * H) - yLid)
        ctx.clip()

        // Vivid yet natural anime iris gaze tracking (scaled cleanly inside sclera width)
        const gx = gazeX * 0.0112 * W
        const gy = gazeY * 0.0060 * H
        const iw = 0.0835 * W
        const ih = 0.0625 * H
        ctx.drawImage(irisImg, cx - iw * 0.5 + gx, cy - ih * 0.5 + gy, iw, ih)
        ctx.restore()
      }

      // 2. Eyelid closing skin curtain (strictly hides upper sclera as lid descends)
      const closeAmt = 1.0 - clamp(openVal, 0, 1)
      if (closeAmt > 0.03) {
        ctx.save()
        ctx.beginPath()
        ctx.ellipse(cx, cy, rx * 1.04, 0.0145 * H, 0, 0, Math.PI * 2)
        ctx.clip()
        ctx.fillStyle = '#fcefe6'
        ctx.fillRect(cx - rx * 1.2, yTopOpen - 0.008 * H, rx * 2.4, (yLid + 0.0018 * H) - (yTopOpen - 0.008 * H))
        ctx.restore()
      }

      // 3. Real painted upper eyelash riding smoothly along yLid!
      const lw = 0.111 * W
      const lh = 0.046 * H
      const lashDrop = yLid - yTopOpen
      ctx.save()
      ctx.translate(cx, 0.211 * H + lashDrop)
      // Gentle downward curve compression when closing
      ctx.scale(1.0, lerp(0.86, 1.0, clamp(openVal, 0, 1)))
      ctx.drawImage(lashImg, -lw * 0.5, -lh * 0.5, lw, lh)
      ctx.restore()
    }

    // ---------- 60fps Hierarchical Live2D Render Loop ----------
    let lastTs = performance.now()
    const loop = now => {
      requestAnimationFrame(loop)
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000))
      lastTs = now
      if (st.hidden || !allReady) return

      st.t += dt
      const t = st.t

      // 1. Asymmetric organic breathing (3.9s cycle: slightly quicker inhale, relaxed exhale)
      const bp = (t / 3.9) % 1.0
      const breath = bp < 0.42
        ? Math.sin((bp / 0.42) * Math.PI * 0.5)
        : Math.cos(((bp - 0.42) / 0.58) * Math.PI * 0.5)

      // 2. Periodic lively idle micro-actions when user hasn't clicked for a while
      if (st.motion === 'none') {
        st.nextIdleAct -= dt
        if (st.nextIdleAct <= 0) {
          st.nextIdleAct = 9.0 + Math.random() * 7.0
          const r = Math.random()
          if (r < 0.35) startMotion('wink', false)
          else if (r < 0.72) startMotion('curious', false)
          else startMotion('wave', false)
        }
      }

      // 3. Natural blinking (suppressed cleanly during wink/headpat)
      let autoOpenL = 1.0
      let autoOpenR = 1.0
      if (st.motion !== 'wink' && st.motion !== 'headpat') {
        if (st.blinkTime < 0) {
          st.nextBlink -= dt
          if (st.nextBlink <= 0) st.blinkTime = 0
        } else {
          st.blinkTime += dt
          const ol = evalBlinkOpen(st.blinkTime)
          const or = evalBlinkOpen(Math.max(0, st.blinkTime - 0.015))
          if (ol < 0 && or < 0) {
            st.blinkTime = -1
            st.nextBlink = Math.random() < 0.2 ? 0.19 : (2.6 + Math.random() * 3.2)
          } else {
            autoOpenL = ol < 0 ? 1.0 : ol
            autoOpenR = or < 0 ? 1.0 : or
          }
        }
      }

      // 4. Periodic natural feline ear micro-flick
      st.nextEarFlick -= dt
      if (st.nextEarFlick <= 0) {
        st.nextEarFlick = 4.2 + Math.random() * 4.5
        if (Math.random() < 0.5) sp.earL.impulse(-3.2)
        else sp.earR.impulse(-3.2)
      }

      // 5. Base cursor-tracking targets (vivid & immediate!)
      const activeCursor = (now - st.lastMouseAt) < 5500
      const idleLookX = Math.sin(t * 0.68) * 0.55 + Math.sin(t * 0.29) * 0.25
      const idleLookY = Math.sin(t * 0.51) * 0.35

      let targetAngleX = activeCursor ? st.mouseNX : idleLookX * 0.75
      let targetAngleY = activeCursor ? st.mouseNY : idleLookY * 0.65
      let targetAngleZ = targetAngleX * 0.55 + Math.sin(t * 0.85) * 0.12
      let targetGazeX = activeCursor ? st.mouseNX : idleLookX
      let targetGazeY = activeCursor ? st.mouseNY : idleLookY
      let targetArmL = Math.sin(t * 1.45) * 0.045 + breath * 0.03
      let targetArmR = -Math.sin(t * 1.45 + 0.5) * 0.045 - breath * 0.03
      let targetEarDroop = 0
      let targetBlush = 0.08
      let openL = autoOpenL
      let openR = autoOpenR

      // 6. Choreographed motion overrides (smooth bezier envelopes!)
      if (st.motion !== 'none') {
        st.motionT += dt
        const p = clamp(st.motionT / Math.max(0.01, st.motionDur), 0, 1)
        const env = Math.sin(p * Math.PI) // smooth 0 -> 1 -> 0

        if (st.motion === 'wave') {
          // Independent right arm lifts & waves happily!
          const lift = Math.sin(Math.min(1, p / 0.22) * Math.PI * 0.5) * (p > 0.78 ? Math.cos(((p - 0.78) / 0.22) * Math.PI * 0.5) : 1)
          const waveOsc = Math.sin(st.motionT * 11.5) * 0.11 * lift
          targetArmR = -0.24 * lift + waveOsc
          targetArmL = 0.08 * lift
          targetAngleZ = 0.45 * env
          targetAngleX = lerp(targetAngleX, 0.25, env * 0.5)
          targetBlush = 0.35 * env
        } else if (st.motion === 'wink') {
          // Crisp single-eye Wink using REAL painted left eyelash!
          const wClose = p < 0.18
            ? p / 0.18
            : p < 0.72
              ? 1.0
              : 1.0 - (p - 0.72) / 0.28
          openL = 1.0 - wClose
          openR = 1.0
          targetAngleZ = -0.52 * env
          targetArmR = -0.14 * env
          targetBlush = 0.42 * env
        } else if (st.motion === 'curious') {
          // Playful head tilt looking closely at viewer
          targetAngleZ = 0.85 * env
          targetAngleY = -0.25 * env
          targetArmL = 0.07 * env
          targetArmR = -0.07 * env
        } else if (st.motion === 'headpat') {
          // Content real-eyelash closed eyes + soft ear fold + warm nuzzle sway!
          const close = p < 0.15 ? p / 0.15 : p < 0.80 ? 1.0 : 1.0 - (p - 0.80) / 0.20
          openL = 1.0 - close * 0.92
          openR = 1.0 - close * 0.92
          targetEarDroop = close
          targetBlush = 0.82 * env
          targetAngleZ = Math.sin(st.motionT * 4.5) * 0.42 * close
          targetAngleY = 0.28 * close
        }

        if (st.motionT >= st.motionDur) {
          st.motion = 'none'
        }
      }

      // Apply targets to springs
      sp.angleX.target = targetAngleX
      sp.angleY.target = targetAngleY
      sp.angleZ.target = targetAngleZ
      sp.bodyX.target = targetAngleX * 0.42 + Math.sin(t * 0.9) * 0.15
      sp.bodyZ.target = targetAngleZ * 0.38
      sp.bodyHop.target = 0
      sp.eyeBallX.target = targetGazeX
      sp.eyeBallY.target = targetGazeY
      sp.armL.target = targetArmL
      sp.armR.target = targetArmR
      sp.earDroop.target = targetEarDroop
      sp.blush.target = targetBlush
      sp.earL.target = Math.sin(t * 1.4) * 0.035 + targetAngleZ * 0.06
      sp.earR.target = Math.sin(t * 1.4 + 0.8) * 0.035 - targetAngleZ * 0.06
      sp.ahoge.target = -sp.angleZ.x * 0.26 + Math.sin(t * 2.4) * 0.065
      sp.hairLag.target = -sp.angleX.v * 0.16 - sp.angleZ.x * 0.35

      // Step springs
      const ax = sp.angleX.step(dt)
      const ay = sp.angleY.step(dt)
      const az = sp.angleZ.step(dt)
      const bx = sp.bodyX.step(dt)
      const bz = sp.bodyZ.step(dt)
      const hop = sp.bodyHop.step(dt)
      const gx = sp.eyeBallX.step(dt)
      const gy = sp.eyeBallY.step(dt)
      const eL = sp.earL.step(dt)
      const eR = sp.earR.step(dt)
      const eDroop = sp.earDroop.step(dt)
      const aho = sp.ahoge.step(dt)
      const hLag = sp.hairLag.step(dt)
      const armL = sp.armL.step(dt)
      const armR = sp.armR.step(dt)
      const blush = sp.blush.step(dt)

      st.eyeLOpen = openL
      st.eyeROpen = openR
      st.tailExcited = lerp(st.tailExcited, 0, dt * 1.4)
      st.tailPhase += dt * (2.4 + st.tailExcited * 3.8)
      st.starPulse = Math.max(0, st.starPulse - dt * 1.5)

      // ---------- Hierarchical Multi-Layer Render ----------
      const W = dims.w
      const H = dims.h
      ctx.clearRect(0, 0, W, H)

      const breathShiftY = -breath * 0.0055 * H
      const breathScaleX = 1.0 + breath * 0.008
      const breathScaleY = 1.0 + breath * 0.006

      ctx.save()
      // Root body lean pivoted cleanly at feet/lower legs (feet stay planted!)
      ctx.translate(W * 0.505 + bx * W * 0.012, H * 0.94 + hop * H * 0.012)
      ctx.rotate(bz * 0.055)
      ctx.translate(-W * 0.505, -H * 0.94)

      // [Layer 1] Fluffy Blue-to-Pink Cat Tail (behind legs, zero leg distortion!)
      {
        const px = 0.415 * W, py = 0.815 * H
        const tailRot = Math.sin(st.tailPhase) * (0.14 + st.tailExcited * 0.14)
        ctx.save()
        ctx.translate(px, py)
        ctx.rotate(tailRot)
        ctx.drawImage(imgs.tail, -px, -py, W, H)
        ctx.restore()
      }

      // [Layer 2] Flowing Wavy Back Hair (OPPOSITE-DIRECTION 2.5D head parallax + pendulum lag!)
      {
        const px = 0.505 * W, py = 0.250 * H
        const hairRot = hLag * 0.085 + Math.sin(t * 1.85) * 0.022
        const counterX = -ax * W * 0.020
        ctx.save()
        ctx.translate(px + counterX, py + breathShiftY * 0.7)
        ctx.rotate(hairRot)
        ctx.scale(1.0 + Math.sin(t * 1.6) * 0.012, 1.0)
        ctx.drawImage(imgs.back_hair, -px, -py, W, H)
        ctx.restore()
      }

      // [Layer 3] Body & Outfit (with breathing chest volume)
      {
        const cx = 0.505 * W, cy = 0.50 * H
        ctx.save()
        ctx.translate(cx, cy + breathShiftY * 0.5)
        ctx.scale(breathScaleX, breathScaleY)
        ctx.drawImage(imgs.body, -cx, -cy, W, H)
        ctx.restore()
      }

      // [Layer 4] Independent Left Arm + Flared Sleeve (shoulder pivot)
      {
        const sx = 0.402 * W, sy = 0.345 * H
        ctx.save()
        ctx.translate(sx, sy + breathShiftY)
        ctx.rotate(armL)
        ctx.drawImage(imgs.arm_l, -sx, -sy, W, H)
        ctx.restore()
      }

      // [Layer 5] Independent Right Arm + Flared Sleeve (shoulder pivot -> smooth waving!)
      {
        const sx = 0.606 * W, sy = 0.345 * H
        ctx.save()
        ctx.translate(sx, sy + breathShiftY)
        ctx.rotate(armR)
        ctx.drawImage(imgs.arm_r, -sx, -sy, W, H)
        ctx.restore()
      }

      // [Layer 6] 2.5D Head Container (pivoted cleanly at neck!)
      {
        const nx = 0.506 * W, ny = 0.282 * H
        ctx.save()
        ctx.translate(nx + ax * W * 0.017, ny + ay * H * 0.010 + breathShiftY)
        ctx.rotate(az * 0.165)
        // Subtle 2.5D perspective squeeze when turning head sideways
        ctx.scale(1.0 - Math.abs(ax) * 0.025, 1.0)
        ctx.translate(-nx, -ny)

        // [6a] Independent Left Cat Ear
        {
          const ex = 0.422 * W, ey = 0.132 * H
          ctx.save()
          ctx.translate(ex, ey + eDroop * H * 0.008)
          ctx.rotate(eL - eDroop * 0.24)
          ctx.drawImage(imgs.ear_l, -ex, -ey, W, H)
          ctx.restore()
        }

        // [6b] Independent Right Cat Ear
        {
          const ex = 0.588 * W, ey = 0.132 * H
          ctx.save()
          ctx.translate(ex, ey + eDroop * H * 0.008)
          ctx.rotate(-eR + eDroop * 0.24)
          ctx.drawImage(imgs.ear_r, -ex, -ey, W, H)
          ctx.restore()
        }

        // [6c] Independent Curved Ahoge
        {
          const axp = 0.500 * W, ayp = 0.104 * H
          ctx.save()
          ctx.translate(axp, ayp)
          ctx.rotate(aho)
          ctx.drawImage(imgs.ahoge, -axp, -ayp, W, H)
          ctx.restore()
        }

        // [6d] Head Base (face + bangs + side buns + star hairclip + clean white sclera)
        ctx.drawImage(imgs.head_sclera, 0, 0, W, H)

        // [6e] True Live2D Clipped Eyes (Ruby-left & Amber-right irises + real painted eyelashes!)
        drawClippedEye('l', 0.464, 0.221, st.eyeLOpen, gx, gy, W, H)
        drawClippedEye('r', 0.550, 0.221, st.eyeROpen, gx, gy, W, H)

        // [6f] Soft translucent cheek blush on headpat / wink
        if (blush > 0.05) {
          for (const [bu, bv] of [[0.448, 0.241], [0.562, 0.241]]) {
            const bxC = bu * W, byC = bv * H
            const g = ctx.createRadialGradient(bxC, byC, 1, bxC, byC, W * 0.044)
            g.addColorStop(0, `rgba(255, 130, 168, ${(blush * 0.48).toFixed(3)})`)
            g.addColorStop(1, 'rgba(255, 130, 168, 0)')
            ctx.fillStyle = g
            ctx.beginPath()
            ctx.ellipse(bxC, byC, W * 0.044, H * 0.015, 0, 0, Math.PI * 2)
            ctx.fill()
          }
        }

        ctx.restore() // end Head Container
      }

      ctx.restore() // end Root Body

      // [Layer 7] Floating Iridescent Gemini Four-Pointed Stars flanking her shoulders
      const pulse = 1.0 + st.starPulse * 0.28
      const sLX = W * (0.145 + ax * 0.018)
      const sLY = H * (0.235 + Math.sin(t * 2.0) * 0.016)
      const sRX = W * (0.855 + ax * 0.018)
      const sRY = H * (0.195 + Math.cos(t * 2.0 + 0.7) * 0.016)
      drawGeminiStar(ctx, sLX, sLY, (11.5 + Math.sin(t * 2.8) * 1.2) * pulse, Math.sin(t * 1.1) * 0.16, 0.92)
      drawGeminiStar(ctx, sRX, sRY, (12.8 + Math.cos(t * 2.6) * 1.2) * pulse, -Math.sin(t * 1.1) * 0.16, 0.94)
      drawGeminiStar(ctx, sLX + 13, sLY - 15, 3.8, t * 0.9, 0.55 + 0.35 * Math.sin(t * 3.8))
      drawGeminiStar(ctx, sRX - 14, sRY + 16, 4.2, -t * 0.9, 0.55 + 0.35 * Math.cos(t * 3.4))

      // Soft interactive hearts / stardust particles
      for (const p of st.particles) {
        p.x += p.vx * dt
        p.y += p.vy * dt
        p.vy += 26 * dt
        p.life -= dt * 1.2
        if (p.life <= 0) continue
        if (p.kind === 'heart') {
          ctx.save()
          ctx.globalAlpha = clamp(p.life, 0, 1) * 0.88
          ctx.fillStyle = '#f472b6'
          ctx.font = `${Math.round(p.size * 2)}px sans-serif`
          ctx.fillText('♥', p.x, p.y)
          ctx.restore()
        } else {
          drawGeminiStar(ctx, p.x, p.y, p.size, p.life * 3.0, clamp(p.life, 0, 1))
        }
      }
      st.particles = st.particles.filter(p => p.life > 0)
    }

    requestAnimationFrame(loop)
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mountGeminiLive2D)
  } else {
    mountGeminiLive2D()
  }
})()
