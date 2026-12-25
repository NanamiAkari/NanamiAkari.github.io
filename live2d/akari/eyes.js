// Front rig, 1536 × 2720. All anchors use image pixels, never CSS fractions.
export const FACE = { x: 782, y: 377, halfSpacing: 64, rangeX: 9.5, rangeY: 5.9 }
export const IRIS = { w: 46, h: 54 }

// Eye aperture and blink are independent. Angles move the eyelids, never
// the eye anchors. At full closure both Bezier curves become identical.
export function eyelids(open, {
  look = 0, smile = 0, squint = 0, lift = 0, joy = 0, lowered = 0, warm = 0
} = {}) {
  const down = Math.max(0, look)
  const arch = 16.5 - joy * 24
  const upper = -29.2 + 5.4 * look + 4.4 * down + 4.9 * lowered + 1.5 * smile + 2.9 * squint - 3.2 * lift
  const lower = 32.8 + 2.6 * look - 7.6 * lowered - 6.2 * smile - 4.1 * warm - 1.6 * squint
  const top = arch + (upper - arch) * open
  const bottom = arch + (lower - arch) * open
  return {
    outer: 5 + 1.5 * joy - open * (5 + 1.5 * joy + 1.3 * smile),
    inner: 5 - open * 3.5,
    topL: top + 2 * open, topR: top - 2 * open,
    lowL: bottom - 1.5 * open, lowR: bottom + 1.5 * open
  }
}

export function drawEye(c, iris, side, open, gaze, expression, layer = 'all') {
  c.save()
  c.translate(FACE.x + side * FACE.halfSpacing, FACE.y)
  c.scale(-side, 1)
  const { outer, inner, topL, topR, lowL, lowR } = eyelids(open, expression)
  const thickness = 6.1 + open * 2.4
  // Pull the eyelid controls outwards for rounder corners, retaining the closed arc.
  const left = -22 - open * 6.8, right = 14 + open * 8.2
  function upperLid() {
    c.moveTo(-36, outer)
    c.bezierCurveTo(left, topL, right, topR, 34, inner)
  }

  if (open > .01 && (layer === 'all' || layer === 'white')) {
    c.save()
    c.beginPath()
    upperLid()
    c.bezierCurveTo(right, lowR, left, lowL, -36, outer)
    c.closePath()
    c.clip()
    const white = c.createLinearGradient(0, -22, 0, 23)
    white.addColorStop(0, '#bdb1cf')
    white.addColorStop(.47, '#f4ecf9')
    white.addColorStop(1, '#fffaf6')
    c.fillStyle = white
    c.fillRect(-40, -40, 80, 80)
    if (layer === 'all') {
      // Undo the mirroring. Both irises use the same unscaled displacement.
      c.scale(-side, 1)
      c.drawImage(iris, gaze.x - IRIS.w / 2, gaze.y - IRIS.h / 2, IRIS.w, IRIS.h)
    }
    c.restore()
  }
  if (open > .01 && (layer === 'all' || layer === 'lower')) {
    c.save()
    c.globalAlpha *= open
    c.fillStyle = '#ac6970ce'
    c.beginPath()
    c.moveTo(-36, outer)
    c.bezierCurveTo(left, lowL, right, lowR, 34, inner)
    c.bezierCurveTo(right, lowR + .2, left - 1, lowL + 2.5, -36, outer)
    c.fill()
    c.restore()
  }

  if (layer === 'all' || layer === 'upper') {
    const ink = c.createLinearGradient(-44, 0, 32, 0)
    ink.addColorStop(0, '#7a405a')
    ink.addColorStop(.43, '#361f39')
    ink.addColorStop(1, '#794650')
    c.fillStyle = ink
    c.beginPath()
    upperLid()
    c.bezierCurveTo(right + 1.6, topR - thickness * .72, left + 1, topL - thickness * 1.35, -41, outer - 5)
    c.quadraticCurveTo(-48, outer - 4, -55, outer - 10)
    c.quadraticCurveTo(-51, outer - 1, -40, outer + 1)
    c.quadraticCurveTo(-37, outer + 8 * open, -30.6, outer + 10.8 * open)
    c.quadraticCurveTo(-34.4, outer + 5.2 * open, -36, outer)
    c.fill()

    // Attach the lash to the moving upper lid, including during a smiling blink.
    const tip = .53 * outer + .38 * topL + .084 * topR + .006 * inner - thickness * .56
    c.beginPath()
    c.moveTo(-33, tip + 4)
    c.quadraticCurveTo(-29, tip, -34, tip - 10)
    c.quadraticCurveTo(-29, tip - 4, -21, tip - 3)
    c.lineTo(-27, tip + 2)
    c.fill()
  }
  c.restore()
}

export function drawEyes(c, images, pose) {
  drawEye(c, images.rose, -1, pose.left, pose.gaze, pose.expression)
  drawEye(c, images.gold, 1, pose.right, pose.gaze, pose.expression)
}
