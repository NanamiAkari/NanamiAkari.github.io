// Face anchors are fixed in the same model coordinates as the head mesh.
export const FACE = { x: 782, y: 377, halfSpacing: 64, rangeX: 9.5, rangeY: 5.9 }
export const IRIS = { w: 48.5, h: 55.5 }

export function eyelids(open, {
  look = 0, smile = 0, squint = 0, lift = 0, joy = 0, lowered = 0, warm = 0
} = {}) {
  const down = Math.max(0, look)
  const arch = 16.5 - joy * 24
  const upper = -34.5 + 5.4 * look + 4.4 * down + 6.2 * lowered + 1.65 * smile + 3.2 * squint - 3.2 * lift
  const lower = 33.8 + 2.6 * look - 8.4 * lowered - 6.8 * smile - 4.7 * warm - 1.6 * squint
  const top = arch + (upper - arch) * open
  const bottom = arch + (lower - arch) * open
  const closed = 5 + 1.5 * joy
  return {
    outer: closed + open * (11.4 - 4.6 * smile - 1.6 * warm - closed),
    inner: 5 + open * (-12.6 + 2.2 * look + 2 * lowered),
    topL: top + 4.3 * open, topR: top - 4.3 * open,
    lowL: bottom - 1.5 * open, lowR: bottom + 1.5 * open
  }
}

function ramp(c, x, y, u, v, stops) {
  const ink = c.createLinearGradient(x, y, u, v)
  for (const [t, color] of stops) ink.addColorStop(t, color)
  return ink
}

// Sample positions on the animated lid so lash roots cannot drift off it.
function point(a, b, d, e, t) {
  const s = 1 - t
  return s*s*s*a + 3*s*s*t*b + 3*s*t*t*d + t*t*t*e
}

