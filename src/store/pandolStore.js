import { create } from 'zustand'
import { nanoid } from 'nanoid'
import { DEFAULT_EFFECT_PARAMS, DEFAULT_GROUPS } from '../data/pandolConfig'
import { SHAPE_PRESETS } from '../data/shapePresets'
import { blendHex, clamp01, hexToRgb, lerp } from '../utils/colorUtils'
import {
  cellKey,
  getBulbPositionFromCell,
  getCellsInRadius,
  isCellInsideMask,
  makeOccupiedMap,
} from '../utils/gridSnapping'

const DEFAULT_PRESET_ID = SHAPE_PRESETS[0].id
const DEFAULT_DENSITY = 8

function createEffectParams(effectType) {
  return structuredClone(DEFAULT_EFFECT_PARAMS[effectType] ?? {})
}

function createLayersFromPreset(presetId) {
  const preset = SHAPE_PRESETS.find((item) => item.id === presetId) ?? SHAPE_PRESETS[0]
  return preset.layers.map((layer, index) => ({
    id: `${preset.id}-layer-${index}-${nanoid(4)}`,
    name: layer.name,
    width: layer.width,
    height: layer.height,
    z: layer.z,
    mask: layer.mask,
    tint: layer.tint,
    opacity: 0.94,
    thickness: 0.18,
    visible: true,
  }))
}

function createGroups() {
  return DEFAULT_GROUPS.map((group) => ({
    ...group,
    bulbIds: [],
    visible: true,
    muted: false,
  }))
}

function syncGroups(groups, bulbs) {
  return groups.map((group) => ({
    ...group,
    bulbIds: bulbs.filter((bulb) => bulb.groupId === group.id).map((bulb) => bulb.id),
  }))
}

function resolveLayerMap(layers) {
  return new Map(layers.map((layer) => [layer.id, layer]))
}

function repositionBulb(bulb, layers, density) {
  const layerMap = resolveLayerMap(layers)
  const layer = layerMap.get(bulb.layerId) ?? layers[0]
  const clampedX = Math.max(0, Math.min(density - 1, bulb.gridX))
  const clampedY = Math.max(0, Math.min(density - 1, bulb.gridY))
  const fallbackCell = isCellInsideMask(layer.mask, clampedX, clampedY, density)
    ? { gridX: clampedX, gridY: clampedY }
    : findNearestOpenCell(layer, density, clampedX, clampedY)

  const position = getBulbPositionFromCell(layer, density, fallbackCell.gridX, fallbackCell.gridY, bulb.size)
  return {
    ...bulb,
    layerId: layer.id,
    gridX: fallbackCell.gridX,
    gridY: fallbackCell.gridY,
    position,
  }
}

function repositionBulbs(bulbs, layers, density) {
  return bulbs.map((bulb) => repositionBulb(bulb, layers, density))
}

function findNearestOpenCell(layer, density, preferredX, preferredY, occupiedMap, ignoreBulbId) {
  const maxRadius = Math.max(1, density)
  const blockers = occupiedMap ?? new Map()

  for (let radius = 0; radius <= maxRadius; radius += 1) {
    for (let y = preferredY - radius; y <= preferredY + radius; y += 1) {
      for (let x = preferredX - radius; x <= preferredX + radius; x += 1) {
        if (x < 0 || y < 0 || x >= density || y >= density) {
          continue
        }

        if (!isCellInsideMask(layer.mask, x, y, density)) {
          continue
        }

        const occupant = blockers.get(cellKey(layer.id, x, y))
        if (!occupant || occupant === ignoreBulbId) {
          return { gridX: x, gridY: y }
        }
      }
    }
  }

  return {
    gridX: Math.max(0, Math.min(density - 1, preferredX)),
    gridY: Math.max(0, Math.min(density - 1, preferredY)),
  }
}

