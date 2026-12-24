import { FACE } from './eyes.js'

// These strokes replace the baked-in eyebrows and smile on the portrait.
// All features are drawn inside the same transform as the eye sockets.
export function drawBrow(c, side, { brow = 0, turn = 0, smile = 0, curious = 0 } = {}) {
  c.save()
  const arch = brow + side * (.22 * turn + .32 * curious)
  c.translate(FACE.x + side * FACE.halfSpacing, 307.5 - arch * 6 + smile * 1.5)
  c.scale(-side, 1)
  const ink = c.createLinearGradient(-45, 0, 36, 0)
  ink.addColorStop(0, '#49345832')
  ink.addColorStop(.34, '#49335a65')
  ink.addColorStop(.54, '#4e335ba9')
  ink.addColorStop(.82, '#543b65ad')
  ink.addColorStop(1, '#513c6520')
  c.fillStyle = ink
  const start = 11 - 2 * arch - 2 * smile
  const end = 1 + 3.2 * arch - 2 * smile
  c.beginPath()
  c.moveTo(-45, start)
  c.bezierCurveTo(-29, 1, -2, -4 - arch, 33, end - 1.2)
  c.quadraticCurveTo(36, end - .2, 33, end + 1.95)
  c.bezierCurveTo(7, 1.35 - arch, -21, 3, -45, start + .8)
  c.fill()
  c.restore()
}

export function drawBlush(c, { blush = 0 } = {}) {
  if (blush < .005) return
  for (const side of [-1, 1]) {
    c.save()
    c.translate(FACE.x + 89 * side, 409)
    c.scale(1, .54)
    c.globalAlpha = blush
    const glow = c.createRadialGradient(0, 0, 0, 0, 0, 36)
    glow.addColorStop(0, '#fb66805a')
    glow.addColorStop(1, '#ff7a9500')
    c.fillStyle = glow
    c.fillRect(-36, -36, 72, 72)
    c.restore()
  }
}

export function drawMouth(c, { smile = 0, part = 0, turn = 0, curious = 0 } = {}) {
  c.save()
  c.translate(783 + turn * 1.6, 454 - smile)
  const w = 21.5 + smile * 5 - curious * 5 - 2.7 * part
  const corner = 3.5 + smile * 4.5 - 2.6 * curious - 2.1 * part
  const center = 1 - part * 4.6
  const bottom = center + part * 18
  const edge = () => {
    c.moveTo(-w, -corner)
    c.bezierCurveTo(-w * .65, center + 1, w * .6, center + 1, w, -corner)
  }
  if (part > .02) {
    c.save()
    c.beginPath()
    edge()
    c.bezierCurveTo(w * .49, bottom + 3 * part, -w * .49, bottom + 3 * part, -w, -corner)
    c.closePath()
    c.clip()
    const lip = c.createLinearGradient(0, -corner, 0, bottom)
    lip.addColorStop(0, '#82374c')
    lip.addColorStop(.63, '#b95767')
    lip.addColorStop(1, '#ed8991')
    c.fillStyle = lip
    c.fillRect(-w, -corner, 2 * w, bottom + corner + 2)
    c.fillStyle = '#ffb0a9bd'
    c.beginPath()
    c.ellipse(0, .72 * bottom + 2, w * .49, part * 5.6, 0, 0, 2 * Math.PI)
    c.fill()
    c.restore()
  }
  const line = c.createLinearGradient(-w, 0, w, 0)
  line.addColorStop(0, '#754240')
  line.addColorStop(.2, '#743839be')
  line.addColorStop(.5, '#a75f6153')
  line.addColorStop(.82, '#743839be')
  line.addColorStop(1, '#754240')
  c.strokeStyle = line
  c.lineCap = 'round'
  c.lineWidth = 1.6
  c.beginPath()
  edge()
  c.stroke()
  c.fillStyle = '#d889812e'
  c.beginPath()
  c.ellipse(0, bottom + 3, 11, 1.35, 0, 0, 2 * Math.PI)
  c.fill()
  c.restore()
}

export function drawExpression(c, expression) {
  drawBrow(c, -1, expression)
  drawBrow(c, 1, expression)
  drawBlush(c, expression)
  drawMouth(c, expression)
}
