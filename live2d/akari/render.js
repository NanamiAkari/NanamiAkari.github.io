import { drawArms, shoulderY } from './arms.js'
import { smooth } from './motion.js'
import { drawExpression } from './face.js'
import { FACE, drawEyes } from './eyes.js'

// Body and tail use separate textured meshes. The rigid zone covers the whole
// face, so the eyelid paths and head never receive different transformations.
const vertex = `#version 300 es
precision highp float;
uniform vec4 view;     // model-space origin, viewport width and height
uniform vec4 layer;    // source rect in the original drawing
uniform vec4 head;     // offset, cosine and sine of the roll
uniform vec4 torso;    // shoulder offset, cosine and sine of shoulder tilt
uniform vec4 motion;   // breathing, breeze, left ear, right ear
uniform float swing;
uniform ivec2 cells;
uniform vec2 face;
uniform bool isTail;
out vec2 uv;
void main() {
  int stride = cells.x + 1;
  uv = vec2(gl_VertexID % stride, gl_VertexID / stride) / vec2(cells);
  vec2 p = layer.xy + layer.zw * uv;
  if (isTail) {
    // The root stays tucked into the exact leg silhouette.
    float flex = smoothstep(1890., 2380., p.y);
    p += vec2(swing, -0.28 * swing) * flex;
  } else {
    vec2 local = p - face;
    float side = abs(local.x);
    // The collar follows the torso. Side locks blend over a longer span.
    float endY = mix(560., 680., smoothstep(60., 170., side));
    float neck = 1. - smoothstep(510., endY, p.y);
    float upper = 1. - smoothstep(790., 1540., p.y);
    float curls = smoothstep(305., 670., side) * smoothstep(480., 1050., p.y);
    float ear = (1. - smoothstep(95., 229., p.y)) * smoothstep(97., 207., side);
    float flick = (local.x < 0. ? motion.z : motion.w) * ear;
    vec2 shoulder = p - vec2(face.x, ${shoulderY}.);
    mat2 rot = mat2(head.z, head.w, -head.w, head.z);
    mat2 tilt = mat2(torso.z, torso.w, -torso.w, torso.z);
    vec2 chest = tilt * shoulder - shoulder + torso.xy;
    vec2 skull = rot * local - local + head.xy;
    // Parallax at the outer hair only. The eye sockets, jaw and forelock
    // anchor stay rigid, sharing one transform with the canvas details.
    skull -= (head.xy - torso.xy) * .56 * smoothstep(139., 299., side);
    vec2 offset = mix(chest, skull, neck) * upper;
    offset += vec2(sign(local.x) * flick, 0.42 * flick);
    offset += vec2(motion.y, motion.x * 3.) * curls;
    offset.x += local.x * 0.008 * motion.x * (1. - neck) * upper;
    p += offset;
  }
  vec2 ndc = (p - view.xy) / view.zw * 2. - 1.;
  gl_Position = vec4(ndc.x, -ndc.y, 0., 1.);
}`

const fragment = `#version 300 es
precision highp float;
in vec2 uv;
uniform sampler2D art;
out vec4 color;
void main() { color = texture(art, uv); }`

function createMeshes(gl, images) {
  const program = gl.createProgram()
  for (const [kind, code] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const shader = gl.createShader(kind)
    gl.shaderSource(shader, code)
    gl.compileShader(shader)
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader))
    gl.attachShader(program, shader)
    gl.deleteShader(shader)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program))
  gl.useProgram(program)
  const uniform = {}
  for (const name of ['view', 'head', 'torso', 'motion', 'swing', 'face', 'cells', 'layer', 'isTail']) {
    uniform[name] = gl.getUniformLocation(program, name)
  }
  gl.uniform2f(uniform.face, FACE.x, FACE.y)
  gl.enable(gl.BLEND)
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true)

  function mesh(image, x, y, cols, rows) {
    const texture = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, texture)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image)
    gl.generateMipmap(gl.TEXTURE_2D)
    const indices = []
    for (let v = 0; v < rows; ++v) {
      for (let u = 0; u < cols; ++u) {
        const i = v * (cols + 1) + u
        const j = i + cols + 1
        indices.push(i, j, i + 1, j, j + 1, i + 1)
      }
    }
    const buffer = gl.createBuffer()
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buffer)
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW)
    return () => {
      gl.uniform2i(uniform.cells, cols, rows)
      gl.uniform4f(uniform.layer, x, y, image.width, image.height)
      gl.uniform1i(uniform.isTail, image === images.tail ? 1 : 0)
      gl.bindTexture(gl.TEXTURE_2D, texture)
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buffer)
      gl.drawElements(gl.TRIANGLES, indices.length, gl.UNSIGNED_SHORT, 0)
    }
  }
  const tail = mesh(images.tail, 270, 1660, 12, 30)
  const body = mesh(images.body, 0, 0, 80, 136)
  return (pose, view) => {
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight)
    gl.clear(gl.COLOR_BUFFER_BIT)
    gl.uniform4f(uniform.view, view.x, view.y, view.w, view.h)
    gl.uniform4f(uniform.head, pose.x, pose.y, Math.cos(pose.roll), Math.sin(pose.roll))
    gl.uniform4f(uniform.torso, pose.bx, pose.by, Math.cos(pose.tilt), Math.sin(pose.tilt))
    gl.uniform4f(uniform.motion, pose.breath, pose.air, pose.earL, pose.earR)
    gl.uniform1f(uniform.swing, pose.tail)
    tail()
    body()
  }
}

