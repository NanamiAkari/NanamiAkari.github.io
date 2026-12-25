import { FACE } from './eyes.js'
import { arms, armPose, shoulderY } from './arms.js'
import { approach, openness, projectGaze, smooth } from './motion.js'

export function camera(rect, close) {
  const h = close ? 1360 : 2680
  const w = rect.width * h / rect.height
  return { x: FACE.x - w / 2, y: -32, w, h }
}

export function eyeCenter(rect, view, pose) {
  return {
    x: rect.left + (FACE.x + pose.x - view.x) * rect.width / view.w,
    y: rect.top + (FACE.y + pose.y - view.y) * rect.height / view.h
  }
}

const pulse = (age, duration) => age > 0 && age < duration ? Math.sin(Math.PI * age / duration) ** 2 : 0
// Separate attack and release so the eyes can open while the weight is
// still on the winking side. All three endpoints have zero velocity.
function accent(time, start, peak, end) {
  return time < peak ? smooth((time - start) / (peak - start)) : smooth((end - time) / (end - peak))
}
const rest = () => ({ x: 0, y: 0, roll: 0, gaze: { x: 0, y: 0 }, arms: [] })
const winkDuration = 1.80

// The hinge is just below the chin. Place it on the moving torso first,
// then derive the eye midpoint used by the mesh, overlays and pointer math.
const pivotY = 532
function placeHead(pose, bend, nod) {
  const shoulderToNeck = shoulderY - pivotY
  const neckToEyes = pivotY - FACE.y
  pose.roll = pose.tilt + .044 * Math.tanh(bend / .044)
  pose.x = pose.bx + shoulderToNeck * Math.sin(pose.tilt) + neckToEyes * Math.sin(pose.roll)
  pose.y = pose.by + shoulderToNeck * (1 - Math.cos(pose.tilt))
    + neckToEyes * (1 - Math.cos(pose.roll)) + 5 * Math.tanh(nod / 5)
}