function createDemoBulbs(layers, groups, density) {
  const candidateCells = [
    [1, 1],
    [density - 2, 1],
    [1, density - 2],
    [density - 2, density - 2],
    [Math.floor((density - 1) / 2), 1],
    [Math.floor((density - 1) / 2), density - 2],
    [1, Math.floor((density - 1) / 2)],
    [density - 2, Math.floor((density - 1) / 2)],
    [Math.floor((density - 1) / 2), Math.floor((density - 1) / 2)],
  ]

  const bulbs = []
  const occupied = new Map()

  layers.forEach((layer, layerIndex) => {
    groups.forEach((group, groupIndex) => {
      const preferred = candidateCells[(layerIndex * 3 + groupIndex) % candidateCells.length]
      const nearest = findNearestOpenCell(layer, density, preferred[0], preferred[1], occupied)
      const size = 0.2 + ((layerIndex + groupIndex) % 3) * 0.03
      const effectType = groupIndex % 2 === 0 ? 'pulse' : layerIndex % 2 === 0 ? 'fade' : 'chase'
      const effectParams = createEffectParams(effectType)
      const bulb = {
        id: nanoid(10),
        layerId: layer.id,
        gridX: nearest.gridX,
        gridY: nearest.gridY,
        position: getBulbPositionFromCell(layer, density, nearest.gridX, nearest.gridY, size),
        color: group.color,
        intensity: 0.78 + layerIndex * 0.04,
        size,
        effectType,
        effectParams,
        groupId: group.id,
      }

      occupied.set(cellKey(layer.id, nearest.gridX, nearest.gridY), bulb.id)
      bulbs.push(bulb)
    })
  })

  return bulbs
}

function createInitialModel() {
  const layers = createLayersFromPreset(DEFAULT_PRESET_ID)
  const groups = createGroups()
  const bulbs = createDemoBulbs(layers, groups, DEFAULT_DENSITY)

  return {
    layers,
    groups: syncGroups(groups, bulbs),
    bulbs,
  }
}

function colorDistance(colorA, colorB) {
  const a = hexToRgb(colorA)
  const b = hexToRgb(colorB)
  return Math.sqrt((a.r - b.r) ** 2 + (a.g - b.g) ** 2 + (a.b - b.b) ** 2)
}

function applyBulbPatch(bulb, patch, layers, density) {
  const nextEffectType = patch.effectType ?? bulb.effectType
  const merged = {
    ...bulb,
    ...patch,
    effectType: nextEffectType,
    effectParams: patch.effectParams
      ? { ...bulb.effectParams, ...patch.effectParams }
      : patch.effectType && !patch.keepEffectParams
        ? createEffectParams(nextEffectType)
        : bulb.effectParams,
  }

  return repositionBulb(merged, layers, density)
}

const initialModel = createInitialModel()

