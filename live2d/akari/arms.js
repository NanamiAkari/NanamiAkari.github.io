import { FACE } from './eyes.js'
import { smooth } from './motion.js'

// Anchors on the original drawing. L/R always refer to the viewer's sides.
// Rotations are in radians. Screen y increases downwards.
export const arms = [
  { id: 'L', side: -1, shoulder: 554, elbow: 512, wrist: 268, upperX: 432, sleeveX: 100, handX: 100 },
  { id: 'R', side:  1, shoulder: 1009, elbow: 1052, wrist: 1295, upperX: 944, sleeveX: 912, handX: 1240 }
]
export const shoulderY = 706
const elbowY = 886
const wristY = 1225

function joint(origin, angle, x, y) {
  const c = Math.cos(angle), s = Math.sin(angle)
  return { x: origin.x + x * c - y * s, y: origin.y + x * s + y * c }
}

export function armPose(a, pose, t, waveAge, bow, open, still) {
  const side = a.side
  // Let the shoulder lead the elbow, and let the hand finish the gesture.
  const lift = (start, rise, end, fall) =>
    smooth((waveAge - start) / rise) * (1 - smooth((waveAge - end) / fall))
  const shoulderLift = lift(0, .46, 2.08, .85)
  const sweep = lift(.11, .62, 2.13, .68)
  const wristLift = lift(.21, .56, 2.26, .66)
  const beats = lift(.55, .28, 1.87, .39)
  const phase = (waveAge - .66) * 9.6
  const idle = (delay) => still * Math.sin(t * 1.77 + side * .53 - delay)
  const windup = lift(0, .14, .14, .17)
  const shoulder = joint({ x: FACE.x + pose.bx, y: shoulderY + pose.by },
    pose.tilt, a.shoulder - FACE.x, 0)
  const upper = pose.tilt - side * (.042 * idle(0) + .205 * shoulderLift
    + .13 * open - .085 * bow - .051 * windup) - pose.lag * .05
  const elbow = joint(shoulder, upper, a.elbow - a.shoulder, elbowY - shoulderY)
  const forearm = pose.tilt * .7 - side * (.067 * idle(.56) + 2.29 * sweep
    + .123 * beats * Math.sin(phase) + .265 * open - .24 * bow - .099 * windup)
    - pose.lag * .077
  // Passing in front of the camera foreshortens the sleeve; neither bone
  // stretches beyond its length in the source. The pivot always travels with it.
  const passing = Math.sin(Math.PI * sweep) ** 2
  const scale = 1 - .285 * passing - .16 * sweep - .074 * open
  const wrist = joint(elbow, forearm, (a.wrist - a.elbow) * scale, (wristY - elbowY) * scale)
  const bend = side * (.089 * idle(1.12) + .34 * (sweep - wristLift)
    - .22 * wristLift - .27 * beats * Math.sin(phase - .76) + .13 * bow - .17 * open)
  const turn = smooth((sweep - .22) / .5)
  return { a, shoulder, elbow, wrist, upper, forearm, bend, scale, turn,
    spread: .945 + .055 * beats * Math.sin(phase - 1.15) }
}

export function drawArms(c, images, pose) {
  for (const { a, shoulder, elbow, upper, forearm, bend, scale, turn, spread } of pose.arms) {
    c.save()
    c.translate(shoulder.x, shoulder.y)
    c.rotate(upper)
    c.drawImage(images['upper' + a.id], a.upperX - a.shoulder, 670 - shoulderY)
    c.restore()

    c.save()
    c.translate(elbow.x, elbow.y)
    c.rotate(forearm)
    const axis = Math.atan2(a.elbow - a.wrist, wristY - elbowY)
    const widthScale = .67 + .33 * scale
    c.rotate(axis)
    c.scale(widthScale, scale)
    c.rotate(-axis)
    c.drawImage(images['sleeve' + a.id], a.sleeveX - a.elbow, 800 - elbowY)
    c.translate(a.wrist - a.elbow, wristY - elbowY)
    c.rotate(axis)
    c.scale(1, widthScale / scale)
    c.rotate(-axis)
    // The cuff is the fixed occluder, even as the wrist bends inside it.
    c.rotate(-a.side * .695)
    c.beginPath()
    c.rect(-170, -1, 340, 260)
    c.clip()
    c.rotate(bend)
    const width = .51 + .49 * Math.abs(2 * turn - 1)
    c.scale(width, 1)
    if (turn < .5) {
      c.scale(.96, .9)
      c.rotate(a.side * .695)
      c.drawImage(images['hand' + a.id], a.handX - a.wrist, 1170 - wristY)
    } else {
      // Compact, slightly rounded anime hand. Mirror around the wrist, not
      // the centre of the bitmap, so both thumbs turn towards the character.
      c.rotate(Math.PI)
      c.scale(a.side * .364 * spread, .282)
      c.drawImage(images.palm, -254, -548)
    }
    c.restore()
  }
}

export function sleeveHit({ elbow, wrist }, x, y) {
  const dx = wrist.x - elbow.x, dy = wrist.y - elbow.y
  const u = Math.max(0, Math.min(1.28, ((x - elbow.x) * dx + (y - elbow.y) * dy) / (dx * dx + dy * dy)))
  return Math.hypot(x - elbow.x - dx * u, y - elbow.y - dy * u) < (u > 1 ? 74 : 106)
}