export function puppet({ firstBlink = 3 } = {}) {
  const pose = rest()
  let t = 0, blink = firstBlink, blinkingSince = -1, nextIdle = 9
  let hx = 0, hy = 0, sx = 0, sy = 0, lag = 0, interest = 0, hoverTime = 0
  let expression = {}, settled = 0, notice = -10, lastBlink = 0
  let downTime = 0, downBlink = -10, warm = 0
  let actions = {}
  let waveSide = 1, pending = null

  function play(name) {
    // Keep the latest gesture request while a sleeve is still in motion.
    // Facial reactions can blend with any of these poses.
    if (['waveL', 'waveR', 'bow', 'stretch'].includes(name)) {
      if (busy()) {
        pending = name
        return
      }
      pending = null
    }
    if (name === 'waveL' || name === 'waveR') {
      waveSide = name === 'waveR' ? 1 : -1
      name = 'wave'
    }
    if (age(name) < (name === 'wink' ? winkDuration : 1.1)) return
    actions[name] = t
    // Postpone the next automatic blink. A blink already in progress must
    // finish even if we start a wink or a nod mid-closure.
    if (['wink', 'pat', 'bow'].includes(name)) {
      lastBlink = t
      blink = t + 2.5 + Math.random() * 2
    }
    nextIdle = t + 11 + Math.random() * 7
  }
  const age = name => t - (actions[name] ?? -20)
  const busy = () => age('wave') < 2.94 || age('stretch') < 2.38 || age('bow') < 1.46

  return {
    pose, play,
    reset() {
      Object.assign(pose, rest())
      hx = hy = sx = sy = lag = interest = hoverTime = 0
      actions = {}
      expression = {}
      settled = downTime = warm = 0
      downBlink = -10
      notice = -10
      lastBlink = t
      blink = t + firstBlink
      blinkingSince = -1
      pending = null
      nextIdle = t + 9
    },
    update(dt, pointer, rect, view, reduced) {
      t += dt
      if (pending && !busy()) play(pending)
      if (!reduced && t >= nextIdle && hoverTime < .34) play(Math.random() < .5 ? 'stretch' : 'listen')
      const still = reduced ? 0 : 1
      const pat = pulse(age('pat'), 1.05)
      // Begin with a smile. The chin dips toward the gold eye, then the
      // shoulders catch up. The last bit of weight settles after the head.
      const w = age('wink')
      const wink = accent(w, .04, .51, 1.42)
      const lean = accent(w, .045, .70, 1.72) * still
      const tip = accent(w, 0, .535, 1.42) * still
      const dip = accent(w, .15, .51, 1.12) * still
      const settle = accent(w, 1.05, 1.455, winkDuration) * still
      const bow = pulse(age('bow'), 1.46)
      const stretch = pulse(age('stretch'), 2.38)
      const listen = pulse(age('listen'), 1.92)
      const wave = pulse(age('wave'), 2.88) * waveSide

      // The body responds only beyond the eyes' comfortable near field.
      // Drive each follower from its parent, so a quick glance need not move the torso.
      const dx = pointer ? pointer.x - rect.left - rect.width / 2 : 0
      const dy = pointer ? pointer.y - rect.top - (FACE.y - view.y) * rect.height / view.h : 0
      const distance = Math.hypot(dx, dy)
      const strength = still * smooth((distance - 54) / 140) / Math.hypot(170, distance)
      hx = approach(hx, dx * strength, dt, .19) * still
      hy = approach(hy, dy * strength, dt, .21) * still
      sx = approach(sx, hx, dt, .295) * still
      sy = approach(sy, hy, dt, .32) * still
      lag = approach(lag, sx, dt, .31) * still
      hoverTime = pointer && distance < 59 ? hoverTime + dt : 0
      interest = approach(interest, hoverTime > .34 ? 1 : 0, dt, .29) * still
      // After meeting the pointer, pause before inclining the head and smiling.
      warm = approach(warm, smooth((hoverTime - .48) / .58), dt, .117) * still
      const breath = Math.sin(1.77 * t) * still
      const sway = Math.sin(1.18 * t) * still
      const flick = Math.max(0, Math.cos(1.32 * t - 2)) ** 36 * Math.sin(18 * t)
      pose.breath = breath
      pose.lag = sx - lag
      // Carry most of a nod or bow through the shoulders. Blend simultaneous
      // reactions before limiting the bend so a wink cannot add a second tilt.
      const low = (expression.lowered || 0) * still
      // Shift the chest rather than stretching the hinge at the collar.
      pose.bx = 14 * sx + 2.4 * sway - 8 * wave * still + 20 * lean
      pose.by = 5 * sy - 4 * breath + 3 * low
        + (20 * bow + 4 * pat - 6 * stretch - 4 * Math.abs(wave)) * still
        + 6 * lean - 2.4 * accent(w, 0, .19, .43) * still
      pose.tilt = .013 * sx + .003 * sway - .012 * wave * still + .068 * lean
      const bend = .016 * hx + .011 * interest + .024 * warm
        + (-.018 * pat + .03 * listen - .018 * wave) * still
        + .079 * tip - .009 * settle
      const nod = 2 * hy + 2.8 * low + (3 * pat + 6 * bow) * still + 4.9 * dip
      placeHead(pose, bend, nod)
      pose.air = (14 * Math.sin(t * 1.53 - .58) - 19 * (hx - lag) + 5 * stretch) * still
      pose.earL = (14 * flick + 22 * pat + 15 * listen + 10 * stretch) * still
      pose.earR = (7 * flick + 22 * pat + 10 * accent(w, .29, .68, 1.22) + 9 * stretch) * still
      pose.tail = (-20 + 44 * Math.sin(1.7 * t) + 29 * (pat + wink + wave) * Math.sin(8 * t)) * still
      pose.tuft = (.062 * Math.sin(2.6 * t) + .11 * flick - .09 * hx - .13 * bow) * still
        + .10 * (lean - tip)
      pose.arms = arms.map(a => armPose(a, pose, t,
        still && waveSide === a.side ? age('wave') : -1, bow * still, stretch * still, still))

      // The measured eye midpoint already includes the head and shoulder motion.
      const center = eyeCenter(rect, view, pose)
      const target = pointer
        ? projectGaze(pointer.x - center.x, pointer.y - center.y, pose.roll, FACE.rangeX, FACE.rangeY)
        : { x: 0, y: 0 }
      // Only a large saccade after a fixation may invite a blink. A continuous
      // mouse sweep should not keep triggering one on each change of direction.
      const travel = Math.hypot((target.x - pose.gaze.x) / FACE.rangeX, (target.y - pose.gaze.y) / FACE.rangeY)
      if (!reduced && pointer && settled > .18 && travel > .64 && t - notice > 1.05) {
        notice = t
        if (travel > 1.28 && t - lastBlink > 1.8 && blink > t + .3) blink = t
      }
      settled = travel < .10 ? settled + dt : 0
      for (const axis of ['x', 'y']) {
        const next = approach(pose.gaze[axis], target[axis], dt, pointer ? .043 : .095)
        pose.gaze[axis] = reduced || Math.abs(next - target[axis]) < .001 ? target[axis] : next
      }
      // A sustained downward fixation can lead to a slower blink. Keep
      // the lids low just after opening, until attention returns or it fades.
      const vertical = pose.gaze.y / FACE.rangeY
      const free = !reduced && pointer && !busy() && age('pat') > 1.05 && w > winkDuration
      const down = free && vertical > .63
      downTime = down ? downTime + dt : 0
      if (downTime > .70 && downTime <= .70 + dt && settled > .12 && t - lastBlink > 2) blink = t
      // One short return blink, only when looking up from that low hold.
      if (free && t - downBlink > .78 && t - downBlink < 1.65 && target.y < .43 * FACE.rangeY
          && lastBlink === downBlink) {
        blink = t
        downBlink = -10
      }
      if (t >= blink) {
        if (downTime > .24) downBlink = blink
        blinkingSince = lastBlink = blink
        blink = t + 3.1 + Math.random() * 3.4
      }
      const lowered = blinkingSince === downBlink
      const both = Math.min(reduced ? 1 : openness(t - blinkingSince, lowered ? .08 : .025),
        openness(age('pat'), .53), openness(age('bow') - .32, .48))
      pose.left = both
      // Let the head lead. Keep a crisp close, hold through maximum
      // inclination, then open well before the shoulders settle.
      const winkOpen = openness((w - .245) / 1.6, .24)
      pose.right = Math.min(both, winkOpen)

      // The eyelid follows the iris almost immediately. Brows settle later
      // and the corners of the mouth ease into a smile after noticing someone.
      const ease = (key, value, tau) => {
        expression[key] = reduced ? value : approach(expression[key] || 0, value, dt, tau)
      }
      const up = -vertical
      const side = pose.gaze.x / FACE.rangeX
      const glance = pulse(t - notice, .53) * still
      const greet = smooth((age('wave') - .11) / .48) * (1 - smooth((age('wave') - 1.8) / .95))
      const cheer = Math.max(pat, wink, bow, greet * .9, stretch * .47)
      const curious = Math.max(interest * (1 - warm), listen)
      const soft = still * (.05 + .045 * Math.sin(.98 * t - 1.4))
      ease('turn', hx, .10)
      ease('look', -up, .049)
      const hold = 1 - smooth((t - downBlink - .82) / .76)
      ease('lowered', free && lowered ? hold * smooth((vertical - .38) / .5) : 0, .082)
      ease('warm', warm, .095)
      ease('squint', .48 * side ** 2 + soft, .093)
      ease('lift', glance * .69 + curious * .44, .06)
      ease('brow', .53 * up + .42 * glance + .48 * cheer + .34 * curious, .127)
      ease('curious', curious, .13)
      const smile = Math.max(soft, .91 * cheer, .30 * interest + .61 * warm, .22 * listen)
      ease('smile', smile, expression.smile > smile ? .19 : .103)
      ease('blush', .53 * cheer + .18 * interest + .26 * warm, .18)
      const part = Math.max(.68 * greet, .52 * wink, .14 * pat, .15 * stretch, .12 * listen)
      ease('part', part, expression.part > part ? .095 : .137)
      // Hold the smiling arc until the lids have fully separated. Fading the
      // arc while the eye opens makes the upper lash dip a second time.
      const smilingBlink = age('pat') < .755 || w < 1
      ease('joy', smilingBlink ? 1 : Math.max(.55 * bow, .54 * greet), .033)
      pose.expression = { ...expression }
      return pose
    }
  }
}
