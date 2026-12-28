import { CanvasTexture, SRGBColorSpace, Shape, Path } from 'three'
import { profile } from '../data/profile'

export const badgeWidth = 2.98
export const badgeHeight = 4.18
export const slotY = badgeHeight / 2 - 0.28

export function badgeShape(mirror = false) {
  const half = badgeWidth / 2
  const top = badgeHeight / 2
  const points = [[-half, -top], [half, -top], [half, top - 0.26], [half - 0.26, top], [-half, top]]
  const shape = new Shape()
  points.forEach(([x, y], index) => {
    const point = mirror ? -x : x
    if (index === 0) shape.moveTo(point, y)
    else shape.lineTo(point, y)
  })
  shape.closePath()
  const slot = new Path()
  slot.moveTo(-0.20, slotY - 0.036)
  slot.lineTo(0.20, slotY - 0.036)
  slot.quadraticCurveTo(0.255, slotY - 0.036, 0.255, slotY)
  slot.quadraticCurveTo(0.255, slotY + 0.036, 0.20, slotY + 0.036)
  slot.lineTo(-0.20, slotY + 0.036)
  slot.quadraticCurveTo(-0.255, slotY + 0.036, -0.255, slotY)
  slot.quadraticCurveTo(-0.255, slotY - 0.036, -0.20, slotY - 0.036)
  shape.holes.push(slot)
  return shape
}

function textureCanvas(width: number, height: number) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')!
  return { canvas, context }
}

function asTexture(canvas: HTMLCanvasElement) {
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

export async function loadBadgeTextures() {
  const portrait = new Image()
  portrait.src = profile.badgePortrait
  await Promise.all([
    portrait.decode(),
    document.fonts.load('500 24px "Space Grotesk Variable"'),
    document.fonts.load('400 12px "Geist Mono Variable"'),
  ])
  const { canvas, context: ctx } = textureCanvas(596, 836)
  ctx.scale(2, 2)
  const mono = '12px "Geist Mono Variable", monospace'
  const title = '500 24px "Space Grotesk Variable", sans-serif'

  function block(background: string) {
    ctx.fillStyle = background
    ctx.fillRect(0, 0, 298, 418)
  }

  function text(value: string, x: number, y: number, font: string, color: string, maxWidth = 250) {
    ctx.font = font
    ctx.fillStyle = color
    ctx.fillText(value, x, y, maxWidth)
  }

  function rule(y: number) {
    ctx.fillStyle = '#b5b2aa'
    ctx.fillRect(24, y, 250, 1)
  }

  function copy() {
    const result = textureCanvas(596, 836)
    result.context.drawImage(canvas, 0, 0)
    return asTexture(result.canvas)
  }

  function portraitBlock() {
    const cropHeight = portrait.width * 208 / 250
    ctx.drawImage(portrait, 0, (portrait.height - cropHeight) * 0.43, portrait.width, cropHeight, 24, 84, 250, 208)
    ctx.strokeStyle = '#b5b2aa'
    ctx.strokeRect(24, 84, 250, 208)
  }

  block('#e9e6df')
  text('DJH // 001', 24, 56, mono, '#8c2916')
  text('PASS 2026', 205, 56, mono, '#474746')
  rule(64)
  portraitBlock()
  text(profile.name, 24, 334, title, '#101010')
  text(profile.role.toUpperCase(), 24, 357, mono, '#8c2916')
  rule(369)
  text('ASSAM · INDIA', 24, 390, mono, '#474746')
  text('CS / SYSTEMS', 182, 390, mono, '#474746')
  const front = copy()

  block('#e9e6df')
  text('DJH // 001', 24, 56, mono, '#8c2916')
  text('ID PASS', 222, 56, mono, '#474746')
  rule(64)
  portraitBlock()
  const mobileTitle = '500 27px "Space Grotesk Variable", sans-serif'
  text('Dhruba Jyoti', 24, 334, mobileTitle, '#101010')
  text('Hazarika', 24, 367, mobileTitle, '#101010')
  text(profile.role.toUpperCase(), 24, 394, mono, '#8c2916')
  const mobile = copy()

  block('#242424')
  text('DJH // PERSONAL PROFILE', 24, 62, mono, '#ff7548')
  rule(76)
  text('Dhruba Jyoti', 24, 154, title, '#e9e6df')
  text('Hazarika', 24, 185, title, '#e9e6df')
  text(profile.role, 24, 231, mono, '#e9e6df')
  text(profile.location, 24, 254, mono, '#e9e6df')
  rule(328)
  text('GITHUB', 24, 354, mono, '#ff7548')
  text('github.com/' + profile.handle, 24, 380, mono, '#e9e6df')
  const back = copy()

  const fabric = textureCanvas(32, 256)
  fabric.context.fillStyle = '#222120'
  fabric.context.fillRect(0, 0, 32, 256)
  for (let offset = -32; offset < 256; offset += 6) {
    fabric.context.strokeStyle = '#363431'
    fabric.context.beginPath()
    fabric.context.moveTo(0, offset)
    fabric.context.lineTo(32, offset + 32)
    fabric.context.stroke()
  }
  fabric.context.fillStyle = '#3e3731'
  fabric.context.fillRect(1, 0, 1, 256)
  fabric.context.fillRect(30, 0, 1, 256)
  return { front, mobile, back, fabric: asTexture(fabric.canvas) }
}
