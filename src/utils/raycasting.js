export function resolvePickMetadata(pickInfo) {
  const metadata = pickInfo?.pickedMesh?.metadata ?? {}
  return {
    bulbId: metadata.bulbId ?? null,
    layerId: metadata.layerId ?? null,
  }
}

export function isBulbPick(pickInfo) {
  return Boolean(resolvePickMetadata(pickInfo).bulbId)
}

export function isLayerPick(pickInfo) {
  return Boolean(resolvePickMetadata(pickInfo).layerId)
}