export function drawEye(c, iris, side, open, gaze, expression, layer = 'all') {
  c.save()
  c.translate(FACE.x + side * FACE.halfSpacing, FACE.y)
  c.scale(-side, 1)
  const shape = eyelids(open, expression)
  // The corner and wing share an apex. Both flatten into the original blink arc.
  const k = open
  const length = k, t = k
  const outer = shape.outer - 15.3*t
  const inner = shape.inner - 4.7*t
  const topL = shape.topL - 1.4*t, topR = shape.topR + .6*t
  const lowL = shape.lowL + 4*t, lowR = shape.lowR + 3*t
  const l = -33 - 2.65*length - 2.65*t, r = 31.5 + 1.8*length
  const ul = -22 - 13.3*k - 1.7*length + 12.6*t, ur = 14 - 3.5*k + .6*length + 2*t
  const dl = -22 + 1.6*k - 1.1*length - 12.3*t, dr = 14 + 15*k + .3*length
  const top = () => {
    c.moveTo(l, outer)
    c.bezierCurveTo(ul, topL, ur, topR, r, inner)
  }
  const bottom = () => c.bezierCurveTo(dr, lowR, dl, lowL, l, outer)
  const a = ur + 1 + 4.1*k + 1.5*length, b = topR - 6.4 - .65*k
  const d = ul - 1 - k - 1.2*length + 10.8*t, e = topL - 6.7 - 4.45*k - 4*t
  const ex = l - 5.5*k - .25*length - .55*t, ey = outer - 13.9*k + 4.8*t
  const rim = t => [point(r,a,d,ex,t), point(inner,b,e,ey,t)]
  const floor = t => [point(l,dl,dr,r,t), point(outer,lowL,lowR,inner,t)]
  if (k > .01 && (layer === 'all' || layer === 'white')) {
    c.save()
    c.beginPath()
    top()
    bottom()
    c.closePath()
    c.clip()
    c.fillStyle = ramp(c,0,-26,0,18,[[0,'#b396a6'],[.31,'#f2e5f0'],[.66,'#fffaf7'],[1,'#fff6ee']])
    c.fillRect(-43,-44,86,88)
    if (layer === 'all') {
      c.save()
      c.scale(-side,1)
      c.drawImage(iris, gaze.x - side * 2.0 - IRIS.w/2, gaze.y - 1.45 - IRIS.h/2, IRIS.w, IRIS.h)
      c.restore()
    }
    c.restore()
  }
  if (k > .01 && (layer === 'all' || layer === 'lower')) {
    c.save()
    c.globalAlpha *= k
    // Warm the lower rim only at the outer third. Leave the nose side open.
    c.beginPath()
    c.moveTo(l,outer)
    c.bezierCurveTo(dl,lowL,dr,lowR,r,inner)
    c.bezierCurveTo(dr,lowR,dl,lowL+2.1,l,outer)
    c.fillStyle = ramp(c,-34,0,27,0,[[0,'#96374090'],[.44,'#d5776c63'],[.78,'#f7907900']])
    c.fill()
    for (const [u,w,h] of [[.138+.115*t,3.6-1.1*t,3.6-.52*t],[.236+.103*t,2.4-.34*t,2.9-.47*t]]) {
      const [x,baseY]=floor(u)
      const y=baseY+1.12*t
      c.fillStyle='#78222ede'
      c.beginPath()
      c.moveTo(x-.6,y+.5)
      c.quadraticCurveTo(x-2,y+1.1,x-w,y+h)
      c.quadraticCurveTo(x-.4,y+h*.92,x+1.46,y+1.7)
      c.fill()
    }
    c.restore()
  }
  if (layer === 'all' || layer === 'upper') {
    c.save()
    // Narrow band of occlusion below the lashes follows the moving edge.
    if (k>.01) {
      c.save()
      c.beginPath()
      top()
      bottom()
      c.clip()
      c.globalAlpha *= k
      const y = .125*(outer+inner) + .375*(topL+topR)
      c.fillStyle=ramp(c,0,y,0,y+16*k,[[0,'#380b2170'],[.46,'#60173319'],[1,'#85223900']])
      c.fillRect(-42,-44,84,88)
      c.restore()
    }
    // Tapered eyelid crease, with the two ends fading into the face.
    c.save()
    c.globalAlpha*=k*k*.66
    c.fillStyle=ramp(c,-33,0,25,0,[[0,'#c56a5500'],[.48,'#9c5231b0'],[1,'#c9714400']])
    c.beginPath()
    c.moveTo(-34,ey-17*k+6.5*t)
    c.bezierCurveTo(-19,e-1.5*k,9,b-4*k,27,inner-14*k)
    c.bezierCurveTo(9,b-2.2*k,-19,e+1.5*k,-34,ey-17*k+6.5*t)
    c.fill()
    c.restore()
    const ink=ramp(c,-42-6*length,0,32,0,[[0,'#9a4340'],[.18,'#592328'],[.47,'#37131c'],[.76,'#501d18'],[1,'#a05030']])
    c.fillStyle=ink
    const screen = c.getTransform()
    c.shadowBlur=2.45*Math.hypot(screen.a,screen.b)
    c.shadowColor='#bb4a3a65'
    c.beginPath()
    top()
    c.bezierCurveTo(a,b,d,e,ex,ey)
    // The long point is part of the eyeliner silhouette, not a separate lash.
    const wingX = ex - 8.65*t, wingY = ey + 9.45*t
    c.quadraticCurveTo(ex-4.2*t,ey+7.05*t,wingX,wingY)
    c.quadraticCurveTo(wingX+6.75*t,wingY+.45*t,ex-1.05*t,ey+14.55*t)
    // Let the lower tip meet the moving lower rim even at a half blink.
    const u = .196*k
    const [px,py] = floor(u)
    c.quadraticCurveTo(l-4.8*k-.65*length+.3*t,outer-1.7*k+length+12.35*t*k,px,py)
    const midX = (1-u)*(1-u)*l+2*(1-u)*u*dl+u*u*dr
    const midY = (1-u)*(1-u)*outer+2*(1-u)*u*lowL+u*u*lowR
    c.bezierCurveTo(midX,midY,l+u*(dl-l),outer+u*(lowL-outer),l,outer)
    c.fill()
    c.shadowBlur=0
    function lash(t,dx,dy,span) {
      const [x,y]=rim(t)
      const [sx,sy]=rim(t-span),[tx,ty]=rim(Math.min(1,t+span))
      c.beginPath()
      c.moveTo(sx,sy+1)
      c.quadraticCurveTo(x-1.5-Math.abs(dx)*.26*length,y-.1+.2*length,x+dx,y+dy)
      c.quadraticCurveTo(x+dx*(.56+.03*length),y+dy*.24+1.85*length,tx+.9,ty+.3)
      c.lineTo(x+2.4*k,y+1.65+.7*k)
      c.fill()
    }
    c.save()
    c.globalAlpha *= Math.min(1, k * 4)
    {
      const [x,y] = rim(.655)
      c.beginPath()
      c.moveTo(x+4.6*k,y+.5)
      c.quadraticCurveTo(x+1.5*k,y-1.6*k,x-2.3*k,y-6.75*k)
      c.quadraticCurveTo(x-2.45*k,y-.95*k,x-3.4*k,y+3.3*k)
      c.lineTo(x+4*k,y+3*k)
      c.fill()
    }
    lash(.828+.019*length+.011*t,-5-4.5*k-4.45*length+4.9*t,-2.3-k+.64*length+1.25*t,.056+.001*length-.006*t)
    c.restore()

    c.save()
    c.globalAlpha *= k * k * .77
    const [mx,my]=rim(.483)
    c.fillStyle='#fde5c43c'
    c.beginPath()
    c.moveTo(mx-7,my+4.15)
    c.quadraticCurveTo(mx-2,my+1.1,mx+6,my+3.8)
    c.quadraticCurveTo(mx+.8,my+4.45,mx-7,my+4.15)
    c.fill()
    c.restore()
    c.restore()
  }
  c.restore()
}

export function drawEyes(c, images, pose) {
  drawEye(c, images.rose, -1, pose.left, pose.gaze, pose.expression)
  drawEye(c, images.gold, 1, pose.right, pose.gaze, pose.expression)
}
