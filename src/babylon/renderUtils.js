import { CreateScreenshotUsingRenderTargetAsync } from '@babylonjs/core/Misc/screenshotTools'

export function serializePandolState(pandolState, timelineState) {
  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    shapePresetId: pandolState.shapePresetId,
    plugBoard: {
      width: pandolState.plugBoard.width,
      height: pandolState.plugBoard.height,
      spacing: pandolState.plugBoard.spacing,
      density: pandolState.plugBoard.density,
    },
    layers: pandolState.layers.map((layer) => ({
      id: layer.id,
      name: layer.name,
      width: layer.width,
      height: layer.height,
      z: layer.z,
      mask: layer.mask,
      tint: layer.tint,
      opacity: layer.opacity,
      thickness: layer.thickness,
      visible: layer.visible,
    })),
    bulbs: pandolState.bulbs.map((bulb) => ({
      id: bulb.id,
      layerId: bulb.layerId,
      gridX: bulb.gridX,
      gridY: bulb.gridY,
      position: bulb.position,
      color: bulb.color,
      intensity: bulb.intensity,
      size: bulb.size,
      effectType: bulb.effectType,
      effectParams: bulb.effectParams,
      groupId: bulb.groupId,
    })),
    groups: pandolState.groups.map((group) => ({
      id: group.id,
      name: group.name,
      color: group.color,
      visible: group.visible,
      muted: group.muted,
      bulbIds: group.bulbIds,
    })),
    timeline: {
      currentFrame: timelineState.currentFrame,
      totalFrames: timelineState.totalFrames,
      fps: timelineState.fps,
      bpm: timelineState.bpm,
      isLooping: timelineState.isLooping,
      speed: timelineState.speed,
      quantize: timelineState.quantize,
      tracks: timelineState.tracks,
    },
  }
}

export function downloadBlob(filename, blob) {
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  anchor.click()
  URL.revokeObjectURL(url)
}

export function downloadJson(filename, payload) {
  downloadBlob(filename, new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }))
}

export function downloadDataUrl(filename, dataUrl) {
  const anchor = document.createElement('a')
  anchor.href = dataUrl
  anchor.download = filename
  anchor.click()
}

export async function readJsonFile(file) {
  const text = await file.text()
  return JSON.parse(text)
}

export async function captureScreenshot(engine, camera) {
  return CreateScreenshotUsingRenderTargetAsync(
    engine,
    camera,
    { width: 1920, height: 1080 },
    'image/png',
    4,
    true,
  )
}
