import { Color3 } from '@babylonjs/core'

export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value))
}

export function clamp01(value) {
  return clamp(value, 0, 1)
}

export function hexToRgb(hex) {
  const normalized = hex.replace('#', '')
  const safe = normalized.length === 3
    ? normalized
        .split('')
        .map((digit) => digit + digit)
        .join('')
    : normalized

  const numeric = Number.parseInt(safe, 16)
  return {
    r: (numeric >> 16) & 255,
    g: (numeric >> 8) & 255,
    b: numeric & 255,
  }
}

export function rgbToHex({ r, g, b }) {
  const toHex = (value) => clamp(Math.round(value), 0, 255).toString(16).padStart(2, '0')
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`
}

export function hexToColor3(hex) {
  const { r, g, b } = hexToRgb(hex)
  return Color3.FromInts(r, g, b)
}

export function color3ToHex(color) {
  return rgbToHex({
    r: color.r * 255,
    g: color.g * 255,
    b: color.b * 255,
  })
}

export function lerp(start, end, amount) {
  return start + (end - start) * amount
}

export function blendHex(startHex, endHex, amount = 0.5) {
  const a = hexToRgb(startHex)
  const b = hexToRgb(endHex)
  return rgbToHex({
    r: lerp(a.r, b.r, amount),
    g: lerp(a.g, b.g, amount),
    b: lerp(a.b, b.b, amount),
  })
}

export function interpolateHex(startHex, endHex, amount) {
  return blendHex(startHex, endHex, amount)
}

export function rgbToHsl({ r, g, b }) {
  const red = r / 255
  const green = g / 255
  const blue = b / 255
  const max = Math.max(red, green, blue)
  const min = Math.min(red, green, blue)
  const lightness = (max + min) / 2
  const delta = max - min

  if (delta === 0) {
    return { h: 0, s: 0, l: lightness }
  }

  const saturation = lightness > 0.5 ? delta / (2 - max - min) : delta / (max + min)
  let hue

  switch (max) {
    case red:
      hue = (green - blue) / delta + (green < blue ? 6 : 0)
      break
    case green:
      hue = (blue - red) / delta + 2
      break
    default:
      hue = (red - green) / delta + 4
      break
  }

  hue /= 6
  return { h: hue * 360, s: saturation, l: lightness }
}

function hueToRgb(p, q, t) {
  let normalized = t
  if (normalized < 0) normalized += 1
  if (normalized > 1) normalized -= 1
  if (normalized < 1 / 6) return p + (q - p) * 6 * normalized
  if (normalized < 1 / 2) return q
  if (normalized < 2 / 3) return p + (q - p) * (2 / 3 - normalized) * 6
  return p
}

export function hslToRgb({ h, s, l }) {
  const hue = ((h % 360) + 360) % 360 / 360

  if (s === 0) {
    const value = l * 255
    return { r: value, g: value, b: value }
  }

  const q = l < 0.5 ? l * (1 + s) : l + s - l * s
  const p = 2 * l - q

  return {
    r: hueToRgb(p, q, hue + 1 / 3) * 255,
    g: hueToRgb(p, q, hue) * 255,
    b: hueToRgb(p, q, hue - 1 / 3) * 255,
  }
}

export function shiftHue(hex, degrees) {
  const hsl = rgbToHsl(hexToRgb(hex))
  return rgbToHex({
    ...hslToRgb({ ...hsl, h: hsl.h + degrees }),
  })
}

export function formatPercent(value) {
  return `${Math.round(clamp01(value) * 100)}%`
}
