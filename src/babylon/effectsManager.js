import { DEFAULT_EFFECT_PARAMS } from '../data/pandolConfig'
import { clamp01, shiftHue } from '../utils/colorUtils'

const TWO_PI = Math.PI * 2

export function normalizeEffectParams(effectType, effectParams = {}) {
  return {
    ...structuredClone(DEFAULT_EFFECT_PARAMS[effectType] ?? {}),
    ...effectParams,
  }
}

export function evaluateEffectState({
  color,
  intensity,
  effectType,
  effectParams,
  frame,
  fps,
  bpm,
  bulbIndex,
  groupSize,
}) {
  const params = normalizeEffectParams(effectType, effectParams)
  const time = fps > 0 ? frame / fps : 0
  const beats = bpm > 0 ? (time * bpm) / 60 : 0
  let runtimeColor = color
  let runtimeIntensity = clamp01(intensity)
  const positionOffset = { x: 0, y: 0, z: 0 }

  switch (effectType) {
    case 'pulse': {
      const envelope =
        0.45 +
        0.55 *
          (0.5 +
            0.5 *
              Math.sin(
                TWO_PI * (params.frequency ?? 2.4) * time +
                  (params.phase ?? 0) * (Math.PI / 180) +
                  bulbIndex * (params.offsetStep ?? 0.18),
              ))
      runtimeIntensity = clamp01(runtimeIntensity * (1 - params.amplitude + envelope * params.amplitude))
      break
    }
    case 'strobe': {
      const onFrames = Math.max(1, params.onFrames ?? 3)
      const offFrames = Math.max(1, params.offFrames ?? 5)
      const cycle = onFrames + offFrames
      runtimeIntensity = frame % cycle < onFrames ? runtimeIntensity : runtimeIntensity * 0.08
      break
    }
    case 'fade': {
      const duration = Math.max(1, params.duration ?? fps)
      const progress = (frame % duration) / duration
      const wave = 0.5 - 0.5 * Math.cos(progress * TWO_PI)
      runtimeIntensity =
        (params.startIntensity ?? 0.12) + ((params.endIntensity ?? runtimeIntensity) - (params.startIntensity ?? 0.12)) * wave
      break
    }
    case 'rainbow': {
      runtimeColor = shiftHue(color, beats * 120 * (params.speed ?? 1.4) + bulbIndex * 18)
      runtimeIntensity = clamp01(runtimeIntensity * 0.92)
      break
    }
    case 'chase': {
      const safeGroupSize = Math.max(1, groupSize)
      const head =
        (((Math.floor(frame * ((params.speed ?? 2) / fps) * safeGroupSize) * (params.direction ?? 1)) %
          safeGroupSize) +
          safeGroupSize) %
        safeGroupSize
      const directedDistance =
        params.direction >= 0
          ? (bulbIndex - head + safeGroupSize) % safeGroupSize
          : (head - bulbIndex + safeGroupSize) % safeGroupSize
      const glow = Math.max(0, 1 - directedDistance / Math.max(1, params.tail ?? 3))
      const sequence = params.sequence?.length ? params.sequence : [color]
      runtimeColor = sequence[(head + bulbIndex) % sequence.length]
      runtimeIntensity = clamp01(0.15 + glow * runtimeIntensity)
      break
    }
    case 'static':
    default:
      break
  }

  positionOffset.z = (params.zLift ?? 0) * runtimeIntensity
  return {
    color: runtimeColor,
    intensity: clamp01(runtimeIntensity),
    positionOffset,
    params,
  }
}
