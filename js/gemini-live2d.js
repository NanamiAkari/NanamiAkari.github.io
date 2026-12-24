(() => {
  if (window.__geminiLive2DLoaded) return
  window.__geminiLive2DLoaded = true

  const VIEWS = [
    { id: 'front', label: '正面', url: '/img/gemini-l2d-front.png' },
    { id: 'side',  label: '侧面', url: '/img/gemini-l2d-side.png'  },
    { id: 'back',  label: '背面', url: '/img/gemini-l2d-back.png'  },
  ]

  // Exact normalized landmarks measured from official 3-view full-body front sprite (540x780)
  const LM = {
    headPivotX: 0.510, headPivotY: 0.205,
    earLX: 0.445, earLY: 0.088,
    earRX: 0.568, earRY: 0.088,
    ahogeX: 0.505, ahogeY: 0.056,
    eyeLX: 0.478, eyeLY: 0.151,
    eyeRX: 0.548, eyeRY: 0.151,
    blushLX: 0.464, blushLY: 0.168,
    blushRX: 0.560, blushRY: 0.168,
  }

  const LINES = {
    greet: [
      '你好呀，我是 Gemini 猫猫 ✦',
      '欢迎来到 PJSK AUTO 实验站喵♪',
    ],
    headpat: [
      '喵呜…摸头很舒服的说 ✦',
      '呼噜呼噜…算力悄悄 +10% 了喵♪',
      '你说的太对了喵～',
    ],
    ear: [
      '呀，猫耳很敏感的喵…',
      '耳朵痒痒的，别老戳啦喵♪',
    ],
    tail: [
      '尾巴不能乱抓哦喵！',
      '星空尾巴要保持优雅摆动才行 ✦',
    ],
    turn: {
      front: '转回正面啦 ✦',
      side:  '看看侧面的星空尾巴和发卡喵♪',
      back:  '背面还有蝴蝶结和渐变大尾巴哦 ✦',
    },
    tap: [
      'Lv.38 APPEND 谱面今天也很有精神呢 ✦',
      '记得从游戏本体启动，别经 PlayCover 点开哦喵♪',
      '点右侧「🔄」可以看我的正面 / 侧面 / 背面三视图哦 ✦',
      '悬停我身边可以摸头、转身或暂时收起喵～',
    ],
  }

  const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v)
  const lerp = (a, b, t) => a + (b - a) * t
  const smoothstep = (e0, e1, x) => {
    const t = clamp((x - e0) / (e1 - e0), 0, 1)
    return t * t * (3 - 2 * t)
  }
  const gauss2 = (dx, dy, sx, sy) => Math.exp(-(dx * dx) / (2 * sx * sx) - (dy * dy) / (2 * sy * sy))

  class Spring {
    constructor(stiffness = 75, damping = 14, initial = 0) {
      this.k = stiffness
      this.d = damping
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

  // ---------- Classic Restrained Live2D ArtMesh Deformation ----------
  // Follows Live2D Cubism principles: gentle 4s breathing, subtle damped head turn,
  // 2-segment hair/ribbon/tail pendulum, and rock-solid planted legs/shoes.
  function computeDeform(u, v, s, viewId) {
    let x = u
    let y = v

    // 1. Natural breathing (ParamBreath: gentle upper-body rise + ribcage volume)
    // Strictly fades to 0 below hips (v > 0.62) so legs & platform shoes stay 100% planted!
    const upperMask = smoothstep(0.64, 0.24, v)
    const chestW = gauss2(u - 0.51, v - 0.30, 0.16, 0.12)
    y -= s.breath * 0.0042 * upperMask
    x += (u - 0.51) * s.breath * 0.0065 * chestW
    y += (v - 0.30) * s.breath * 0.0055 * chestW

    // Gentle organic postural sway (upper torso leans subtly, feet stay planted)
    const swayMask = smoothstep(0.76, 0.20, v)
    x += s.bodyX * 0.0075 * swayMask

    if (viewId === 'front') {
      // 2. Left & right cat ears (subtle independent micro-twitch & gentle headpat droop)
      const earLW = gauss2(u - 0.422, v - 0.068, 0.044, 0.038) * smoothstep(0.108, 0.080, v)
      if (earLW > 0.001) {
        const dx = x - LM.earLX
        const dy = y - LM.earLY
        const ang = (s.earL - s.earDroop * 0.18) * earLW
        const ca = Math.cos(ang), sa = Math.sin(ang)
        x = LM.earLX + dx * ca - dy * sa
        y = LM.earLY + dx * sa + dy * ca + s.earDroop * 0.006 * earLW
      }

      const earRW = gauss2(u - 0.594, v - 0.068, 0.044, 0.038) * smoothstep(0.108, 0.080, v)
      if (earRW > 0.001) {
        const dx = x - LM.earRX
        const dy = y - LM.earRY
        const ang = (-s.earR + s.earDroop * 0.18) * earRW
        const ca = Math.cos(ang), sa = Math.sin(ang)
        x = LM.earRX + dx * ca - dy * sa
        y = LM.earRY + dx * sa + dy * ca + s.earDroop * 0.006 * earRW
      }

      // 3. Curved ahoge spring follow-through
      const ahogeW = gauss2(u - 0.514, v - 0.036, 0.036, 0.028) * smoothstep(0.068, 0.048, v)
      if (ahogeW > 0.001) {
        const dx = x - LM.ahogeX
        const dy = y - LM.ahogeY
        const ang = s.ahoge * ahogeW
        const ca = Math.cos(ang), sa = Math.sin(ang)
        x = LM.ahogeX + dx * ca - dy * sa
        y = LM.ahogeY + dx * sa + dy * ca
      }

      // 4. Restrained 2.5D Head Turn & Tilt (ParamAngleX / Y / Z)
      const headMask = smoothstep(0.215, 0.175, v) * smoothstep(0.28, 0.38, u) * smoothstep(0.74, 0.64, u)
        + smoothstep(0.185, 0.125, v) * (1 - smoothstep(0.28, 0.38, u) * smoothstep(0.74, 0.64, u)) * 0.55
      const hm = clamp(headMask, 0, 1)
      if (hm > 0.001) {
        const dx = x - LM.headPivotX
        const dy = y - LM.headPivotY
        const ang = s.headZ * hm
        const ca = Math.cos(ang), sa = Math.sin(ang)
        x = LM.headPivotX + dx * ca - dy * sa
        y = LM.headPivotY + dx * sa + dy * ca

        // Subtle Live2D 2.5D face parallax (inner features shift softly more than hair outline)
        const faceCore = gauss2(u - 0.512, v - 0.154, 0.092, 0.055)
        x += s.headX * (0.0075 * hm + 0.0065 * faceCore)
        y += s.headY * (0.0055 * hm + 0.0048 * faceCore)
      }

      // 5. Voluminous wavy flowing hair (2-segment damped pendulum — gentle 12~18% sway)
      const hairLW = smoothstep(0.39, 0.21, u) * smoothstep(0.15, 0.28, v) * smoothstep(0.58, 0.44, v)
      const hairRW = smoothstep(0.62, 0.80, u) * smoothstep(0.15, 0.28, v) * smoothstep(0.58, 0.44, v)
      const waveL = Math.sin(s.t * 1.65 - v * 5.2) * 0.0065
      const waveR = Math.sin(s.t * 1.65 - v * 5.2 + 0.9) * 0.0065
      x += (waveL + s.hairLag * 0.015) * hairLW
      x += (waveR + s.hairLag * 0.015) * hairRW

      // 6. Subtle sleeve-hem breathing drift (keeps arms 100% natural, zero rubber twist!)
      const cuffL = gauss2(u - 0.25, v - 0.46, 0.09, 0.08)
      const cuffR = gauss2(u - 0.76, v - 0.46, 0.09, 0.08)
      y -= s.breath * 0.003 * (cuffL + cuffR)
      x += s.hairLag * 0.005 * (cuffL + cuffR)

      // 7. Starry coattails & star tassels gentle pendulum
      const coatLW = smoothstep(0.37, 0.21, u) * smoothstep(0.54, 0.67, v) * smoothstep(0.80, 0.72, v)
      const coatRW = smoothstep(0.64, 0.80, u) * smoothstep(0.54, 0.67, v) * smoothstep(0.80, 0.72, v)
      x += (Math.sin(s.t * 1.55 + 0.4) * 0.009 + s.hairLag * 0.014) * coatLW
      x += (Math.sin(s.t * 1.55 + 1.3) * 0.009 + s.hairLag * 0.014) * coatRW

      // 8. Fluffy blue-to-pink cat tail (strictly masked to u < 0.405 so right calf NEVER bends!)
      const tailW = smoothstep(0.415, 0.365, u) * smoothstep(0.18, 0.27, u) * smoothstep(0.63, 0.71, v) * smoothstep(0.90, 0.83, v)
      if (tailW > 0.001) {
        const dist = clamp((v - 0.65) / 0.22, 0, 1)
        const tw = Math.sin(s.tailPhase - dist * 2.1) * (0.015 + s.tailExcited * 0.012) * dist
        x += tw * tailW
        y -= Math.abs(tw) * 0.22 * tailW
      }
    } else if (viewId === 'side') {
      // Side profile: gentle head nod, long back hair sway & prominent tail wave
      const headM = smoothstep(0.21, 0.16, v) * smoothstep(0.28, 0.38, u) * smoothstep(0.68, 0.56, u)
      if (headM > 0.001) {
        const dx = x - 0.47, dy = y - 0.20
        const ang = (s.headZ * 0.6 + s.headY * 0.04) * headM
        const ca = Math.cos(ang), sa = Math.sin(ang)
        x = 0.47 + dx * ca - dy * sa
        y = 0.20 + dx * sa + dy * ca
      }
      const backHair = smoothstep(0.48, 0.66, u) * smoothstep(0.16, 0.32, v) * smoothstep(0.62, 0.48, v)
      x += (Math.sin(s.t * 1.65 - v * 5.0) * 0.0085 + s.hairLag * 0.012) * backHair

      const sideTail = smoothstep(0.50, 0.62, u) * smoothstep(0.54, 0.64, v) * smoothstep(0.89, 0.80, v)
      if (sideTail > 0.001) {
        const dist = clamp((v - 0.56) / 0.28, 0, 1)
        x += Math.sin(s.tailPhase - dist * 2.2) * (0.016 + s.tailExcited * 0.012) * dist * sideTail
      }
    } else {
      // Back view: gentle head tilt, flowing back hair & prominent central blue-pink tail wag
      const headM = smoothstep(0.20, 0.14, v)
      if (headM > 0.001) {
        const dx = x - 0.50, dy = y - 0.20
        const ang = s.headZ * 0.65 * headM
        const ca = Math.cos(ang), sa = Math.sin(ang)
        x = 0.50 + dx * ca - dy * sa
        y = 0.20 + dx * sa + dy * ca
      }
      const hairBack = smoothstep(0.16, 0.30, v) * smoothstep(0.54, 0.40, v) * (1 - gauss2(u - 0.50, v - 0.34, 0.14, 0.12) * 0.6)
      x += (Math.sin(s.t * 1.6 - v * 5.0) * 0.0075 + s.hairLag * 0.013) * hairBack

      const backTail = smoothstep(0.38, 0.47, u) * smoothstep(0.82, 0.66, u) * smoothstep(0.52, 0.62, v) * smoothstep(0.90, 0.80, v)
      if (backTail > 0.001) {
        const dist = clamp((v - 0.54) / 0.30, 0, 1)
        x += Math.sin(s.tailPhase - dist * 2.1) * (0.018 + s.tailExcited * 0.014) * dist * backTail
      }
    }

    return [x, y]
  }

  // ---------- WebGL ArtMesh Renderer with True Painted-Eyelash Shader Blink ----------
  class Live2DRenderer {
    constructor(canvas) {
      this.canvas = canvas
      this.cols = 38
      this.rows = 54
      this.gl = canvas.getContext('webgl', {
        alpha: true,
        premultipliedAlpha: true,
        antialias: true,
        preserveDrawingBuffer: true,
      })
      this.ready = false
      this.textures = {}
      this.images = {}

      const n = (this.cols + 1) * (this.rows + 1)
      this.uvs = new Float32Array(n * 2)
      this.pos = new Float32Array(n * 2)
      const idx = []
      let p = 0
      for (let j = 0; j <= this.rows; j++) {
        const v = j / this.rows
        for (let i = 0; i <= this.cols; i++) {
          this.uvs[p] = i / this.cols
          this.uvs[p + 1] = v
          p += 2
        }
      }
      for (let j = 0; j < this.rows; j++) {
        for (let i = 0; i < this.cols; i++) {
          const a = j * (this.cols + 1) + i
          const b = a + 1
          const c = a + (this.cols + 1)
          const d = c + 1
          idx.push(a, b, c, b, d, c)
        }
      }
      this.indices = new Uint16Array(idx)
      this.indexCount = this.indices.length
      if (this.gl) this._initGL()
    }

    _initGL() {
      const gl = this.gl
      const vsSrc = `
        attribute vec2 aPos;
        attribute vec2 aUv;
        varying vec2 vUv;
        void main() {
          vUv = aUv;
          gl_Position = vec4(aPos.x * 2.0 - 1.0, 1.0 - aPos.y * 2.0, 0.0, 1.0);
        }
      `
      // Pure pixel-authentic eye rigging in GLSL:
      // - Smooth subtle iris gaze inside exact eye sockets
      // - Real painted upper-eyelash descent for natural anime blink (ZERO synthetic shapes!)
      // - Subtle eyebrow micro-dip during blink (per Live2D Cubism standard)
      const fsSrc = `
        precision mediump float;
        uniform sampler2D uTex;
        uniform int uView;
        uniform vec2 uGaze;
        uniform float uBlinkL;
        uniform float uBlinkR;
        varying vec2 vUv;

        vec2 applyEye(vec2 uv, vec2 center, float rx, float yTop, float yBot, float blink, vec2 gaze) {
          float dx = (uv.x - center.x) / rx;
          float hx = exp(-dx * dx * 1.85);

          // 1. Subtle eyebrow dip right above eye during blink
          if (blink > 0.01 && uv.y > yTop - 0.022 && uv.y < yTop - 0.002) {
            float bw = exp(-dx * dx * 1.4) * smoothstep(yTop - 0.022, yTop - 0.010, uv.y) * smoothstep(yTop - 0.002, yTop - 0.009, uv.y);
            uv.y -= blink * 0.0022 * bw;
          }

          // 2. Subtle localized iris gaze inside open portion of eye
          vec2 gd = vec2((uv.x - center.x) / (rx * 0.72), (uv.y - center.y) / ((yBot - yTop) * 0.55));
          float gw = exp(-dot(gd, gd) * 2.6) * (1.0 - blink * 0.85);
          uv -= gaze * gw;

          // 3. True Live2D painted upper-eyelash vertical lid closure
          if (blink > 0.01 && hx > 0.04) {
            float lidDrop = blink * (yBot - yTop - 0.0015) * hx;
            // Gentle downward smile-arc at eye center when closing
            float arch = blink * 0.0016 * hx;
            float yLid = yTop + lidDrop + arch;
            float ySkinTop = yTop - 0.0075;

            if (uv.y >= ySkinTop && uv.y <= yBot + 0.003) {
              if (uv.y < yLid) {
                // Stretch real painted upper-eyelid skin & bangs cleanly down to yLid
                float t = clamp((uv.y - ySkinTop) / max(0.0005, yLid - ySkinTop), 0.0, 1.0);
                uv.y = mix(ySkinTop, yTop + 0.0022, t);
              } else {
                // Compress remaining visible painted eyelash + iris cleanly between yLid and yBot
                float t = clamp((uv.y - yLid) / max(0.0005, (yBot + 0.003) - yLid), 0.0, 1.0);
                uv.y = mix(yTop + 0.0022, yBot + 0.003, t);
              }
            }
          }
          return uv;
        }

        void main() {
          vec2 uv = vUv;
          if (uView == 0) {
            // Front view: exact left (ruby) & right (amber) heterochromia eyes
            uv = applyEye(uv, vec2(0.478, 0.151), 0.025, 0.141, 0.160, uBlinkL, uGaze);
            uv = applyEye(uv, vec2(0.548, 0.151), 0.025, 0.141, 0.160, uBlinkR, uGaze);
          } else if (uView == 1) {
            // Side view: profile amber eye
            uv = applyEye(uv, vec2(0.453, 0.144), 0.016, 0.136, 0.152, uBlinkL, uGaze * 0.5);
          }
          vec4 col = texture2D(uTex, uv);
          gl_FragColor = vec4(col.rgb * col.a, col.a);
        }
      `
      const compile = (type, src) => {
        const sh = gl.createShader(type)
        gl.shaderSource(sh, src)
        gl.compileShader(sh)
        return sh
      }
      const prog = gl.createProgram()
      gl.attachShader(prog, compile(gl.VERTEX_SHADER, vsSrc))
      gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, fsSrc))
      gl.linkProgram(prog)
      this.prog = prog
      gl.useProgram(prog)

      this.aPos = gl.getAttribLocation(prog, 'aPos')
      this.aUv = gl.getAttribLocation(prog, 'aUv')
      this.uView = gl.getUniformLocation(prog, 'uView')
      this.uGaze = gl.getUniformLocation(prog, 'uGaze')
      this.uBlinkL = gl.getUniformLocation(prog, 'uBlinkL')
      this.uBlinkR = gl.getUniformLocation(prog, 'uBlinkR')

      this.posBuf = gl.createBuffer()
      this.uvBuf = gl.createBuffer()
      gl.bindBuffer(gl.ARRAY_BUFFER, this.uvBuf)
      gl.bufferData(gl.ARRAY_BUFFER, this.uvs, gl.STATIC_DRAW)

      this.idxBuf = gl.createBuffer()
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.idxBuf)
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, this.indices, gl.STATIC_DRAW)

      gl.enable(gl.BLEND)
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
      this.ready = true
    }

    loadView(view, onLoad) {
      const img = new Image()
      img.crossOrigin = 'anonymous'
      img.onload = () => {
        this.images[view.id] = img
        if (this.gl && this.ready) {
          const gl = this.gl
          const tex = gl.createTexture()
          gl.bindTexture(gl.TEXTURE_2D, tex)
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img)
          this.textures[view.id] = tex
        }
        if (onLoad) onLoad()
      }
      img.src = view.url
    }

    render(state, viewId) {
      const img = this.images[viewId]
      if (!img) return
      if (!this.gl || !this.ready || !this.textures[viewId]) {
        const ctx = this.canvas.getContext('2d')
        if (!ctx) return
        ctx.clearRect(0, 0, this.canvas.width, this.canvas.height)
        ctx.drawImage(img, 0, 0, this.canvas.width, this.canvas.height)
        return
      }

      const gl = this.gl
      gl.viewport(0, 0, this.canvas.width, this.canvas.height)
      gl.clearColor(0, 0, 0, 0)
      gl.clear(gl.COLOR_BUFFER_BIT)

      let p = 0
      for (let j = 0; j <= this.rows; j++) {
        const v = j / this.rows
        for (let i = 0; i <= this.cols; i++) {
          const [dx, dy] = computeDeform(i / this.cols, v, state, viewId)
          this.pos[p] = dx
          this.pos[p + 1] = dy
          p += 2
        }
      }

      gl.useProgram(this.prog)
      gl.bindBuffer(gl.ARRAY_BUFFER, this.posBuf)
      gl.bufferData(gl.ARRAY_BUFFER, this.pos, gl.DYNAMIC_DRAW)
      gl.enableVertexAttribArray(this.aPos)
      gl.vertexAttribPointer(this.aPos, 2, gl.FLOAT, false, 0, 0)

      gl.bindBuffer(gl.ARRAY_BUFFER, this.uvBuf)
      gl.enableVertexAttribArray(this.aUv)
      gl.vertexAttribPointer(this.aUv, 2, gl.FLOAT, false, 0, 0)

      const viewIdx = viewId === 'front' ? 0 : viewId === 'side' ? 1 : 2
      gl.uniform1i(this.uView, viewIdx)
      gl.uniform2f(this.uGaze, state.gazeX * 0.0042, state.gazeY * 0.0028)
      gl.uniform1f(this.uBlinkL, state.blinkL)
      gl.uniform1f(this.uBlinkR, state.blinkR)

      gl.activeTexture(gl.TEXTURE0)
      gl.bindTexture(gl.TEXTURE_2D, this.textures[viewId])
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.idxBuf)
      gl.drawElements(gl.TRIANGLES, this.indexCount, gl.UNSIGNED_SHORT, 0)
    }
  }

  function drawSubtleStar(ctx, x, y, r, rot, alpha) {
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(rot)
    ctx.globalAlpha = alpha
    const grad = ctx.createLinearGradient(-r, -r, r, r)
    grad.addColorStop(0, '#7dd3fc')
    grad.addColorStop(0.5, '#a78bfa')
    grad.addColorStop(1, '#f9a8d4')
    ctx.beginPath()
    const inner = r * 0.28
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4
      const rad = i % 2 === 0 ? r : inner
      const px = Math.cos(a) * rad
      const py = Math.sin(a) * rad
      if (i === 0) ctx.moveTo(px, py)
      else ctx.lineTo(px, py)
    }
    ctx.closePath()
    ctx.fillStyle = grad
    ctx.fill()
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'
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
        <canvas class="gemini-l2d-canvas" id="geminiL2DMesh"></canvas>
        <canvas class="gemini-l2d-canvas gemini-l2d-overlay" id="geminiL2DOverlay"></canvas>
        <div class="gemini-l2d-tools" id="geminiL2DTools">
          <button type="button" class="gemini-l2d-btn" data-act="pat" title="摸摸头">✨</button>
          <button type="button" class="gemini-l2d-btn" data-act="turn" title="切换正面 / 侧面 / 背面">🔄</button>
          <button type="button" class="gemini-l2d-btn" data-act="hide" title="收起看板娘">✕</button>
        </div>
      </div>
      <button type="button" class="gemini-l2d-summon" id="geminiL2DSummon" hidden>✦ Gemini 猫猫</button>
    `
    document.body.appendChild(root)

    const stage = root.querySelector('#geminiL2DStage')
    const meshCanvas = root.querySelector('#geminiL2DMesh')
    const overlayCanvas = root.querySelector('#geminiL2DOverlay')
    const bubbleEl = root.querySelector('#geminiL2DBubble')
    const summonBtn = root.querySelector('#geminiL2DSummon')
    const octx = overlayCanvas.getContext('2d')

    const resize = () => {
      const rect = stage.getBoundingClientRect()
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      const w = Math.max(150, Math.round(rect.width || 215))
      const h = Math.max(210, Math.round(rect.height || 310))
      for (const c of [meshCanvas, overlayCanvas]) {
        c.width = Math.round(w * dpr)
        c.height = Math.round(h * dpr)
      }
      octx.setTransform(dpr, 0, 0, dpr, 0, 0)
      return { w, h }
    }
    let dims = resize()
    window.addEventListener('resize', () => { dims = resize() })

    const renderer = new Live2DRenderer(meshCanvas)

    // Smooth, heavily damped springs tuned to classic Live2D feel
    const sp = {
      headX: new Spring(55, 13, 0),
      headY: new Spring(55, 13, 0),
      headZ: new Spring(50, 12, 0),
      gazeX: new Spring(95, 16, 0),
      gazeY: new Spring(95, 16, 0),
      earL: new Spring(135, 12, 0),
      earR: new Spring(135, 12, 0),
      earDroop: new Spring(70, 12, 0),
      ahoge: new Spring(110, 9.5, 0),
      hairLag: new Spring(42, 9.0, 0),
      blush: new Spring(45, 11, 0),
    }

    const st = {
      t: 0,
      viewIdx: 0,
      hidden: false,
      mouseNX: 0,
      mouseNY: 0,
      lastMouseAt: 0,
      // Natural organic blink state (fast close -> tiny pause -> smooth ease-out open)
      nextBlink: 2.6,
      blinkTime: -1,
      blinkL: 0,
      blinkR: 0,
      nextEarFlick: 5.5,
      tailPhase: 0,
      tailExcited: 0,
      particles: [],
    }

    try {
      if (localStorage.getItem('gemini_l2d_hidden') === '1') {
        st.hidden = true
        stage.hidden = true
        summonBtn.hidden = false
      }
    } catch {}

    let bubbleTimer = null
    const speak = (text, ms = 3200) => {
      if (st.hidden) return
      bubbleEl.textContent = text
      bubbleEl.classList.add('show')
      clearTimeout(bubbleTimer)
      bubbleTimer = setTimeout(() => bubbleEl.classList.remove('show'), ms)
    }
    const pick = arr => arr[Math.floor(Math.random() * arr.length)]

    const spawnSoftParticles = (nx, ny, kind = 'star', count = 5) => {
      for (let i = 0; i < count; i++) {
        const ang = -Math.PI * 0.8 + (Math.PI * 0.6 * i) / Math.max(1, count - 1) + (Math.random() - 0.5) * 0.25
        const spd = 18 + Math.random() * 24
        st.particles.push({
          x: nx * dims.w,
          y: ny * dims.h,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 12,
          life: 1.0,
          size: 3.5 + Math.random() * 3,
          kind,
        })
      }
    }

    const doHeadpat = () => {
      sp.earDroop.target = 1.0
      sp.blush.target = 0.85
      sp.ahoge.impulse(2.8)
      st.blinkTime = 0 // gentle content blink
      spawnSoftParticles(0.51, 0.08, 'heart', 4)
      speak(pick(LINES.headpat), 3000)
      setTimeout(() => { sp.earDroop.target = 0 }, 1500)
      setTimeout(() => { sp.blush.target = 0 }, 2600)
    }

    window.addEventListener('pointermove', ev => {
      if (st.hidden) return
      const rect = stage.getBoundingClientRect()
      const cx = rect.left + rect.width * 0.5
      const cy = rect.top + rect.height * 0.16
      st.mouseNX = clamp((ev.clientX - cx) / (window.innerWidth * 0.48), -1, 1)
      st.mouseNY = clamp((ev.clientY - cy) / (window.innerHeight * 0.48), -1, 1)
      st.lastMouseAt = performance.now()
    }, { passive: true })

    overlayCanvas.addEventListener('click', ev => {
      const rect = overlayCanvas.getBoundingClientRect()
      const u = (ev.clientX - rect.left) / rect.width
      const v = (ev.clientY - rect.top) / rect.height
      const viewId = VIEWS[st.viewIdx].id

      if (viewId === 'front') {
        // Left / right ears
        if (v >= 0.03 && v <= 0.11 && u >= 0.36 && u <= 0.46) {
          sp.earL.impulse(-4.5)
          sp.headZ.impulse(-0.6)
          speak(pick(LINES.ear), 2600)
          return
        }
        if (v >= 0.03 && v <= 0.11 && u >= 0.55 && u <= 0.66) {
          sp.earR.impulse(-4.5)
          sp.headZ.impulse(0.6)
          speak(pick(LINES.ear), 2600)
          return
        }
        // Headpat crown
        if (v <= 0.14 && u >= 0.40 && u <= 0.62) {
          doHeadpat()
          return
        }
        // Tail
        if (v >= 0.64 && v <= 0.88 && u >= 0.22 && u <= 0.42) {
          st.tailExcited = 1.0
          sp.earL.impulse(3.0)
          sp.earR.impulse(3.0)
          speak(pick(LINES.tail), 2800)
          return
        }
      }
      // Gentle default reaction
      sp.ahoge.impulse(2.2)
      sp.blush.target = 0.35
      setTimeout(() => { sp.blush.target = 0 }, 1600)
      speak(pick(LINES.tap), 3200)
    })

    root.querySelector('#geminiL2DTools').addEventListener('click', ev => {
      const btn = ev.target.closest('[data-act]')
      if (!btn) return
      const act = btn.dataset.act
      if (act === 'pat') {
        doHeadpat()
      } else if (act === 'turn') {
        st.viewIdx = (st.viewIdx + 1) % VIEWS.length
        const v = VIEWS[st.viewIdx]
        stage.classList.add('turning')
        setTimeout(() => stage.classList.remove('turning'), 220)
        sp.hairLag.impulse(2.4)
        speak(LINES.turn[v.id], 2600)
      } else if (act === 'hide') {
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
      speak('我回来啦 ✦', 2400)
    })

    // Realistic Live2D blink envelope (close 75ms -> hold 35ms -> smooth open 125ms)
    const evalBlink = bt => {
      if (bt < 0) return 0
      if (bt < 0.075) {
        const p = bt / 0.075
        return p * p // accelerating close
      }
      if (bt < 0.110) return 1.0
      if (bt < 0.235) {
        const p = (bt - 0.110) / 0.125
        return 1.0 - (1.0 - Math.pow(1.0 - p, 2.2)) // smooth ease-out open
      }
      return -1
    }

    let lastTs = performance.now()
    const loop = now => {
      requestAnimationFrame(loop)
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000))
      lastTs = now
      if (st.hidden) return

      st.t += dt
      const t = st.t

      // 1. Asymmetric organic breathing (4.1s cycle: inhale slightly sharper than relaxed exhale)
      const bp = (t / 4.1) % 1.0
      const breath = bp < 0.44
        ? Math.sin((bp / 0.44) * Math.PI * 0.5)
        : Math.cos(((bp - 0.44) / 0.56) * Math.PI * 0.5)

      // 2. Natural organic blink with 16ms left/right micro-asymmetry
      if (st.blinkTime < 0) {
        st.nextBlink -= dt
        if (st.nextBlink <= 0) {
          st.blinkTime = 0
        }
      } else {
        st.blinkTime += dt
        const bl = evalBlink(st.blinkTime)
        const br = evalBlink(Math.max(0, st.blinkTime - 0.016))
        if (bl < 0 && br < 0) {
          st.blinkTime = -1
          st.blinkL = 0
          st.blinkR = 0
          st.nextBlink = Math.random() < 0.18 ? 0.20 : (2.9 + Math.random() * 3.3)
        } else {
          st.blinkL = Math.max(0, bl)
          st.blinkR = Math.max(0, br)
        }
      }

      // 3. Occasional subtle feline ear micro-flick
      st.nextEarFlick -= dt
      if (st.nextEarFlick <= 0) {
        st.nextEarFlick = 5.5 + Math.random() * 5.0
        if (Math.random() < 0.5) sp.earL.impulse(-2.2)
        else sp.earR.impulse(-2.2)
      }

      // 4. Cursor-tracking head & gaze (heavily damped, restrained ±4.5° natural range)
      const activeCursor = (now - st.lastMouseAt) < 4200
      const idleDriftX = Math.sin(t * 0.55) * 0.22 + Math.sin(t * 0.31) * 0.12
      const idleDriftY = Math.sin(t * 0.43) * 0.14 + (breath - 0.5) * 0.12

      sp.headX.target = activeCursor ? st.mouseNX * 0.72 : idleDriftX
      sp.headY.target = activeCursor ? st.mouseNY * 0.62 + (breath - 0.5) * 0.08 : idleDriftY
      sp.headZ.target = sp.headX.target * 0.068 + Math.sin(t * 0.62) * 0.012
      sp.gazeX.target = activeCursor ? st.mouseNX * 0.88 : idleDriftX * 1.15
      sp.gazeY.target = activeCursor ? st.mouseNY * 0.75 : idleDriftY * 0.9

      // Secondary hair & ahoge lag driven by head velocity
      sp.hairLag.target = -sp.headX.v * 0.12
      sp.ahoge.target = -sp.headZ.x * 1.15 + Math.sin(t * 2.0) * 0.045
      sp.earL.target = Math.sin(t * 1.1) * 0.018
      sp.earR.target = Math.sin(t * 1.1 + 0.7) * 0.018
      st.tailExcited = lerp(st.tailExcited, 0, dt * 1.2)
      st.tailPhase += dt * (1.85 + st.tailExcited * 3.0)

      const deformState = {
        t,
        breath: breath * 2.0 - 1.0,
        bodyX: Math.sin(t * 0.72) * 0.35 + sp.headX.x * 0.25,
        headX: sp.headX.step(dt),
        headY: sp.headY.step(dt),
        headZ: sp.headZ.step(dt),
        gazeX: sp.gazeX.step(dt),
        gazeY: sp.gazeY.step(dt),
        earL: sp.earL.step(dt),
        earR: sp.earR.step(dt),
        earDroop: sp.earDroop.step(dt),
        ahoge: sp.ahoge.step(dt),
        hairLag: sp.hairLag.step(dt),
        blush: sp.blush.step(dt),
        blinkL: st.blinkL,
        blinkR: st.blinkR,
        tailPhase: st.tailPhase,
        tailExcited: st.tailExcited,
      }

      const viewId = VIEWS[st.viewIdx].id
      renderer.render(deformState, viewId)

      // Overlay: ONLY soft translucent cheek blush + delicate floating Gemini stars + headpat hearts
      // ZERO synthetic eyes or mouths drawn over the painted anime artwork!
      const W = dims.w
      const H = dims.h
      octx.clearRect(0, 0, W, H)

      // Subtle floating iridescent Gemini 4-point stars (characteristic of the reference art!)
      const sLX = W * (0.16 + deformState.headX * 0.010)
      const sLY = H * (0.165 + Math.sin(t * 1.7) * 0.012)
      const sRX = W * (0.84 + deformState.headX * 0.010)
      const sRY = H * (0.135 + Math.cos(t * 1.7 + 0.8) * 0.012)
      drawSubtleStar(octx, sLX, sLY, 9.5 + Math.sin(t * 2.4) * 0.9, Math.sin(t * 0.9) * 0.14, 0.88)
      drawSubtleStar(octx, sRX, sRY, 10.5 + Math.cos(t * 2.2) * 0.9, -Math.sin(t * 0.9) * 0.14, 0.90)

      // Soft natural Live2D cheek blush glow (front view only)
      if (viewId === 'front' && deformState.blush > 0.04) {
        for (const [bu, bv] of [[LM.blushLX, LM.blushLY], [LM.blushRX, LM.blushRY]]) {
          const [dx, dy] = computeDeform(bu, bv, deformState, 'front')
          const bx = dx * W, by = dy * H
          const g = octx.createRadialGradient(bx, by, 0.5, bx, by, W * 0.036)
          g.addColorStop(0, `rgba(255, 130, 165, ${(deformState.blush * 0.42).toFixed(3)})`)
          g.addColorStop(1, 'rgba(255, 130, 165, 0)')
          octx.fillStyle = g
          octx.beginPath()
          octx.ellipse(bx, by, W * 0.036, H * 0.012, 0, 0, Math.PI * 2)
          octx.fill()
        }
      }

      // Soft floating particles (only on headpat)
      for (const p of st.particles) {
        p.x += p.vx * dt
        p.y += p.vy * dt
        p.vy += 18 * dt
        p.life -= dt * 1.15
        if (p.life <= 0) continue
        octx.save()
        octx.globalAlpha = clamp(p.life, 0, 1) * 0.85
        octx.fillStyle = '#f472b6'
        octx.font = `${Math.round(p.size * 2)}px sans-serif`
        octx.fillText('♥', p.x, p.y)
        octx.restore()
      }
      st.particles = st.particles.filter(p => p.life > 0)
    }

    // Load front view immediately, then preload side & back views silently
    renderer.loadView(VIEWS[0], () => {
      if (!st.hidden) {
        setTimeout(() => speak(pick(LINES.greet), 3400), 900)
      }
      renderer.loadView(VIEWS[1])
      renderer.loadView(VIEWS[2])
    })
    requestAnimationFrame(loop)
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mountGeminiLive2D)
  } else {
    mountGeminiLive2D()
  }
})()
