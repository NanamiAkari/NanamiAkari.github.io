// Coordinates are in the original artwork, +y down. The face only rotates in its plane.
export const smooth = t => {
  t = Math.max(0, Math.min(1, t))
  return t * t * (3 - 2 * t)
}

export function openness(elapsed, hold = 0.04) {
  if (elapsed < 0) return 1
  if (elapsed < 0.08) return 1 - smooth(elapsed / 0.08)
  return smooth((elapsed - 0.08 - hold) / 0.145)
}

// One conjugate gaze for both eyes. Undo the head roll, then scale by ONE
// factor. Independent x/y clamping would send diagonal glances off target.
export function projectGaze(dx, dy, roll, rx, ry) {
  const cos = Math.cos(roll)
  const sin = Math.sin(roll)
  const x = cos * dx + sin * dy
  const y = cos * dy - sin * dx
  const distance = Math.hypot(x, y)
  if (distance <= 3) return { x: 0, y: 0 }
  const gain = smooth((distance - 3) / 14) / Math.hypot(105 / rx, x / rx, y / ry)
  return { x: x * gain, y: y * gain }
}

// A convex step cannot overshoot the eye's travel ellipse, even after a
// dropped frame or when the pointer abruptly crosses the entire viewport.
export function approach(current, target, seconds, tau) {
  return current + (target - current) * -Math.expm1(-seconds / tau)
}
