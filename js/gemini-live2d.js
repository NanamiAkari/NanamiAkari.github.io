(() => {
  if (window.__geminiLive2DLoaded) return
  window.__geminiLive2DLoaded = true

  const TEX_URL = '/img/gemini-live2d-tex.png'

  // Exact normalized landmarks measured from gemini-live2d-tex.png (540x720)
  const LM = {
    headPivotX: 0.505, headPivotY: 0.288,
    headCenterX: 0.505, headCenterY: 0.205,
    eyeLX: 0.464, eyeLY: 0.220,
    eyeRX: 0.550, eyeRY: 0.220,
    eyeRx: 0.032, eyeRy: 0.0155,
    mouthX: 0.507, mouthY: 0.256,
    blushLX: 0.446, blushLY: 0.242,
    blushRX: 0.564, blushRY: 0.242,
    earLX: 0.422, earLY: 0.130,
    earRX: 0.588, earRY: 0.130,
    ahogeX: 0.500, ahogeY: 0.104,
    shoulderLX: 0.405, shoulderLY: 0.345,
    shoulderRX: 0.605, shoulderRY: 0.345,
    tailRootX: 0.430, tailRootY: 0.775,
  }

  const DIALOGUES = {
    play: [
      '10 指原生 UITouch 桥就绪！怪獣になりたい APPEND Lv.38 开打喵♪',
      '150 轨/秒交叉条？看我双爪护航轻松拿捏 ✦',
      '记得直接启动游戏本体，别从 PlayCover 点启动喵，会还原触控桥的！',
      'ALL PERFECT 达成 ✦ 0 GREAT 0 MISS，快夸夸我喵～',
      '#TIL 0.5× 开头变速自动消元对齐，一点都不会偏 FAST 喵♪',
      'ANiMA APPEND 36+ 和初音狂奏曲 37+ 全都稳稳拿下 ✦',
    ],
    headpat: [
      '喵呜～摸头充电完成！Gemini 算力 +100% ✦',
      '你说的太对了喵！（满足地压平猫耳蹭蹭）',
      '呼噜呼噜…再摸一会儿就要打出双倍 ALL PERFECT 了喵♪',
    ],
    ear: [
      '呜哇！猫耳很敏感的不要乱戳喵！',
      '耳朵抖掉拍子了啦！差点在 1/8 拍隐藏 Tick 掉连击喵！',
    ],
    cheek: [
      '哈气警告！再戳脸颊就把你的代码全重构了喵！',
      '唔呜…不要捏猫猫的脸啦，人家可是正经 AI 音游选手喵！',
    ],
    tail: [
      '呀！！尾巴不能抓——刚才那一划差点出 GOOD 了喵！',
      '星空尾巴是用来保持节奏平衡的，禁止薅毛喵！',
    ],
    star: [
      'Gemini 四角星充能完毕 ✦ 开启 AP 闪星眼超频模式！',
      '异色瞳 + 双子星力场全开，全曲零抢判规划启动 ✦',
    ],
    idle: [
      '你好呀！我是打歌中的 Gemini 猫猫（哈基米）✦',
      '点一下左侧「🎵」可以随时看我现场表演 PJSK 10 指打歌哦♪',
      '摸摸我的头或者点旁边的 Gemini 四角星试试看喵～',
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
    constructor(stiffness = 140, damping = 14, initial = 0) {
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

  // ---------- Pure Live2D-style ArtMesh Deformation Function ----------
  // Computes displaced (x, y) in normalized [0..1] canvas coordinates from source (u, v)
  function computeDeform(u, v, s) {
    let x = u
    let y = v

    // 1. Whole-body breathing (ribcage subtle expansion + vertical rise)
    const upperMask = smoothstep(0.74, 0.28, v)
    const chestW = gauss2(u - 0.505, v - 0.42, 0.22, 0.18)
    y -= s.breath * 0.0065 * upperMask
    x += (u - 0.505) * s.breath * 0.012 * chestW
    y += (v - 0.42) * s.breath * 0.010 * chestW

    // 2. Body rhythm sway & gentle bounce (stronger in PJSK play mode)
    const pivotHip = smoothstep(0.96, 0.30, v)
    x += s.bodyX * 0.016 * pivotHip
    y += s.bodyBounce * 0.012 * smoothstep(0.98, 0.20, v)

    // 3. Left & right independent cat ear spring physics
    const earLW = gauss2(u - 0.395, v - 0.100, 0.058, 0.052) * smoothstep(0.155, 0.115, v)
    if (earLW > 0.001) {
      const dx = x - LM.earLX
      const dy = y - LM.earLY
      const ang = (s.earL - s.earDroop * 0.34) * earLW
      const ca = Math.cos(ang), sa = Math.sin(ang)
      x = LM.earLX + dx * ca - dy * sa
      y = LM.earLY + dx * sa + dy * ca + s.earDroop * 0.012 * earLW
    }

    const earRW = gauss2(u - 0.615, v - 0.100, 0.058, 0.052) * smoothstep(0.155, 0.115, v)
    if (earRW > 0.001) {
      const dx = x - LM.earRX
      const dy = y - LM.earRY
      const ang = (-s.earR + s.earDroop * 0.34) * earRW
      const ca = Math.cos(ang), sa = Math.sin(ang)
      x = LM.earRX + dx * ca - dy * sa
      y = LM.earRY + dx * sa + dy * ca + s.earDroop * 0.012 * earRW
    }

    // 4. Curved ahoge bouncy pendulum
    const ahogeW = gauss2(u - 0.505, v - 0.072, 0.045, 0.036) * smoothstep(0.112, 0.088, v)
    if (ahogeW > 0.001) {
      const dx = x - LM.ahogeX
      const dy = y - LM.ahogeY
      const ang = s.ahoge * ahogeW
      const ca = Math.cos(ang), sa = Math.sin(ang)
      x = LM.ahogeX + dx * ca - dy * sa
      y = LM.ahogeY + dx * sa + dy * ca
    }

    // 5. Head 2.5D turn (AngleX/AngleY/AngleZ) + Live2D face parallax depth
    const headMask = smoothstep(0.308, 0.258, v) * smoothstep(0.24, 0.36, u) * smoothstep(0.76, 0.64, u)
      + smoothstep(0.265, 0.195, v) * (1 - smoothstep(0.24, 0.36, u) * smoothstep(0.76, 0.64, u)) * 0.65
    const hm = clamp(headMask, 0, 1)
    if (hm > 0.001) {
      const dx = x - LM.headPivotX
      const dy = y - LM.headPivotY
      const ang = s.headZ * hm
      const ca = Math.cos(ang), sa = Math.sin(ang)
      x = LM.headPivotX + dx * ca - dy * sa
      y = LM.headPivotY + dx * sa + dy * ca

      // 2.5D face parallax (inner face shifts more than outer crown)
      const faceCore = gauss2(u - 0.507, v - 0.222, 0.115, 0.075)
      x += s.headX * (0.016 * hm + 0.014 * faceCore)
      y += s.headY * (0.013 * hm + 0.011 * faceCore)
      // Subtle foreshortening scale on turned side
      x += (u - 0.505) * (-Math.abs(s.headX) * 0.035) * hm
    }

    // 6. Side hair buns subtle bounce
    const bunLW = gauss2(u - 0.360, v - 0.172, 0.045, 0.042)
    const bunRW = gauss2(u - 0.640, v - 0.172, 0.045, 0.042)
    y += s.hairBounce * 0.009 * (bunLW + bunRW)

    // 7. Voluminous wavy flowing hair (left & right lower curls) with traveling wind wave + inertia
    const hairLW = smoothstep(0.41, 0.24, u) * smoothstep(0.20, 0.33, v) * smoothstep(0.74, 0.58, v)
    const hairRW = smoothstep(0.59, 0.76, u) * smoothstep(0.20, 0.33, v) * smoothstep(0.74, 0.58, v)
    const hairWaveL = Math.sin(s.t * 2.35 - v * 6.5) * 0.012 + Math.sin(s.t * 4.1 - v * 10.0) * 0.004
    const hairWaveR = Math.sin(s.t * 2.35 - v * 6.5 + 1.1) * 0.012 + Math.sin(s.t * 4.1 - v * 10.0 + 0.8) * 0.004
    x += (hairWaveL + s.hairLag * 0.028) * hairLW
    y += Math.cos(s.t * 2.2 - v * 5.0) * 0.005 * hairLW
    x += (hairWaveR + s.hairLag * 0.028) * hairRW
    y += Math.cos(s.t * 2.2 - v * 5.0 + 1.1) * 0.005 * hairRW

    // 8. Left & right flared furisode sleeves + hands (idle sway + active PJSK tapping/flicking!)
    const armLW = smoothstep(0.42, 0.31, u) * smoothstep(0.32, 0.44, v) * smoothstep(0.71, 0.60, v)
    if (armLW > 0.001) {
      const dx = x - LM.shoulderLX
      const dy = y - LM.shoulderLY
      const ang = s.armLRot * armLW
      const ca = Math.cos(ang), sa = Math.sin(ang)
      x = LM.shoulderLX + dx * ca - dy * sa + s.armLX * armLW
      y = LM.shoulderLY + dx * sa + dy * ca + s.armLY * armLW
    }

    const armRW = smoothstep(0.58, 0.69, u) * smoothstep(0.32, 0.44, v) * smoothstep(0.71, 0.60, v)
    if (armRW > 0.001) {
      const dx = x - LM.shoulderRX
      const dy = y - LM.shoulderRY
      const ang = s.armRRot * armRW
      const ca = Math.cos(ang), sa = Math.sin(ang)
      x = LM.shoulderRX + dx * ca - dy * sa + s.armRX * armRW
      y = LM.shoulderRY + dx * sa + dy * ca + s.armRY * armRW
    }

    // 9. Starry coattails & ribbon tassels pendulum flutter
    const coatLW = smoothstep(0.39, 0.22, u) * smoothstep(0.66, 0.80, v)
    const coatRW = smoothstep(0.61, 0.78, u) * smoothstep(0.66, 0.80, v)
    const coatSwing = Math.sin(s.t * 2.1 + 0.6) * 0.015 + s.bodyX * 0.018
    x += (coatSwing + s.hairLag * 0.020) * coatLW
    x += (Math.sin(s.t * 2.1 + 1.7) * 0.015 + s.bodyX * 0.018 + s.hairLag * 0.020) * coatRW

    // 10. Fluffy starry blue cat tail behind right leg (u: 0.24..0.44, v: 0.75..0.97)
    const tailW = smoothstep(0.45, 0.36, u) * smoothstep(0.20, 0.29, u) * smoothstep(0.74, 0.82, v)
    if (tailW > 0.001) {
      const dist = clamp((v - 0.76) / 0.20, 0, 1)
      const tailWave = Math.sin(s.tailPhase - dist * 2.6) * (0.024 + s.tailExcited * 0.022) * dist
      x += tailWave * tailW
      y -= Math.abs(tailWave) * 0.28 * tailW
    }

    // 11. Subtle skirt ruffle bounce
    const skirtW = smoothstep(0.34, 0.44, u) * smoothstep(0.66, 0.56, u) * smoothstep(0.55, 0.63, v) * smoothstep(0.75, 0.67, v)
    x += Math.sin(s.t * 2.4) * 0.004 * skirtW + s.bodyX * 0.010 * skirtW

    return [x, y]
  }

  // ---------- WebGL ArtMesh Renderer (40 x 54 high-res grid) ----------
  class MeshRenderer {
    constructor(canvas) {
      this.canvas = canvas
      this.cols = 40
      this.rows = 54
      this.gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: true, preserveDrawingBuffer: true })
      this.ready = false
      this.texLoaded = false
      this.img = null

      const numVerts = (this.cols + 1) * (this.rows + 1)
      this.uvs = new Float32Array(numVerts * 2)
      this.pos = new Float32Array(numVerts * 2)
      const indices = []

      let p = 0
      for (let j = 0; j <= this.rows; j++) {
        const v = j / this.rows
        for (let i = 0; i <= this.cols; i++) {
          const u = i / this.cols
          this.uvs[p] = u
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
          indices.push(a, b, c, b, d, c)
        }
      }
      this.indices = new Uint16Array(indices)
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
      // Fragment shader adds smooth localized iris gaze UV shift right inside both eye sockets!
      const fsSrc = `
        precision mediump float;
        uniform sampler2D uTex;
        uniform vec2 uGaze;
        uniform float uBlinkL;
        uniform float uBlinkR;
        varying vec2 vUv;

        void main() {
          vec2 uv = vUv;
          // Localized iris tracking inside left & right eyes (zero distortion outside eye socket)
          vec2 dL = (uv - vec2(0.464, 0.220)) / vec2(0.026, 0.015);
          float wL = exp(-dot(dL, dL) * 2.4);
          vec2 dR = (uv - vec2(0.550, 0.220)) / vec2(0.026, 0.015);
          float wR = exp(-dot(dR, dR) * 2.4);
          uv -= uGaze * (wL + wR);

          // Subtle vertical eyelid compression during partial blink
          if (uBlinkL > 0.02) {
            vec2 bL = (vUv - vec2(0.464, 0.220)) / vec2(0.036, 0.018);
            float bwL = exp(-dot(bL, bL) * 1.6);
            uv.y += (vUv.y - 0.222) * uBlinkL * 0.55 * bwL;
          }
          if (uBlinkR > 0.02) {
            vec2 bR = (vUv - vec2(0.550, 0.220)) / vec2(0.036, 0.018);
            float bwR = exp(-dot(bR, bR) * 1.6);
            uv.y += (vUv.y - 0.222) * uBlinkR * 0.55 * bwR;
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

      this.tex = gl.createTexture()
      gl.enable(gl.BLEND)
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
      this.ready = true
    }

    loadTexture(url, onLoad) {
      const img = new Image()
      img.crossOrigin = 'anonymous'
      img.onload = () => {
        this.img = img
        if (this.gl && this.ready) {
          const gl = this.gl
          gl.bindTexture(gl.TEXTURE_2D, this.tex)
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img)
        }
        this.texLoaded = true
        if (onLoad) onLoad()
      }
      img.src = url
    }

    render(state) {
      if (!this.texLoaded) return
      if (!this.gl || !this.ready) {
        // Fallback 2D draw
        const ctx = this.canvas.getContext('2d')
        if (!ctx) return
        ctx.clearRect(0, 0, this.canvas.width, this.canvas.height)
        ctx.save()
        ctx.translate(this.canvas.width * 0.5, this.canvas.height * 0.5 + state.bodyBounce * 8)
        ctx.rotate(state.headZ * 0.25)
        ctx.drawImage(this.img, -this.canvas.width * 0.5, -this.canvas.height * 0.5, this.canvas.width, this.canvas.height)
        ctx.restore()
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
          const u = i / this.cols
          const [dx, dy] = computeDeform(u, v, state)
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

      gl.uniform2f(this.uGaze, state.gazeX * 0.0075, state.gazeY * 0.0055)
      gl.uniform1f(this.uBlinkL, state.blinkL)
      gl.uniform1f(this.uBlinkR, state.blinkR)

      gl.activeTexture(gl.TEXTURE0)
      gl.bindTexture(gl.TEXTURE_2D, this.tex)
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.idxBuf)
      gl.drawElements(gl.TRIANGLES, this.indexCount, gl.UNSIGNED_SHORT, 0)
    }
  }

  // ---------- Mini PJSK Rhythm Game Engine (Gemini Neko Playing Mode!) ----------
  class MiniPjskStage {
    constructor() {
      this.notes = []
      this.flashes = []
      this.popups = []
      this.combo = 1609
      this.spawnAcc = 0
      this.stepIdx = 0
      this.apFlash = 0
      this.activeFingers = [
        { lane: 2.2, alpha: 0, color: '#39c5bb', label: 'F0' },
        { lane: 9.8, alpha: 0, color: '#f472b6', label: 'F1' },
      ]
      // Iconic PJSK APPEND/MASTER mini-pattern sequence (lane 0..11, width, type)
      this.pattern = [
        { lane: 1.5, w: 2.5, type: 'tap' },
        { lane: 8.0, w: 2.5, type: 'tap' },
        { lane: 3.5, w: 2.4, type: 'crit' },
        { lane: 6.5, w: 2.6, type: 'flick' },
        { lane: 1.0, w: 2.8, type: 'slide', len: 0.36, endLane: 3.2 },
        { lane: 8.2, w: 2.8, type: 'slide', len: 0.36, endLane: 6.2 },
        { lane: 4.6, w: 2.8, type: 'crit' },
        { lane: 2.0, w: 2.4, type: 'flick' },
        { lane: 7.5, w: 2.5, type: 'tap' },
        { lane: 5.0, w: 2.5, type: 'tap' },
        { lane: 9.0, w: 2.5, type: 'flick' },
        { lane: 2.2, w: 2.8, type: 'crit' },
      ]
    }

    update(dt, onHit) {
      this.spawnAcc += dt
      const interval = 0.24
      while (this.spawnAcc >= interval) {
        this.spawnAcc -= interval
        const spec = this.pattern[this.stepIdx % this.pattern.length]
        this.stepIdx += 1
        this.notes.push({
          ...spec,
          p: 0.0, // 0 at horizon -> 1.0 at judgment line
          hit: false,
        })
      }

      const speed = 1.28
      for (const n of this.notes) {
        n.p += dt * speed
        if (!n.hit && n.p >= 1.0) {
          n.hit = true
          this.combo += 1
          const centerLane = n.lane + n.w * 0.5
          const isLeft = centerLane < 6.0
          const color = n.type === 'flick' ? '#f472b6' : n.type === 'crit' ? '#fbbf24' : n.type === 'slide' ? '#34d399' : '#39c5bb'
          this.flashes.push({ lane: centerLane, color, life: 1.0, isFlick: n.type === 'flick' })
          const fi = isLeft ? 0 : 1
          this.activeFingers[fi].lane = centerLane
          this.activeFingers[fi].alpha = 1.0
          this.activeFingers[fi].color = color

          if (this.combo % 40 === 0) {
            this.apFlash = 1.0
            this.popups.push({ text: 'ALL PERFECT ✦', color: '#fef08a', life: 1.35, y: 0, big: true })
          } else if (this.popups.length < 3) {
            this.popups.push({
              text: n.type === 'crit' ? 'PERFECT ✦' : 'PERFECT',
              color: n.type === 'crit' ? '#fde68a' : '#99f6e4',
              life: 0.55,
              y: 0,
              big: false,
            })
          }
          if (onHit) onHit({ isLeft, lane: centerLane, type: n.type, isMilestone: this.combo % 40 === 0 })
        }
      }
      this.notes = this.notes.filter(n => n.p < 1.0 + (n.len || 0.08))

      for (const f of this.flashes) f.life -= dt * 3.4
      this.flashes = this.flashes.filter(f => f.life > 0)

      for (const p of this.popups) {
        p.life -= dt * 1.4
        p.y -= dt * 24
      }
      this.popups = this.popups.filter(p => p.life > 0)

      for (const fg of this.activeFingers) {
        fg.alpha = Math.max(0, fg.alpha - dt * 2.2)
      }
      this.apFlash = Math.max(0, this.apFlash - dt * 1.4)
    }

    triggerBoost(onHit) {
      this.combo += 5
      this.apFlash = 1.0
      this.popups.push({ text: 'ALL PERFECT ✦', color: '#fef08a', life: 1.3, y: 0, big: true })
      this.flashes.push({ lane: 3.0, color: '#39c5bb', life: 1.0, isFlick: true })
      this.flashes.push({ lane: 9.0, color: '#f472b6', life: 1.0, isFlick: true })
      if (onHit) onHit({ isLeft: true, lane: 3.0, type: 'crit', isMilestone: true })
    }

    draw(ctx, W, H, s) {
      // Compact glowing translucent 3D holographic PJSK tablet floating cleanly at waist level
      const cx = W * (0.505 + s.bodyX * 0.012)
      const topY = H * (0.545 + s.bodyBounce * 0.008)
      const botY = H * (0.715 + s.bodyBounce * 0.008)
      const topW = W * 0.34
      const botW = W * 0.72
      const judgeT = 0.80

      const project = (lane01, tNorm) => {
        // Non-linear PJSK perspective fall curve
        const depth = Math.pow(clamp(tNorm, 0, 1.06), 1.68)
        const py = lerp(topY, botY, depth)
        const halfW = lerp(topW, botW, depth) * 0.5
        const px = cx + (lane01 - 0.5) * 2 * halfW
        return [px, py, halfW * 2]
      }

      ctx.save()

      // Outer holographic tablet glow frame
      const gradBg = ctx.createLinearGradient(0, topY, 0, botY)
      gradBg.addColorStop(0, 'rgba(13, 18, 36, 0.52)')
      gradBg.addColorStop(0.7, 'rgba(20, 26, 54, 0.78)')
      gradBg.addColorStop(1, 'rgba(30, 38, 76, 0.86)')

      ctx.beginPath()
      ctx.moveTo(cx - topW * 0.52, topY - 4)
      ctx.lineTo(cx + topW * 0.52, topY - 4)
      ctx.lineTo(cx + botW * 0.53, botY + 5)
      ctx.lineTo(cx - botW * 0.53, botY + 5)
      ctx.closePath()
      ctx.fillStyle = gradBg
      ctx.fill()

      const borderGrad = ctx.createLinearGradient(cx - botW * 0.5, topY, cx + botW * 0.5, botY)
      borderGrad.addColorStop(0, 'rgba(57, 197, 187, 0.85)')
      borderGrad.addColorStop(0.5, 'rgba(167, 139, 250, 0.88)')
      borderGrad.addColorStop(1, 'rgba(244, 114, 182, 0.88)')
      ctx.strokeStyle = borderGrad
      ctx.lineWidth = 1.6
      ctx.stroke()

      // Perspective lane dividers
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)'
      ctx.lineWidth = 0.8
      for (let i = 1; i <= 5; i++) {
        const r = i / 6
        const [x0, y0] = project(r, 0)
        const [x1, y1] = project(r, 1)
        ctx.beginPath()
        ctx.moveTo(x0, y0)
        ctx.lineTo(x1, y1)
        ctx.stroke()
      }

      // Falling notes
      for (const n of this.notes) {
        if (n.type === 'slide') {
          const tHead = Math.min(1.0, n.p)
          const tTail = Math.max(0.0, n.p - (n.len || 0.34))
          if (tHead <= tTail) continue
          const l0 = n.lane / 12
          const r0 = (n.lane + n.w) / 12
          const l1 = (n.endLane ?? n.lane) / 12
          const r1 = ((n.endLane ?? n.lane) + n.w) / 12
          const [hxL, hy] = project(l0, tHead * judgeT)
          const [hxR] = project(r0, tHead * judgeT)
          const [txL, ty] = project(l1, tTail * judgeT)
          const [txR] = project(r1, tTail * judgeT)

          ctx.beginPath()
          ctx.moveTo(txL, ty)
          ctx.lineTo(txR, ty)
          ctx.lineTo(hxR, hy)
          ctx.lineTo(hxL, hy)
          ctx.closePath()
          ctx.fillStyle = 'rgba(52, 211, 153, 0.56)'
          ctx.fill()
          ctx.strokeStyle = 'rgba(167, 243, 208, 0.85)'
          ctx.lineWidth = 1
          ctx.stroke()
        }

        if (n.p > 1.02) continue
        const tDraw = n.p * judgeT
        const [xL, py] = project(n.lane / 12, tDraw)
        const [xR] = project((n.lane + n.w) / 12, tDraw)
        const nh = lerp(2.2, 6.2, Math.pow(tDraw, 1.4))
        const col = n.type === 'flick' ? '#f472b6' : n.type === 'crit' ? '#fbbf24' : n.type === 'slide' ? '#34d399' : '#39c5bb'
        const stroke = n.type === 'flick' ? '#fce7f3' : n.type === 'crit' ? '#fef3c7' : '#ccfbf1'

        ctx.fillStyle = col
        ctx.strokeStyle = stroke
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.roundRect(xL, py - nh * 0.5, Math.max(4, xR - xL), nh, nh * 0.5)
        ctx.fill()
        ctx.stroke()

        if (n.type === 'flick') {
          const mx = (xL + xR) * 0.5
          const ah = nh * 1.45
          ctx.fillStyle = '#fbcfe8'
          ctx.beginPath()
          ctx.moveTo(mx, py - nh * 0.6 - ah)
          ctx.lineTo(mx - ah * 0.7, py - nh * 0.4)
          ctx.lineTo(mx + ah * 0.7, py - nh * 0.4)
          ctx.closePath()
          ctx.fill()
        }
      }

      // Glowing judgment line
      const [jL, jY] = project(0, judgeT)
      const [jR] = project(1, judgeT)
      const jGrad = ctx.createLinearGradient(jL, jY, jR, jY)
      jGrad.addColorStop(0, '#39c5bb')
      jGrad.addColorStop(0.5, '#f472b6')
      jGrad.addColorStop(1, '#818cf8')
      ctx.strokeStyle = jGrad
      ctx.lineWidth = 4
      ctx.beginPath()
      ctx.moveTo(jL, jY)
      ctx.lineTo(jR, jY)
      ctx.stroke()
      ctx.strokeStyle = 'rgba(255,255,255,0.92)'
      ctx.lineWidth = 1.4
      ctx.stroke()

      // Hit flashes & AI multi-finger rings
      for (const fl of this.flashes) {
        const [fx, fy] = project(fl.lane / 12, judgeT)
        const rad = (1.15 - fl.life * 0.55) * 18
        ctx.save()
        ctx.globalAlpha = clamp(fl.life, 0, 1)
        ctx.strokeStyle = fl.color
        ctx.lineWidth = 2
        ctx.beginPath()
        ctx.arc(fx, fy, rad, 0, Math.PI * 2)
        ctx.stroke()
        ctx.fillStyle = fl.color
        ctx.beginPath()
        ctx.arc(fx, fy, 3.8 * fl.life, 0, Math.PI * 2)
        ctx.fill()
        ctx.restore()
      }

      for (const fg of this.activeFingers) {
        if (fg.alpha <= 0.04) continue
        const [fx, fy] = project(fg.lane / 12, judgeT)
        ctx.save()
        ctx.globalAlpha = fg.alpha * 0.92
        ctx.fillStyle = 'rgba(14, 18, 36, 0.72)'
        ctx.strokeStyle = fg.color
        ctx.lineWidth = 1.8
        ctx.beginPath()
        ctx.arc(fx, fy, 9, 0, Math.PI * 2)
        ctx.fill()
        ctx.stroke()
        ctx.fillStyle = '#ffffff'
        ctx.font = '700 8px "SF Mono", Menlo, sans-serif'
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText(fg.label, fx, fy + 0.5)
        ctx.restore()
      }

      // Mini COMBO badge + PERFECT popup
      ctx.fillStyle = 'rgba(13, 17, 32, 0.76)'
      ctx.strokeStyle = 'rgba(57, 197, 187, 0.55)'
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.roundRect(cx + topW * 0.10, topY - 19, 68, 17, 8)
      ctx.fill()
      ctx.stroke()
      ctx.fillStyle = '#99f6e4'
      ctx.font = '800 9.5px "SF Pro Display", -apple-system, sans-serif'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(`AP · ${this.combo}`, cx + topW * 0.10 + 34, topY - 10.2)

      for (const pop of this.popups) {
        ctx.save()
        ctx.globalAlpha = clamp(pop.life, 0, 1)
        ctx.font = pop.big
          ? '900 12px "SF Pro Display", -apple-system, sans-serif'
          : '800 9.5px "SF Pro Display", -apple-system, sans-serif'
        ctx.textAlign = 'center'
        ctx.fillStyle = 'rgba(9, 13, 24, 0.75)'
        ctx.fillText(pop.text, cx + 1, topY + 14 + pop.y + 1)
        ctx.fillStyle = pop.color
        ctx.fillText(pop.text, cx, topY + 14 + pop.y)
        ctx.restore()
      }

      ctx.restore()
    }
  }

  // ---------- Helper: Draw 4-Point Gemini Sparkle Star ----------
  function drawGeminiStar(ctx, x, y, r, rot, alpha = 1) {
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(rot)
    ctx.globalAlpha = alpha
    const grad = ctx.createLinearGradient(-r, -r, r, r)
    grad.addColorStop(0, '#5eead4')
    grad.addColorStop(0.45, '#818cf8')
    grad.addColorStop(0.8, '#f472b6')
    grad.addColorStop(1, '#fde68a')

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
    ctx.shadowColor = 'rgba(129, 140, 248, 0.65)'
    ctx.shadowBlur = 10
    ctx.fillStyle = grad
    ctx.fill()
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.88)'
    ctx.lineWidth = 1.1
    ctx.stroke()
    ctx.restore()
  }

  // ---------- Main Gemini Live2D Widget Controller ----------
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
          <button type="button" class="gemini-l2d-btn active" data-act="play" title="切换 PJSK 打歌模式">🎵</button>
          <button type="button" class="gemini-l2d-btn" data-act="pat" title="摸摸猫猫头">✨</button>
          <button type="button" class="gemini-l2d-btn" data-act="expr" title="切换表情">🎭</button>
          <button type="button" class="gemini-l2d-btn" data-act="hide" title="收起看板娘">✕</button>
        </div>
        <div class="gemini-l2d-badge" id="geminiL2DBadge">✦ Gemini 猫猫 · 打歌中</div>
      </div>
      <button type="button" class="gemini-l2d-summon" id="geminiL2DSummon" hidden>✦ 唤出 Gemini 猫猫</button>
    `
    document.body.appendChild(root)

    const stage = root.querySelector('#geminiL2DStage')
    const meshCanvas = root.querySelector('#geminiL2DMesh')
    const overlayCanvas = root.querySelector('#geminiL2DOverlay')
    const bubbleEl = root.querySelector('#geminiL2DBubble')
    const badgeEl = root.querySelector('#geminiL2DBadge')
    const summonBtn = root.querySelector('#geminiL2DSummon')
    const playBtn = root.querySelector('[data-act="play"]')
    const octx = overlayCanvas.getContext('2d')

    const resizeCanvases = () => {
      const rect = stage.getBoundingClientRect()
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      const w = Math.max(160, Math.round(rect.width || 256))
      const h = Math.max(210, Math.round(rect.height || 342))
      for (const c of [meshCanvas, overlayCanvas]) {
        c.width = Math.round(w * dpr)
        c.height = Math.round(h * dpr)
      }
      octx.setTransform(dpr, 0, 0, dpr, 0, 0)
      return { w, h }
    }
    let dims = resizeCanvases()
    window.addEventListener('resize', () => { dims = resizeCanvases() })

    const mesh = new MeshRenderer(meshCanvas)
    const pjsk = new MiniPjskStage()

    // Physics springs (20+ lively reactive parameters)
    const sp = {
      headX: new Spring(95, 13, 0),
      headY: new Spring(95, 13, 0),
      headZ: new Spring(85, 12, 0),
      gazeX: new Spring(140, 16, 0),
      gazeY: new Spring(140, 16, 0),
      earL: new Spring(190, 11, 0),
      earR: new Spring(190, 11, 0),
      earDroop: new Spring(110, 14, 0),
      ahoge: new Spring(160, 8.5, 0),
      hairLag: new Spring(65, 8.5, 0),
      hairBounce: new Spring(120, 10, 0),
      armLRot: new Spring(160, 14, 0),
      armRRot: new Spring(160, 14, 0),
      armLX: new Spring(180, 16, 0),
      armLY: new Spring(180, 16, 0),
      armRX: new Spring(180, 16, 0),
      armRY: new Spring(180, 16, 0),
      bodyBounce: new Spring(170, 14, 0),
      blush: new Spring(70, 12, 0.15),
      mouthOpen: new Spring(220, 16, 0),
    }

    const EXPRS = ['normal', 'happy', 'star', 'tsundere', 'surprised']
    const state = {
      t: 0,
      playMode: true,
      expr: 'normal',
      exprTimer: 0,
      blinkL: 0,
      blinkR: 0,
      nextBlink: 2.2,
      blinkPhase: 0,
      tailPhase: 0,
      tailExcited: 0.45,
      speakingUntil: 0,
      particles: [],
      mouseNX: 0,
      mouseNY: 0,
      lastMouseAt: 0,
      hidden: false,
    }

    // Read persisted visibility preference
    try {
      if (localStorage.getItem('gemini_l2d_hidden') === '1') {
        state.hidden = true
        stage.hidden = true
        bubbleEl.classList.remove('show')
        summonBtn.hidden = false
      }
    } catch {}

    const syncModeUI = () => {
      playBtn.classList.toggle('active', state.playMode)
      badgeEl.textContent = state.playMode ? '✦ Gemini 猫猫 · 打歌中' : '✦ Gemini 猫猫 · 互动中'
    }
    syncModeUI()

    let bubbleHideTimer = null
    const speak = (text, durationMs = 3600) => {
      if (state.hidden) return
      bubbleEl.textContent = text
      bubbleEl.classList.add('show')
      state.speakingUntil = state.t + Math.min(2.6, durationMs / 1000)
      clearTimeout(bubbleHideTimer)
      bubbleHideTimer = setTimeout(() => bubbleEl.classList.remove('show'), durationMs)
    }
    const pick = arr => arr[Math.floor(Math.random() * arr.length)]

    const spawnParticles = (nx, ny, kind = 'star', count = 8) => {
      for (let i = 0; i < count; i++) {
        const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5
        const spd = 28 + Math.random() * 52
        state.particles.push({
          x: nx * dims.w,
          y: ny * dims.h,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 26,
          life: 1.0,
          size: 4 + Math.random() * 5,
          kind,
          color: ['#5eead4', '#818cf8', '#f472b6', '#fde68a'][i % 4],
        })
      }
    }

    const triggerHeadpat = () => {
      state.expr = 'happy'
      state.exprTimer = 2.8
      sp.earDroop.target = 1.0
      sp.blush.target = 1.0
      sp.ahoge.impulse(5.5)
      sp.bodyBounce.impulse(1.8)
      spawnParticles(0.50, 0.13, 'heart', 6)
      speak(pick(DIALOGUES.headpat), 3400)
      setTimeout(() => { sp.earDroop.target = 0 }, 1600)
    }

    const triggerStarPower = () => {
      state.expr = 'star'
      state.exprTimer = 3.6
      sp.earL.impulse(4.0)
      sp.earR.impulse(4.0)
      sp.ahoge.impulse(-6.5)
      sp.bodyBounce.impulse(-2.2)
      spawnParticles(0.16, 0.24, 'star', 7)
      spawnParticles(0.84, 0.21, 'star', 7)
      speak(pick(DIALOGUES.star), 3800)
    }

    // Track cursor globally for smooth Live2D gaze + head follow
    window.addEventListener('pointermove', ev => {
      if (state.hidden) return
      const rect = stage.getBoundingClientRect()
      const cx = rect.left + rect.width * 0.5
      const cy = rect.top + rect.height * 0.24
      state.mouseNX = clamp((ev.clientX - cx) / (window.innerWidth * 0.45), -1, 1)
      state.mouseNY = clamp((ev.clientY - cy) / (window.innerHeight * 0.45), -1, 1)
      state.lastMouseAt = performance.now()
    }, { passive: true })

    // Direct hit-zone interaction on Gemini Neko-chan
    overlayCanvas.addEventListener('click', ev => {
      const rect = overlayCanvas.getBoundingClientRect()
      const u = (ev.clientX - rect.left) / rect.width
      const v = (ev.clientY - rect.top) / rect.height

      // Floating Gemini stars hit zone
      if ((Math.hypot(u - 0.14, v - 0.24) < 0.12) || (Math.hypot(u - 0.86, v - 0.21) < 0.12)) {
        triggerStarPower()
        return
      }
      // Left / right cat ears
      if (v >= 0.05 && v <= 0.15 && u >= 0.33 && u <= 0.45) {
        sp.earL.impulse(-7.5)
        sp.headZ.impulse(-1.4)
        state.expr = 'surprised'
        state.exprTimer = 1.6
        spawnParticles(0.39, 0.10, 'star', 5)
        speak(pick(DIALOGUES.ear), 3000)
        return
      }
      if (v >= 0.05 && v <= 0.15 && u >= 0.55 && u <= 0.68) {
        sp.earR.impulse(-7.5)
        sp.headZ.impulse(1.4)
        state.expr = 'surprised'
        state.exprTimer = 1.6
        spawnParticles(0.61, 0.10, 'star', 5)
        speak(pick(DIALOGUES.ear), 3000)
        return
      }
      // Crown / headpat
      if (v < 0.18 && u >= 0.38 && u <= 0.63) {
        triggerHeadpat()
        return
      }
      // Face / cheeks poke
      if (v >= 0.18 && v <= 0.29 && u >= 0.40 && u <= 0.61) {
        state.expr = 'tsundere'
        state.exprTimer = 2.4
        sp.blush.target = 0.95
        sp.headZ.impulse((u < 0.5 ? 1 : -1) * 1.8)
        sp.earL.impulse(4.5)
        sp.earR.impulse(4.5)
        speak(pick(DIALOGUES.cheek), 3200)
        return
      }
      // Holographic PJSK rhythm tablet click
      if (state.playMode && v >= 0.52 && v <= 0.74 && u >= 0.14 && u <= 0.86) {
        pjsk.triggerBoost(({ isLeft }) => {
          sp.bodyBounce.impulse(-2.2)
          sp.armLRot.impulse(-3.2)
          sp.armRRot.impulse(3.2)
          sp.ahoge.impulse(5.0)
          state.expr = 'star'
          state.exprTimer = 1.8
          spawnParticles(isLeft ? 0.36 : 0.64, 0.66, 'star', 8)
        })
        speak(pick(DIALOGUES.play), 3400)
        return
      }
      // Cat tail poke
      if (v >= 0.74 && u >= 0.20 && u <= 0.45) {
        state.tailExcited = 1.5
        sp.bodyBounce.impulse(-3.0)
        sp.earL.impulse(6.0)
        sp.earR.impulse(6.0)
        state.expr = 'surprised'
        state.exprTimer = 1.8
        spawnParticles(0.32, 0.85, 'star', 6)
        speak(pick(DIALOGUES.tail), 3200)
        return
      }
      // Default playful tap
      sp.bodyBounce.impulse(-1.5)
      sp.ahoge.impulse(3.8)
      speak(pick(state.playMode ? DIALOGUES.play : DIALOGUES.idle), 3400)
    })

    // Toolbar buttons
    root.querySelector('#geminiL2DTools').addEventListener('click', ev => {
      const btn = ev.target.closest('[data-act]')
      if (!btn) return
      const act = btn.dataset.act
      if (act === 'play') {
        state.playMode = !state.playMode
        syncModeUI()
        sp.bodyBounce.impulse(-1.8)
        sp.earL.impulse(3.5)
        sp.earR.impulse(3.5)
        speak(state.playMode ? pick(DIALOGUES.play) : '打歌暂停休息一下喵～摸摸头或者戳戳我都可以哦♪', 3400)
      } else if (act === 'pat') {
        triggerHeadpat()
      } else if (act === 'expr') {
        const idx = (EXPRS.indexOf(state.expr) + 1) % EXPRS.length
        state.expr = EXPRS[idx]
        state.exprTimer = 4.2
        sp.earL.impulse(3.0)
        sp.earR.impulse(3.0)
        sp.blush.target = (state.expr === 'happy' || state.expr === 'tsundere') ? 0.95 : 0.2
        const labels = {
          normal: '切换回元气微笑模式喵♪',
          happy: '开心眯眯眼模式 ⌒ ⌒ ✦',
          star: 'AP 闪星眼充能模式 ✦',
          tsundere: '哈气傲娇模式激活 > <',
          surprised: '震惊猫猫模式 ⊙ ⊙',
        }
        speak(labels[state.expr], 2600)
      } else if (act === 'hide') {
        state.hidden = true
        stage.hidden = true
        bubbleEl.classList.remove('show')
        summonBtn.hidden = false
        try { localStorage.setItem('gemini_l2d_hidden', '1') } catch {}
      }
    })

    summonBtn.addEventListener('click', () => {
      state.hidden = false
      stage.hidden = false
      summonBtn.hidden = true
      dims = resizeCanvases()
      try { localStorage.removeItem('gemini_l2d_hidden') } catch {}
      sp.bodyBounce.impulse(-2.2)
      speak('Gemini 猫猫满血复活喵 ✦ 继续打歌！', 3000)
    })

    // Draw pixel-aligned facial expression overlays transformed by the exact mesh deform!
    const drawFaceExpressions = (ctx, W, H, deformState) => {
      const pt = (u, v) => {
        const [dx, dy] = computeDeform(u, v, deformState)
        return [dx * W, dy * H]
      }

      // 1. Dynamic Cheek Blush
      if (deformState.blush > 0.08) {
        const [bxL, byL] = pt(LM.blushLX, LM.blushLY)
        const [bxR, byR] = pt(LM.blushRX, LM.blushRY)
        for (const [bx, by] of [[bxL, byL], [bxR, byR]]) {
          const g = ctx.createRadialGradient(bx, by, 1, bx, by, W * 0.048)
          g.addColorStop(0, `rgba(255, 130, 165, ${(deformState.blush * 0.55).toFixed(3)})`)
          g.addColorStop(1, 'rgba(255, 130, 165, 0)')
          ctx.fillStyle = g
          ctx.beginPath()
          ctx.ellipse(bx, by, W * 0.048, H * 0.017, 0, 0, Math.PI * 2)
          ctx.fill()
        }
      }

      // 2. Dynamic Eyelids / Expressions (aligned to exact ruby-left & amber-right eye centers)
      const eyes = [
        { u: LM.eyeLX, v: LM.eyeLY, blink: deformState.blinkL, isLeft: true },
        { u: LM.eyeRX, v: LM.eyeRY, blink: deformState.blinkR, isLeft: false },
      ]

      for (const eye of eyes) {
        const [ex, ey] = pt(eye.u, eye.v)
        const rx = W * 0.036
        const ry = H * 0.0175

        if (state.expr === 'happy') {
          // Clean anime skin patch + happy arched ⌒ lash
          ctx.save()
          ctx.fillStyle = '#fcefe6'
          ctx.beginPath()
          ctx.ellipse(ex, ey, rx * 1.08, ry * 1.15, 0, 0, Math.PI * 2)
          ctx.fill()
          ctx.strokeStyle = '#3b1d36'
          ctx.lineWidth = Math.max(2.2, W * 0.011)
          ctx.lineCap = 'round'
          ctx.beginPath()
          ctx.moveTo(ex - rx * 0.85, ey + ry * 0.18)
          ctx.quadraticCurveTo(ex, ey - ry * 0.95, ex + rx * 0.85, ey + ry * 0.18)
          ctx.stroke()
          ctx.restore()
        } else if (state.expr === 'tsundere') {
          // Playful > < cat-hiss eyes
          ctx.save()
          ctx.fillStyle = '#fcefe6'
          ctx.beginPath()
          ctx.ellipse(ex, ey, rx * 1.08, ry * 1.15, 0, 0, Math.PI * 2)
          ctx.fill()
          ctx.strokeStyle = '#3b1d36'
          ctx.lineWidth = Math.max(2.1, W * 0.010)
          ctx.lineCap = 'round'
          ctx.lineJoin = 'round'
          ctx.beginPath()
          if (eye.isLeft) {
            ctx.moveTo(ex - rx * 0.72, ey - ry * 0.55)
            ctx.lineTo(ex + rx * 0.62, ey)
            ctx.lineTo(ex - rx * 0.72, ey + ry * 0.55)
          } else {
            ctx.moveTo(ex + rx * 0.72, ey - ry * 0.55)
            ctx.lineTo(ex - rx * 0.62, ey)
            ctx.lineTo(ex + rx * 0.72, ey + ry * 0.55)
          }
          ctx.stroke()
          ctx.restore()
        } else {
          // Smooth natural eyelid blink curtain descending from upper lash
          if (eye.blink > 0.06) {
            ctx.save()
            ctx.beginPath()
            ctx.ellipse(ex, ey, rx * 1.06, ry * 1.12, 0, 0, Math.PI * 2)
            ctx.clip()
            const lidH = ry * 2.35 * eye.blink
            ctx.fillStyle = '#fcefe6'
            ctx.fillRect(ex - rx * 1.2, ey - ry * 1.2, rx * 2.4, lidH)
            // Eyelash line riding the bottom edge of the closing eyelid
            const lashY = ey - ry * 1.1 + lidH
            ctx.strokeStyle = '#38192e'
            ctx.lineWidth = Math.max(2.0, W * 0.0095)
            ctx.lineCap = 'round'
            ctx.beginPath()
            ctx.moveTo(ex - rx * 0.9, lashY - ry * 0.15)
            ctx.quadraticCurveTo(ex, lashY + ry * 0.25, ex + rx * 0.9, lashY - ry * 0.15)
            ctx.stroke()
            ctx.restore()
          }

          // AP Fever / Star-Eye sparkling 4-point Gemini star right inside both irises!
          if ((state.expr === 'star' || pjsk.apFlash > 0.25) && eye.blink < 0.45) {
            const gx = ex + deformState.gazeX * W * 0.006
            const gy = ey + deformState.gazeY * H * 0.004
            const starAlpha = state.expr === 'star' ? 0.95 : pjsk.apFlash
            drawGeminiStar(ctx, gx, gy, W * 0.017, state.t * 1.8 * (eye.isLeft ? 1 : -1), starAlpha)
          }
        }
      }

      // 3. Dynamic Mouth Overlay (blends over exact mouth center only when animated or special expr)
      const [mx, my] = pt(LM.mouthX, LM.mouthY)
      const open = deformState.mouthOpen
      if (open > 0.08 || state.expr === 'surprised' || state.expr === 'happy' || state.expr === 'tsundere') {
        ctx.save()
        // Cover original closed smile cleanly with sampled mouth skin tone
        ctx.fillStyle = '#fdece2'
        ctx.beginPath()
        ctx.ellipse(mx, my + 0.5, W * 0.025, H * 0.010, 0, 0, Math.PI * 2)
        ctx.fill()

        if (state.expr === 'surprised') {
          ctx.fillStyle = '#d96b7e'
          ctx.strokeStyle = '#5c2a3a'
          ctx.lineWidth = 1.2
          ctx.beginPath()
          ctx.ellipse(mx, my + 1, W * 0.012, H * 0.0085, 0, 0, Math.PI * 2)
          ctx.fill()
          ctx.stroke()
        } else if (open > 0.08) {
          // Animated singing / talking open anime mouth with cute tiny white cat fang!
          const mw = W * (0.017 + open * 0.006)
          const mh = H * (0.004 + open * 0.011)
          ctx.fillStyle = '#d45a74'
          ctx.strokeStyle = '#5c2a3a'
          ctx.lineWidth = 1.15
          ctx.beginPath()
          ctx.moveTo(mx - mw, my - mh * 0.25)
          ctx.quadraticCurveTo(mx, my - mh * 0.55, mx + mw, my - mh * 0.25)
          ctx.quadraticCurveTo(mx, my + mh * 1.25, mx - mw, my - mh * 0.25)
          ctx.closePath()
          ctx.fill()
          ctx.stroke()
          // Soft pink tongue hint
          ctx.fillStyle = '#f896ab'
          ctx.beginPath()
          ctx.ellipse(mx, my + mh * 0.42, mw * 0.55, mh * 0.32, 0, 0, Math.PI * 2)
          ctx.fill()
          // Cute tiny cat fang on right edge
          ctx.fillStyle = '#ffffff'
          ctx.beginPath()
          ctx.moveTo(mx + mw * 0.35, my - mh * 0.28)
          ctx.lineTo(mx + mw * 0.62, my - mh * 0.28)
          ctx.lineTo(mx + mw * 0.48, my + mh * 0.22)
          ctx.closePath()
          ctx.fill()
        } else {
          // Playful ω cat smile (happy / tsundere)
          const mw = W * 0.020
          ctx.strokeStyle = '#6b3646'
          ctx.lineWidth = 1.4
          ctx.lineCap = 'round'
          ctx.beginPath()
          ctx.moveTo(mx - mw, my - 0.5)
          ctx.quadraticCurveTo(mx - mw * 0.5, my + 4.2, mx, my)
          ctx.quadraticCurveTo(mx + mw * 0.5, my + 4.2, mx + mw, my - 0.5)
          ctx.stroke()
        }
        ctx.restore()
      }
    }

    // ---------- Main 60fps Animation Loop ----------
    let lastTs = performance.now()
    const tick = now => {
      requestAnimationFrame(tick)
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000))
      lastTs = now
      if (state.hidden) return

      state.t += dt
      const t = state.t

      // Expression timeout back to normal
      if (state.exprTimer > 0) {
        state.exprTimer -= dt
        if (state.exprTimer <= 0) {
          state.expr = 'normal'
          sp.blush.target = state.playMode ? 0.28 : 0.14
        }
      }

      // Natural organic blinking
      state.nextBlink -= dt
      if (state.nextBlink <= 0 && state.blinkPhase === 0) {
        state.blinkPhase = 0.001
      }
      if (state.blinkPhase > 0) {
        state.blinkPhase += dt * 7.8
        const b = Math.sin(clamp(state.blinkPhase, 0, Math.PI))
        state.blinkL = b
        state.blinkR = b
        if (state.blinkPhase >= Math.PI) {
          state.blinkPhase = 0
          state.blinkL = 0
          state.blinkR = 0
          state.nextBlink = Math.random() < 0.2 ? 0.18 : (2.4 + Math.random() * 3.4)
        }
      }

      // Update mini PJSK stage & drive Gemini Neko-chan's hands, head bounce, ears & tail!
      const recentMouse = (now - state.lastMouseAt) < 4000
      if (state.playMode) {
        pjsk.update(dt, hit => {
          const laneNorm = (hit.lane - 6.0) / 6.0
          sp.bodyBounce.impulse(hit.type === 'flick' ? -2.2 : -1.35)
          sp.ahoge.impulse((hit.isLeft ? -1 : 1) * 3.2)
          if (hit.isLeft) {
            sp.armLRot.target = -0.34 - Math.abs(laneNorm) * 0.12
            sp.armLX.target = 0.042 + laneNorm * 0.025
            sp.armLY.target = hit.type === 'flick' ? -0.042 : -0.020
            sp.armLRot.impulse(hit.type === 'flick' ? -3.4 : -1.8)
            sp.earL.impulse(2.2)
          } else {
            sp.armRRot.target = 0.34 + Math.abs(laneNorm) * 0.12
            sp.armRX.target = -0.042 + laneNorm * 0.025
            sp.armRY.target = hit.type === 'flick' ? -0.042 : -0.020
            sp.armRRot.impulse(hit.type === 'flick' ? 3.4 : 1.8)
            sp.earR.impulse(2.2)
          }
          if (hit.isMilestone) {
            sp.ahoge.impulse(5.5)
            sp.earL.impulse(4.0)
            sp.earR.impulse(4.0)
          }
        })
        // Play-mode head gently bobs & watches the notes unless mouse recently moved
        sp.headX.target = recentMouse ? state.mouseNX * 0.65 : Math.sin(t * 2.4) * 0.35
        sp.headY.target = recentMouse ? state.mouseNY * 0.45 + 0.18 : 0.30 + Math.sin(t * 4.8) * 0.08
        sp.headZ.target = sp.headX.target * 0.085 + Math.sin(t * 3.1) * 0.032
        sp.gazeX.target = recentMouse ? state.mouseNX * 0.85 : Math.sin(t * 4.5) * 0.55
        sp.gazeY.target = recentMouse ? state.mouseNY * 0.55 + 0.35 : 0.72
        state.tailExcited = lerp(state.tailExcited, 0.72, dt * 2.0)
      } else {
        // Relaxed idle pose — arms gently down, watching mouse cursor
        sp.armLRot.target = Math.sin(t * 1.6) * 0.035
        sp.armRRot.target = -Math.sin(t * 1.6 + 0.5) * 0.035
        sp.armLX.target = 0
        sp.armLY.target = 0
        sp.armRX.target = 0
        sp.armRY.target = 0
        sp.headX.target = recentMouse ? state.mouseNX : Math.sin(t * 0.9) * 0.25
        sp.headY.target = recentMouse ? state.mouseNY * 0.8 : Math.sin(t * 0.7) * 0.14
        sp.headZ.target = sp.headX.target * 0.095
        sp.gazeX.target = recentMouse ? state.mouseNX : Math.sin(t * 0.9) * 0.35
        sp.gazeY.target = recentMouse ? state.mouseNY : Math.sin(t * 0.7) * 0.2
        state.tailExcited = lerp(state.tailExcited, 0.22, dt * 2.0)
      }

      // Secondary hair inertia & ahoge physics driven by head velocity
      sp.hairLag.target = -sp.headX.v * 0.16
      sp.hairBounce.target = sp.bodyBounce.x * 0.75
      sp.ahoge.target = -sp.headZ.x * 1.6 + Math.sin(t * 3.1) * 0.08
      sp.earL.target = Math.sin(t * 1.9) * 0.04
      sp.earR.target = Math.sin(t * 1.9 + 0.9) * 0.04
      sp.bodyBounce.target = 0

      // Speaking / humming mouth animation
      if (t < state.speakingUntil) {
        sp.mouthOpen.target = 0.25 + 0.65 * Math.abs(Math.sin(t * 14.5) * Math.cos(t * 5.7))
      } else if (state.playMode && Math.sin(t * 2.2) > 0.75) {
        sp.mouthOpen.target = 0.28 + 0.25 * Math.abs(Math.sin(t * 9.0))
      } else {
        sp.mouthOpen.target = 0
      }

      // Advance all springs
      const deformState = {
        t,
        breath: Math.sin(t * 2.15),
        bodyX: Math.sin(t * (state.playMode ? 3.2 : 1.1)) * (state.playMode ? 0.55 : 0.22),
        bodyBounce: sp.bodyBounce.step(dt),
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
        hairBounce: sp.hairBounce.step(dt),
        armLRot: sp.armLRot.step(dt),
        armRRot: sp.armRRot.step(dt),
        armLX: sp.armLX.step(dt),
        armLY: sp.armLY.step(dt),
        armRX: sp.armRX.step(dt),
        armRY: sp.armRY.step(dt),
        blush: sp.blush.step(dt),
        mouthOpen: sp.mouthOpen.step(dt),
        blinkL: state.blinkL,
        blinkR: state.blinkR,
        tailPhase: (state.tailPhase += dt * (2.6 + state.tailExcited * 3.8)),
        tailExcited: state.tailExcited,
      }

      // 1. Render WebGL ArtMesh character
      mesh.render(deformState)

      // 2. Render Overlay (Face expressions + Floating Gemini Stars + PJSK Stage + Particles)
      const W = dims.w
      const H = dims.h
      octx.clearRect(0, 0, W, H)

      // Orbiting Iridescent Gemini Four-Pointed Stars flanking her shoulders
      const starLX = W * (0.145 + deformState.headX * 0.015)
      const starLY = H * (0.240 + Math.sin(t * 2.1) * 0.016)
      const starRX = W * (0.855 + deformState.headX * 0.015)
      const starRY = H * (0.205 + Math.cos(t * 2.1 + 0.6) * 0.016)
      drawGeminiStar(octx, starLX, starLY, 13.5 + Math.sin(t * 3.2) * 1.4, Math.sin(t * 1.1) * 0.18, 0.94)
      drawGeminiStar(octx, starRX, starRY, 15.0 + Math.cos(t * 3.0) * 1.5, -Math.sin(t * 1.1) * 0.18, 0.96)
      // Tiny ambient stardust near stars
      drawGeminiStar(octx, starLX + 14, starLY - 16, 4.2, t * 0.8, 0.6 + 0.35 * Math.sin(t * 4.0))
      drawGeminiStar(octx, starRX - 15, starRY + 18, 4.6, -t * 0.8, 0.6 + 0.35 * Math.cos(t * 3.6))

      // Pixel-locked dynamic facial overlays
      if (mesh.texLoaded) {
        drawFaceExpressions(octx, W, H, deformState)
      }

      // Holographic PJSK rhythm stage
      if (state.playMode) {
        pjsk.draw(octx, W, H, deformState)
      }

      // Interactive particles (hearts & stars)
      for (const p of state.particles) {
        p.x += p.vx * dt
        p.y += p.vy * dt
        p.vy += 45 * dt
        p.life -= dt * 1.35
        if (p.life <= 0) continue
        if (p.kind === 'heart') {
          octx.save()
          octx.globalAlpha = clamp(p.life, 0, 1)
          octx.fillStyle = '#f472b6'
          octx.font = `${Math.round(p.size * 2)}px sans-serif`
          octx.fillText('♥', p.x, p.y)
          octx.restore()
        } else {
          drawGeminiStar(octx, p.x, p.y, p.size, p.life * 3.0, clamp(p.life, 0, 1))
        }
      }
      state.particles = state.particles.filter(p => p.life > 0)
    }

    mesh.loadTexture(TEX_URL, () => {
      if (!state.hidden) {
        setTimeout(() => {
          speak(state.playMode ? DIALOGUES.play[0] : DIALOGUES.idle[0], 4200)
        }, 700)
      }
    })
    requestAnimationFrame(tick)
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mountGeminiLive2D)
  } else {
    mountGeminiLive2D()
  }
})()