export const usePandolStore = create((set, get) => ({
  scene: null,
  camera: null,
  engine: null,
  baseMesh: null,
  sceneReady: false,
  renderMode: 'editor',
  shapePresetId: DEFAULT_PRESET_ID,
  customMeshSource: null,
  plugBoard: {
    width: 18,
    height: 18,
    spacing: 1,
    density: DEFAULT_DENSITY,
    occupiedPositions: Array.from(makeOccupiedMap(initialModel.bulbs).keys()),
  },
  layers: initialModel.layers,
  bulbs: initialModel.bulbs,
  groups: initialModel.groups,
  selectedBulbIds: [],
  activeLayerId: initialModel.layers[0]?.id ?? null,
  activeGroupId: initialModel.groups[0]?.id ?? null,
  hoveredCell: null,
  contextMenu: {
    visible: false,
    x: 0,
    y: 0,
    bulbId: null,
  },
  tool: 'place',
  brushSize: 1,
  paintStrength: 0.75,
  bulbDraft: {
    color: initialModel.groups[0]?.color ?? '#29d7ff',
    intensity: 0.85,
    size: 0.22,
    effectType: 'pulse',
    effectParams: createEffectParams('pulse'),
    groupId: initialModel.groups[0]?.id ?? null,
  },

  setSceneResources: ({ scene, camera, engine, baseMesh }) =>
    set({
      scene,
      camera,
      engine,
      baseMesh,
      sceneReady: Boolean(scene && camera && engine),
    }),

  setRenderMode: (renderMode) => set({ renderMode }),
  setHoveredCell: (hoveredCell) => set({ hoveredCell }),
  setContextMenu: (contextMenu) => set({ contextMenu }),
  closeContextMenu: () =>
    set((state) => ({
      contextMenu: {
        ...state.contextMenu,
        visible: false,
      },
    })),
  setTool: (tool) => set({ tool }),
  setBrushSize: (brushSize) => set({ brushSize }),
  setPaintStrength: (paintStrength) => set({ paintStrength }),

  setActiveLayer: (activeLayerId) => set({ activeLayerId }),

  setActiveGroup: (activeGroupId) =>
    set((state) => {
      const group = state.groups.find((item) => item.id === activeGroupId)
      if (!group) {
        return {}
      }

      return {
        activeGroupId,
        bulbDraft: {
          ...state.bulbDraft,
          color: group.color,
          groupId: group.id,
        },
      }
    }),

  setBulbDraft: (patch) =>
    set((state) => {
      const nextEffectType = patch.effectType ?? state.bulbDraft.effectType
      const effectParams = patch.effectParams
        ? { ...state.bulbDraft.effectParams, ...patch.effectParams }
        : patch.effectType
          ? createEffectParams(nextEffectType)
          : state.bulbDraft.effectParams

      return {
        bulbDraft: {
          ...state.bulbDraft,
          ...patch,
          effectType: nextEffectType,
          effectParams,
        },
      }
    }),

  setGridDensity: (density) =>
    set((state) => {
      const normalizedDensity = Number(density)
      const bulbs = repositionBulbs(state.bulbs, state.layers, normalizedDensity)
      return {
        plugBoard: {
          ...state.plugBoard,
          density: normalizedDensity,
          occupiedPositions: Array.from(makeOccupiedMap(bulbs).keys()),
        },
        bulbs,
        groups: syncGroups(state.groups, bulbs),
      }
    }),

  moveLayer: (layerId, z) =>
    set((state) => {
      const layers = state.layers.map((layer) =>
        layer.id === layerId
          ? {
              ...layer,
              z: Number(z),
            }
          : layer,
      )
      const bulbs = repositionBulbs(state.bulbs, layers, state.plugBoard.density)
      return {
        layers,
        bulbs,
        groups: syncGroups(state.groups, bulbs),
        plugBoard: {
          ...state.plugBoard,
          occupiedPositions: Array.from(makeOccupiedMap(bulbs).keys()),
        },
      }
    }),

  setCustomMeshSource: (customMeshSource) => set({ customMeshSource }),
  clearCustomMeshSource: () => set({ customMeshSource: null }),

  clearSelection: () => set({ selectedBulbIds: [] }),

  selectBulb: (bulbId, additive = false) =>
    set((state) => {
      if (!additive) {
        return { selectedBulbIds: bulbId ? [bulbId] : [] }
      }

      const selected = new Set(state.selectedBulbIds)
      if (selected.has(bulbId)) {
        selected.delete(bulbId)
      } else if (bulbId) {
        selected.add(bulbId)
      }

      return { selectedBulbIds: Array.from(selected) }
    }),

  addBulb: ({ layerId, gridX, gridY, replaceExisting = false } = {}) => {
    const state = get()
    const density = state.plugBoard.density
    const layer = state.layers.find((item) => item.id === layerId) ?? state.layers[0]
    if (!layer) {
      return null
    }

    if (!isCellInsideMask(layer.mask, gridX, gridY, density)) {
      return null
    }

    const occupied = makeOccupiedMap(state.bulbs)
    const key = cellKey(layer.id, gridX, gridY)
    const occupantId = occupied.get(key)

    if (occupantId && !replaceExisting) {
      set({ selectedBulbIds: [occupantId] })
      return occupantId
    }

    if (occupantId && replaceExisting) {
      get().updateBulb(occupantId, {
        color: state.bulbDraft.color,
        intensity: state.bulbDraft.intensity,
        size: state.bulbDraft.size,
        effectType: state.bulbDraft.effectType,
        effectParams: state.bulbDraft.effectParams,
        groupId: state.activeGroupId,
      })
      return occupantId
    }

    const bulb = {
      id: nanoid(10),
      layerId: layer.id,
      gridX,
      gridY,
      position: getBulbPositionFromCell(layer, density, gridX, gridY, state.bulbDraft.size),
      color: state.bulbDraft.color,
      intensity: clamp01(state.bulbDraft.intensity),
      size: state.bulbDraft.size,
      effectType: state.bulbDraft.effectType,
      effectParams: structuredClone(state.bulbDraft.effectParams),
      groupId: state.activeGroupId,
    }

    const bulbs = [...state.bulbs, bulb]
    const groups = syncGroups(state.groups, bulbs)
    set({
      bulbs,
      groups,
      selectedBulbIds: [bulb.id],
      plugBoard: {
        ...state.plugBoard,
        occupiedPositions: Array.from(makeOccupiedMap(bulbs).keys()),
      },
    })
    return bulb.id
  },

  updateBulb: (bulbId, patch) =>
    set((state) => {
      const bulbs = state.bulbs.map((bulb) =>
        bulb.id === bulbId ? applyBulbPatch(bulb, patch, state.layers, state.plugBoard.density) : bulb,
      )

      return {
        bulbs,
        groups: syncGroups(state.groups, bulbs),
        plugBoard: {
          ...state.plugBoard,
          occupiedPositions: Array.from(makeOccupiedMap(bulbs).keys()),
        },
      }
    }),

  updateSelectedBulbs: (patch) =>
    set((state) => {
      const selected = new Set(state.selectedBulbIds)
      if (selected.size === 0) {
        return {}
      }

      const bulbs = state.bulbs.map((bulb) =>
        selected.has(bulb.id) ? applyBulbPatch(bulb, patch, state.layers, state.plugBoard.density) : bulb,
      )

      return {
        bulbs,
        groups: syncGroups(state.groups, bulbs),
        bulbDraft: {
          ...state.bulbDraft,
          ...patch,
          effectParams: patch.effectParams
            ? { ...state.bulbDraft.effectParams, ...patch.effectParams }
            : state.bulbDraft.effectParams,
        },
        plugBoard: {
          ...state.plugBoard,
          occupiedPositions: Array.from(makeOccupiedMap(bulbs).keys()),
        },
      }
    }),

  moveBulb: (bulbId, layerId, gridX, gridY) =>
    set((state) => {
      const density = state.plugBoard.density
      const layer = state.layers.find((item) => item.id === layerId)
      if (!layer || !isCellInsideMask(layer.mask, gridX, gridY, density)) {
        return {}
      }

      const occupied = makeOccupiedMap(state.bulbs)
      const existing = occupied.get(cellKey(layer.id, gridX, gridY))
      if (existing && existing !== bulbId) {
        return {}
      }

      const bulbs = state.bulbs.map((bulb) =>
        bulb.id === bulbId
          ? applyBulbPatch(
              bulb,
              { layerId: layer.id, gridX, gridY },
              state.layers,
              density,
            )
          : bulb,
      )

      return {
        bulbs,
        groups: syncGroups(state.groups, bulbs),
        plugBoard: {
          ...state.plugBoard,
          occupiedPositions: Array.from(makeOccupiedMap(bulbs).keys()),
        },
      }
    }),

  removeBulb: (bulbId) =>
    set((state) => {
      const bulbs = state.bulbs.filter((bulb) => bulb.id !== bulbId)
      return {
        bulbs,
        groups: syncGroups(state.groups, bulbs),
        selectedBulbIds: state.selectedBulbIds.filter((id) => id !== bulbId),
        plugBoard: {
          ...state.plugBoard,
          occupiedPositions: Array.from(makeOccupiedMap(bulbs).keys()),
        },
      }
    }),

  removeSelectedBulbs: () =>
    set((state) => {
      const selected = new Set(state.selectedBulbIds)
      const bulbs = state.bulbs.filter((bulb) => !selected.has(bulb.id))
      return {
        bulbs,
        groups: syncGroups(state.groups, bulbs),
        selectedBulbIds: [],
        plugBoard: {
          ...state.plugBoard,
          occupiedPositions: Array.from(makeOccupiedMap(bulbs).keys()),
        },
      }
    }),

  cloneBulb: (bulbId) => {
    const state = get()
    const source = state.bulbs.find((bulb) => bulb.id === bulbId)
    if (!source) {
      return null
    }

    const layer = state.layers.find((item) => item.id === source.layerId)
    if (!layer) {
      return null
    }

    const occupied = makeOccupiedMap(state.bulbs)
    const nextCell = findNearestOpenCell(
      layer,
      state.plugBoard.density,
      source.gridX + 1,
      source.gridY + 1,
      occupied,
    )

    const clone = {
      ...source,
      id: nanoid(10),
      gridX: nextCell.gridX,
      gridY: nextCell.gridY,
      position: getBulbPositionFromCell(layer, state.plugBoard.density, nextCell.gridX, nextCell.gridY, source.size),
    }

    const bulbs = [...state.bulbs, clone]
    const groups = syncGroups(state.groups, bulbs)
    set({
      bulbs,
      groups,
      selectedBulbIds: [clone.id],
      plugBoard: {
        ...state.plugBoard,
        occupiedPositions: Array.from(makeOccupiedMap(bulbs).keys()),
      },
    })
    return clone.id
  },

  bulkPaintRegion: ({ layerId, gridX, gridY, radius = 1, fillEmpty = false } = {}) =>
    set((state) => {
      const layer = state.layers.find((item) => item.id === layerId)
      if (!layer) {
        return {}
      }

      const density = state.plugBoard.density
      const draft = state.bulbDraft
      const cells = getCellsInRadius(layer, gridX, gridY, radius, density)
      const selected = new Set(cells.map((cell) => cellKey(layer.id, cell.gridX, cell.gridY)))
      const occupied = makeOccupiedMap(state.bulbs)
      let bulbs = state.bulbs.map((bulb) => {
        const key = cellKey(bulb.layerId, bulb.gridX, bulb.gridY)
        if (bulb.layerId !== layer.id || !selected.has(key)) {
          return bulb
        }

        return applyBulbPatch(
          bulb,
          {
            color: blendHex(bulb.color, draft.color, state.paintStrength),
            intensity: lerp(bulb.intensity, draft.intensity, state.paintStrength),
            size: lerp(bulb.size, draft.size, state.paintStrength * 0.7),
            effectType: draft.effectType,
            effectParams: draft.effectParams,
            groupId: draft.groupId,
          },
          state.layers,
          density,
        )
      })

      if (fillEmpty) {
        cells.forEach((cell) => {
          const key = cellKey(layer.id, cell.gridX, cell.gridY)
          if (occupied.has(key)) {
            return
          }

          bulbs.push({
            id: nanoid(10),
            layerId: layer.id,
            gridX: cell.gridX,
            gridY: cell.gridY,
            position: getBulbPositionFromCell(layer, density, cell.gridX, cell.gridY, draft.size),
            color: draft.color,
            intensity: draft.intensity,
            size: draft.size,
            effectType: draft.effectType,
            effectParams: structuredClone(draft.effectParams),
            groupId: draft.groupId,
          })
        })
      }

      bulbs = repositionBulbs(bulbs, state.layers, density)
      return {
        bulbs,
        groups: syncGroups(state.groups, bulbs),
        plugBoard: {
          ...state.plugBoard,
          occupiedPositions: Array.from(makeOccupiedMap(bulbs).keys()),
        },
      }
    }),

  createGroup: (partial = {}) =>
    set((state) => {
      const group = {
        id: partial.id ?? nanoid(8),
        name: partial.name ?? `Group_${state.groups.length + 1}`,
        color: partial.color ?? state.bulbDraft.color,
        bulbIds: [],
        visible: true,
        muted: false,
      }

      return {
        groups: [...state.groups, group],
        activeGroupId: group.id,
        bulbDraft: {
          ...state.bulbDraft,
          groupId: group.id,
          color: group.color,
        },
      }
    }),

  updateGroup: (groupId, patch) =>
    set((state) => {
      const groups = state.groups.map((group) =>
        group.id === groupId ? { ...group, ...patch } : group,
      )

      return {
        groups: syncGroups(groups, state.bulbs),
        bulbDraft:
          state.activeGroupId === groupId && patch.color
            ? {
                ...state.bulbDraft,
                color: patch.color,
              }
            : state.bulbDraft,
      }
    }),

  deleteGroup: (groupId) =>
    set((state) => {
      const fallback = state.groups.find((group) => group.id !== groupId)
      if (!fallback) {
        return {}
      }

      const bulbs = state.bulbs.map((bulb) =>
        bulb.groupId === groupId
          ? {
              ...bulb,
              groupId: fallback.id,
            }
          : bulb,
      )

      const groups = syncGroups(
        state.groups.filter((group) => group.id !== groupId),
        bulbs,
      )

      return {
        bulbs,
        groups,
        activeGroupId: state.activeGroupId === groupId ? fallback.id : state.activeGroupId,
      }
    }),

  assignSelectedToGroup: (groupId) =>
    set((state) => {
      const selected = new Set(state.selectedBulbIds)
      if (selected.size === 0) {
        return {}
      }

      const bulbs = state.bulbs.map((bulb) =>
        selected.has(bulb.id)
          ? {
              ...bulb,
              groupId,
            }
          : bulb,
      )

      return {
        bulbs,
        groups: syncGroups(state.groups, bulbs),
        activeGroupId: groupId,
      }
    }),

  selectGroup: (groupId) =>
    set((state) => {
      const group = state.groups.find((item) => item.id === groupId)
      if (!group) {
        return {}
      }

      return {
        activeGroupId: groupId,
        selectedBulbIds: [...group.bulbIds],
      }
    }),

  selectByColor: (targetColor) =>
    set((state) => {
      const color = targetColor ?? state.bulbDraft.color
      return {
        selectedBulbIds: state.bulbs
          .filter((bulb) => colorDistance(bulb.color, color) < 48)
          .map((bulb) => bulb.id),
      }
    }),

  selectNearby: (radius = null) =>
    set((state) => {
      const anchor = state.bulbs.find((bulb) => bulb.id === state.selectedBulbIds[0])
      if (!anchor) {
        return {}
      }

      const limit = radius ?? state.brushSize + 1
      return {
        selectedBulbIds: state.bulbs
          .filter((bulb) => {
            if (bulb.layerId !== anchor.layerId) {
              return false
            }

            const distance = Math.sqrt((bulb.gridX - anchor.gridX) ** 2 + (bulb.gridY - anchor.gridY) ** 2)
            return distance <= limit
          })
          .map((bulb) => bulb.id),
      }
    }),

  clearBulbs: () =>
    set((state) => ({
      bulbs: [],
      groups: syncGroups(state.groups, []),
      selectedBulbIds: [],
      plugBoard: {
        ...state.plugBoard,
        occupiedPositions: [],
      },
    })),

  seedDemoScene: () =>
    set((state) => {
      const bulbs = createDemoBulbs(state.layers, state.groups, state.plugBoard.density)
      return {
        bulbs,
        groups: syncGroups(state.groups, bulbs),
        selectedBulbIds: [],
        plugBoard: {
          ...state.plugBoard,
          occupiedPositions: Array.from(makeOccupiedMap(bulbs).keys()),
        },
      }
    }),

  applyShapePreset: (shapePresetId) =>
    set((state) => {
      const layers = createLayersFromPreset(shapePresetId)
      const bulbs = createDemoBulbs(layers, state.groups, state.plugBoard.density)
      return {
        shapePresetId,
        layers,
        bulbs,
        groups: syncGroups(state.groups, bulbs),
        activeLayerId: layers[0]?.id ?? null,
        selectedBulbIds: [],
        hoveredCell: null,
        plugBoard: {
          ...state.plugBoard,
          occupiedPositions: Array.from(makeOccupiedMap(bulbs).keys()),
        },
      }
    }),

  resetProject: () =>
    set((state) => {
      const layers = createLayersFromPreset(state.shapePresetId)
      return {
        layers,
        bulbs: [],
        groups: syncGroups(createGroups(), []),
        activeLayerId: layers[0]?.id ?? null,
        activeGroupId: DEFAULT_GROUPS[0].id,
        selectedBulbIds: [],
        hoveredCell: null,
        customMeshSource: null,
        plugBoard: {
          ...state.plugBoard,
          occupiedPositions: [],
        },
        bulbDraft: {
          ...state.bulbDraft,
          color: DEFAULT_GROUPS[0].color,
          groupId: DEFAULT_GROUPS[0].id,
          effectType: 'pulse',
          effectParams: createEffectParams('pulse'),
        },
      }
    }),

  importPandol: (payload) =>
    set((state) => {
      const groups = (payload.groups ?? createGroups()).map((group) => ({
        visible: true,
        muted: false,
        bulbIds: [],
        ...group,
      }))

      const layers =
        payload.layers?.map((layer, index) => ({
          thickness: 0.18,
          opacity: 0.94,
          visible: true,
          id: layer.id ?? `import-layer-${index}-${nanoid(4)}`,
          ...layer,
        })) ?? createLayersFromPreset(payload.shapePresetId ?? state.shapePresetId)

      const density = payload.plugBoard?.density ?? state.plugBoard.density
      const bulbs = repositionBulbs(
        (payload.bulbs ?? []).map((bulb) => ({
          size: 0.22,
          effectType: 'static',
          effectParams: createEffectParams('static'),
          ...bulb,
        })),
        layers,
        density,
      )

      const syncedGroups = syncGroups(groups, bulbs)
      const activeGroupId = syncedGroups[0]?.id ?? null

      return {
        shapePresetId: payload.shapePresetId ?? state.shapePresetId,
        layers,
        bulbs,
        groups: syncedGroups,
        activeLayerId: layers[0]?.id ?? null,
        activeGroupId,
        selectedBulbIds: [],
        hoveredCell: null,
        plugBoard: {
          ...state.plugBoard,
          ...(payload.plugBoard ?? {}),
          density,
          occupiedPositions: Array.from(makeOccupiedMap(bulbs).keys()),
        },
        bulbDraft: {
          ...state.bulbDraft,
          color: syncedGroups[0]?.color ?? state.bulbDraft.color,
          groupId: activeGroupId,
        },
      }
    }),
}))
