import { clamp } from './colorUtils'

export function cellKey(layerId, gridX, gridY) {
  return `${layerId}:${gridX}:${gridY}`
}

export function isCellInsideMask(mask, gridX, gridY, density) {
  if (density <= 1) {
    return true
  }

  const normalizedX = (gridX / (density - 1)) * 2 - 1
  const normalizedY = (gridY / (density - 1)) * 2 - 1
  const radialDistance = Math.sqrt(normalizedX ** 2 + normalizedY ** 2)

  switch (mask) {
    case 'circle':
      return radialDistance <= 1
    case 'ring':
      return radialDistance >= 0.42 && radialDistance <= 1
    case 'diamond':
      return Math.abs(normalizedX) + Math.abs(normalizedY) <= 1.08
    case 'cross':
      return Math.abs(normalizedX) <= 0.34 || Math.abs(normalizedY) <= 0.34
    case 'rect':
    default:
      return true
  }
}

export function getCellSpacing(layer, density) {
  const steps = Math.max(1, density - 1)
  return {
    x: layer.width / steps,
    y: layer.height / steps,
  }
}

export function getBulbPositionFromCell(layer, density, gridX, gridY, bulbSize = 0.22) {
  const halfWidth = layer.width / 2
  const halfHeight = layer.height / 2
  const spacing = getCellSpacing(layer, density)

  return {
    x: -halfWidth + spacing.x * gridX,
    y: -halfHeight + spacing.y * gridY,
    z: layer.z + (layer.thickness ?? 0.18) * 0.5 + bulbSize * 0.9,
  }
}

export function snapPointToGrid(point, layer, density, bulbSize = 0.22) {
  const halfWidth = layer.width / 2
  const halfHeight = layer.height / 2
  const normalizedX = clamp((point.x + halfWidth) / layer.width, 0, 1)
  const normalizedY = clamp((point.y + halfHeight) / layer.height, 0, 1)
  const gridX = Math.round(normalizedX * (density - 1))
  const gridY = Math.round(normalizedY * (density - 1))
  const valid = isCellInsideMask(layer.mask, gridX, gridY, density)
  const position = getBulbPositionFromCell(layer, density, gridX, gridY, bulbSize)

  return {
    gridX,
    gridY,
    valid,
    position,
    key: cellKey(layer.id, gridX, gridY),
  }
}

export function makeOccupiedMap(bulbs) {
  return new Map(
    bulbs.map((bulb) => [cellKey(bulb.layerId, bulb.gridX, bulb.gridY), bulb.id]),
  )
}

export function getCellsInRadius(layer, centerX, centerY, radius, density) {
  const cells = []
  const span = Math.max(0, Math.round(radius))

  for (let y = centerY - span; y <= centerY + span; y += 1) {
    for (let x = centerX - span; x <= centerX + span; x += 1) {
      if (x < 0 || x >= density || y < 0 || y >= density) {
        continue
      }

      const distance = Math.sqrt((x - centerX) ** 2 + (y - centerY) ** 2)
      if (distance <= span && isCellInsideMask(layer.mask, x, y, density)) {
        cells.push({ gridX: x, gridY: y, distance })
      }
    }
  }

  return cells
}
