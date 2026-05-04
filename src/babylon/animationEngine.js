import { evaluateEffectState } from './effectsManager'
import { interpolateHex, lerp } from '../utils/colorUtils'

function cubicBezier(point, p0, p1, p2, p3) {
  const inverse = 1 - point
  return (
    inverse ** 3 * p0 +
    3 * inverse ** 2 * point * p1 +
    3 * inverse * point ** 2 * p2 +
    point ** 3 * p3
  )
}

function solveBezier(t, bezier = [0.25, 0.1, 0.25, 1]) {
  let lower = 0
  let upper = 1
  let current = t

  for (let iteration = 0; iteration < 12; iteration += 1) {
    const estimate = cubicBezier(current, 0, bezier[0], bezier[2], 1)
    if (Math.abs(estimate - t) < 0.0001) {
      break
    }

    if (estimate < t) {
      lower = current
    } else {
      upper = current
    }

    current = (lower + upper) / 2
  }

  return cubicBezier(current, 0, bezier[1], bezier[3], 1)
}

export function applyEasing(easing, amount, bezier) {
  const clamped = Math.min(1, Math.max(0, amount))

  switch (easing) {
    case 'ease-in':
      return clamped ** 2
    case 'ease-out':
      return 1 - (1 - clamped) ** 2
    case 'ease-in-out':
      return clamped < 0.5
        ? 2 * clamped ** 2
        : 1 - ((-2 * clamped + 2) ** 2) / 2
    case 'bezier':
      return solveBezier(clamped, bezier)
    case 'linear':
    default:
      return clamped
  }
}

function interpolateOffset(fromOffset = {}, toOffset = {}, amount) {
  return {
    x: lerp(fromOffset.x ?? 0, toOffset.x ?? 0, amount),
    y: lerp(fromOffset.y ?? 0, toOffset.y ?? 0, amount),
    z: lerp(fromOffset.z ?? 0, toOffset.z ?? 0, amount),
  }
}

function interpolateEffectParams(fromParams = {}, toParams = {}, amount) {
  const keys = new Set([...Object.keys(fromParams), ...Object.keys(toParams)])
  const result = {}

  keys.forEach((key) => {
    const fromValue = fromParams[key]
    const toValue = toParams[key]

    if (typeof fromValue === 'number' || typeof toValue === 'number') {
      result[key] = lerp(fromValue ?? toValue ?? 0, toValue ?? fromValue ?? 0, amount)
      return
    }

    result[key] = amount < 0.5 ? fromValue ?? toValue : toValue ?? fromValue
  })

  return result
}

export function evaluateTrackAtFrame(track, frame) {
  if (!track?.keyframes?.length) {
    return null
  }

  const keyframes = [...track.keyframes].sort((left, right) => left.frame - right.frame)
  if (frame <= keyframes[0].frame) {
    return keyframes[0]
  }

  if (frame >= keyframes[keyframes.length - 1].frame) {
    return keyframes[keyframes.length - 1]
  }

  for (let index = 0; index < keyframes.length - 1; index += 1) {
    const from = keyframes[index]
    const to = keyframes[index + 1]
    if (frame < from.frame || frame > to.frame) {
      continue
    }

    const amount = (frame - from.frame) / Math.max(1, to.frame - from.frame)
    const eased = applyEasing(to.easing ?? from.easing ?? 'linear', amount, to.bezier ?? from.bezier)
    return {
      frame,
      intensity:
        from.intensity !== undefined || to.intensity !== undefined
          ? lerp(from.intensity ?? to.intensity ?? 1, to.intensity ?? from.intensity ?? 1, eased)
          : undefined,
      color: from.color && to.color ? interpolateHex(from.color, to.color, eased) : from.color ?? to.color,
      effectType: eased < 0.5 ? from.effectType ?? to.effectType : to.effectType ?? from.effectType,
      effectParams: interpolateEffectParams(from.effectParams, to.effectParams, eased),
      easing: to.easing ?? from.easing ?? 'linear',
      offset: interpolateOffset(from.offset, to.offset, eased),
    }
  }

  return keyframes[0]
}

function mergeTrackState(baseState, trackState) {
  if (!trackState) {
    return baseState
  }

  return {
    ...baseState,
    color: trackState.color ?? baseState.color,
    intensity: trackState.intensity ?? baseState.intensity,
    effectType: trackState.effectType ?? baseState.effectType,
    effectParams: {
      ...baseState.effectParams,
      ...trackState.effectParams,
    },
    offset: {
      x: (baseState.offset?.x ?? 0) + (trackState.offset?.x ?? 0),
      y: (baseState.offset?.y ?? 0) + (trackState.offset?.y ?? 0),
      z: (baseState.offset?.z ?? 0) + (trackState.offset?.z ?? 0),
    },
  }
}

export function buildRuntimeLookup({ bulbs, groups, tracks, frame, fps, bpm }) {
  const runtime = new Map()
  const groupsById = new Map(groups.map((group) => [group.id, group]))
  const tracksByTarget = new Map(tracks.map((track) => [track.targetId, track]))
  const bulbsByGroup = new Map()

  bulbs.forEach((bulb) => {
    const collection = bulbsByGroup.get(bulb.groupId) ?? []
    collection.push(bulb)
    bulbsByGroup.set(bulb.groupId, collection)
  })

  bulbsByGroup.forEach((collection) => {
    collection.sort((left, right) => {
      if (left.layerId === right.layerId) {
        if (left.gridY === right.gridY) {
          return left.gridX - right.gridX
        }
        return left.gridY - right.gridY
      }
      return left.layerId.localeCompare(right.layerId)
    })
  })

  bulbs.forEach((bulb) => {
    const group = groupsById.get(bulb.groupId)
    const groupBulbs = bulbsByGroup.get(bulb.groupId) ?? [bulb]
    const bulbIndex = groupBulbs.findIndex((candidate) => candidate.id === bulb.id)
    const groupTrackState = evaluateTrackAtFrame(tracksByTarget.get(bulb.groupId), frame)
    const bulbTrackState = evaluateTrackAtFrame(tracksByTarget.get(bulb.id), frame)

    let merged = {
      color: bulb.color,
      intensity: bulb.intensity,
      effectType: bulb.effectType,
      effectParams: bulb.effectParams,
      offset: { x: 0, y: 0, z: 0 },
    }

    merged = mergeTrackState(merged, groupTrackState)
    merged = mergeTrackState(merged, bulbTrackState)

    const effectState = evaluateEffectState({
      color: merged.color,
      intensity: merged.intensity,
      effectType: merged.effectType,
      effectParams: merged.effectParams,
      frame,
      fps,
      bpm,
      bulbIndex: Math.max(0, bulbIndex),
      groupSize: groupBulbs.length,
    })

    const visible = group?.visible ?? true
    const muted = group?.muted ?? false
    runtime.set(bulb.id, {
      color: effectState.color,
      intensity: visible && !muted ? effectState.intensity : 0,
      effectType: merged.effectType,
      size: bulb.size,
      position: {
        x: bulb.position.x + (merged.offset?.x ?? 0) + effectState.positionOffset.x,
        y: bulb.position.y + (merged.offset?.y ?? 0) + effectState.positionOffset.y,
        z: bulb.position.z + (merged.offset?.z ?? 0) + effectState.positionOffset.z,
      },
    })
  })

  return runtime
}