function modelSpace(c, view) {
  const { width, height } = c.canvas
  c.resetTransform()
  c.clearRect(0, 0, width, height)
  c.scale(width / view.w, height / view.h)
  c.translate(-view.x, -view.y)
}

function faceSpace(c, pose) {
  c.translate(FACE.x + pose.x, FACE.y + pose.y)
  c.rotate(pose.roll)
  c.translate(-FACE.x, -FACE.y)
}

// Canvas-only browsers retain the same gaze, blinks, head and idle motion.
function flatRenderer(c, images) {
  return (pose, view) => {
    modelSpace(c, view)
    // Keep the tail seam behind the shin. Bend just the free end.
    c.drawImage(images.tail, 0, 0, 360, 231, 270, 1660, 360, 231)
    c.save()
    c.translate(270, 1890)
    c.transform(1, 0, pose.tail / 435, 1, 0, 0)
    c.drawImage(images.tail, 0, 230, 360, 460, 0, 0, 360, 460)
    c.restore()
    const { body } = images
    // Small cells at the throat keep the shear of a full-width diagonal
    // out of the collar when the face and shoulders have different angles.
    const bone = (pivot, dx, dy, angle) => {
      const cos = Math.cos(angle), sin = Math.sin(angle)
      return (x, y) => ({
        x: FACE.x + dx + (x - FACE.x) * cos - (y - pivot) * sin,
        y: pivot + dy + (x - FACE.x) * sin + (y - pivot) * cos
      })
    }
    const head = bone(FACE.y, pose.x, pose.y, pose.roll)
    const chest = bone(shoulderY, pose.bx, pose.by, pose.tilt)
    const base = (x, y) => ({ x, y })
    const collar = (x, y) => {
      const endY = 560 + 120 * smooth((Math.abs(x - FACE.x) - 60) / 110)
      const weight = smooth((y - 510) / (endY - 510))
      const a = head(x, y), b = chest(x, y)
      return { x: a.x + (b.x - a.x) * weight, y: a.y + (b.y - a.y) * weight }
    }
    const bands = [[0, head], [510, head], [560, collar], [680, chest],
      [790, chest], [1540, base], [2720, base]]
    const throat = [0, 420, FACE.x - 170, FACE.x - 60, FACE.x + 60, FACE.x + 170, 1140, body.width]
    for (let i = 1; i < bands.length; i++) {
      const [y0, start] = bands[i - 1], [y1, end] = bands[i]
      const h = y1 - y0
      const cols = start === collar || end === collar ? throat : [0, body.width]
      for (let j = 1; j < cols.length; j++) {
        const x0 = cols[j - 1], x1 = cols[j], w = x1 - x0
        const a = start(x0, y0), b = start(x1, y0), d = end(x0, y1), e = end(x1, y1)
        const draw = (origin, left, right, top, bottom, flip) => {
          c.save()
          c.transform((right.x - left.x) / w, (right.y - left.y) / w,
            (bottom.x - top.x) / h, (bottom.y - top.y) / h, origin.x, origin.y)
          if (start !== end) {
            c.beginPath()
            const pad = w * 5 / h + 4
            c.moveTo(-pad, h + (flip ? 1 : 9))
            c.lineTo(w + pad, flip ? -9 : -1)
            c.lineTo(flip ? w + pad : -pad, flip ? h + 9 : -9)
            c.clip()
          }
          // Overlap adjacent cells by a few source pixels at minification.
          const bleed = j < cols.length - 1 ? 4 : 0
          c.drawImage(body, x0, y0, w + bleed, h + 4, 0, 0, w + bleed, h + 4)
          c.restore()
        }
        draw(a, a, b, a, d, false)
        if (start !== end) draw({ x: b.x + d.x - e.x, y: b.y + d.y - e.y }, d, e, b, e, true)
      }
    }
  }
}

export function renderer(root, images) {
  let model = root.querySelector('.akari-model')
  const details = root.querySelector('.akari-details')
  const ctx = details.getContext('2d')
  const gl = model.getContext('webgl2', { alpha: true, antialias: false, powerPreference: 'low-power' })
  let paint
  function fallback() {
    if (gl) {
      const canvas = model.cloneNode()
      model.replaceWith(canvas)
      model = canvas
    }
    paint = flatRenderer(model.getContext('2d'), images)
  }
  if (gl && gl.getParameter(gl.MAX_TEXTURE_SIZE) >= images.body.height) {
    try {
      paint = createMeshes(gl, images)
      model.addEventListener('webglcontextlost', fallback, { once: true })
    } catch (error) {
      console.warn('Akari WebGL', error)
      fallback()
    }
  } else {
    fallback()
  }

  return {
    get flat() { return !gl || gl.canvas !== model },
    resize(width, height) {
      const density = Math.min(3, Math.max(2, devicePixelRatio || 1))
      for (const canvas of [model, details]) {
        canvas.width = Math.round(width * density)
        canvas.height = Math.round(height * density)
      }
    },
    draw(pose, view) {
      paint(pose, view)
      modelSpace(ctx, view)
      drawArms(ctx, images, pose)
      faceSpace(ctx, pose)
      ctx.save()
      ctx.translate(772, 110)
      ctx.rotate(pose.tuft)
      ctx.drawImage(images.tuft, 736 - 772, 10 - 110)
      ctx.restore()
      drawExpression(ctx, pose.expression)
      drawEyes(ctx, images, pose)
    }
  }
}
