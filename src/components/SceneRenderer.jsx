import { useEffect, useRef, useState } from 'react'
import { Color3, PointerEventTypes, SceneLoader, TransformNode } from '@babylonjs/core'
import '@babylonjs/loaders'
import { buildRuntimeLookup } from '../babylon/animationEngine'
import { createBulbManager } from '../babylon/bulbManager'
import { createLayerMesh, initializeScene } from '../babylon/sceneSetup'
import { usePandolStore } from '../store/pandolStore'
import { useTimelineStore } from '../store/timelineStore'
import { cellKey, makeOccupiedMap, snapPointToGrid } from '../utils/gridSnapping'
import { resolvePickMetadata } from '../utils/raycasting'

function SceneRenderer() {
  const canvasRef = useRef(null)
  const sceneRef = useRef(null)
  const engineRef = useRef(null)
  const cameraRef = useRef(null)
  const shadowGeneratorRef = useRef(null)
  const hoverIndicatorRef = useRef(null)
  const baseRootRef = useRef(null)
  const layerMeshesRef = useRef(new Map())
  const bulbManagerRef = useRef(null)
  const importedRootRef = useRef(null)
  const observerRef = useRef(null)
  const dragRef = useRef({ bulbId: null })
  const paintRef = useRef({ active: false, lastKey: null })
  const [stats, setStats] = useState({
    fps: 0,
    bulbs: 0,
    layers: 0,
    frame: 0,
  })

  const layers = usePandolStore((state) => state.layers)
  const density = usePandolStore((state) => state.plugBoard.density)
  const activeLayerId = usePandolStore((state) => state.activeLayerId)
  const selectedBulbIds = usePandolStore((state) => state.selectedBulbIds)
  const customMeshSource = usePandolStore((state) => state.customMeshSource)
  const renderMode = usePandolStore((state) => state.renderMode)

  useEffect(() => {
    if (!canvasRef.current) {
      return undefined
    }

    const resources = initializeScene(canvasRef.current)
    sceneRef.current = resources.scene
    engineRef.current = resources.engine
    cameraRef.current = resources.camera
    shadowGeneratorRef.current = resources.shadowGenerator
    hoverIndicatorRef.current = resources.hoverIndicator
    baseRootRef.current = resources.baseRoot
    bulbManagerRef.current = createBulbManager(resources.scene, resources.shadowGenerator)
    importedRootRef.current = new TransformNode('imported-reference-root', resources.scene)
    importedRootRef.current.position.z = -12
    resources.scene.activeCamera = resources.camera

    usePandolStore.getState().setSceneResources({
      scene: resources.scene,
      camera: resources.camera,
      engine: resources.engine,
      baseMesh: resources.baseRoot,
    })

    const resize = () => resources.engine.resize()
    window.addEventListener('resize', resize)
    canvasRef.current.addEventListener('contextmenu', (event) => event.preventDefault())

    resources.engine.runRenderLoop(() => {
      const timelineState = useTimelineStore.getState()
      if (timelineState.isPlaying) {
        timelineState.advanceByDelta(resources.engine.getDeltaTime())
      }

      const pandolState = usePandolStore.getState()
      const runtimeLookup = buildRuntimeLookup({
        bulbs: pandolState.bulbs,
        groups: pandolState.groups,
        tracks: useTimelineStore.getState().tracks,
        frame: useTimelineStore.getState().currentFrame,
        fps: useTimelineStore.getState().fps,
        bpm: useTimelineStore.getState().bpm,
      })

      bulbManagerRef.current?.sync({
        bulbs: pandolState.bulbs,
        runtimeLookup,
        selectedBulbIds: pandolState.selectedBulbIds,
        camera: resources.camera,
      })

      resources.scene.render()
    })

    const updateStats = window.setInterval(() => {
      setStats({
        fps: Math.round(resources.engine.getFps()),
        bulbs: usePandolStore.getState().bulbs.length,
        layers: usePandolStore.getState().layers.length,
        frame: Math.round(useTimelineStore.getState().currentFrame),
      })
    }, 250)

    const computeHover = (pickInfo, forceLayerId = null) => {
      const state = usePandolStore.getState()
      const pointerLayerId = forceLayerId ?? resolvePickMetadata(pickInfo).layerId
      const layer = state.layers.find((item) => item.id === pointerLayerId)
      if (!layer || !pickInfo?.pickedPoint) {
        return null
      }

      const hover = snapPointToGrid(
        {
          x: pickInfo.pickedPoint.x,
          y: pickInfo.pickedPoint.y,
        },
        layer,
        state.plugBoard.density,
        state.bulbDraft.size,
      )

      const occupied = makeOccupiedMap(state.bulbs)
      const occupantId = occupied.get(cellKey(layer.id, hover.gridX, hover.gridY))
      const valid = hover.valid && (!occupantId || occupantId === dragRef.current.bulbId)

      return {
        ...hover,
        layerId: layer.id,
        occupiedBy: occupantId ?? null,
        valid,
      }
    }

    const showHover = (hover) => {
      const indicator = hoverIndicatorRef.current
      if (!indicator || !hover || !hover.valid) {
        if (indicator) {
          indicator.isVisible = false
        }
        usePandolStore.getState().setHoveredCell(null)
        return
      }

      indicator.isVisible = true
      indicator.position.set(hover.position.x, hover.position.y, hover.position.z + 0.04)
      indicator.material.emissiveColor = Color3.FromHexString(hover.occupiedBy ? '#ff6a88' : '#4ae2ff')
      usePandolStore.getState().setHoveredCell(hover)
    }

    observerRef.current = resources.scene.onPointerObservable.add((pointerInfo) => {
      const pickInfo = pointerInfo.pickInfo
      const metadata = resolvePickMetadata(pickInfo)

      switch (pointerInfo.type) {
        case PointerEventTypes.POINTERMOVE: {
          if (!pickInfo?.hit) {
            showHover(null)
            return
          }

          if (metadata.layerId) {
            const hover = computeHover(pickInfo, metadata.layerId)
            showHover(hover)
            if (paintRef.current.active && usePandolStore.getState().tool === 'paint' && hover?.valid) {
              if (paintRef.current.lastKey !== hover.key) {
                usePandolStore.getState().bulkPaintRegion({
                  layerId: hover.layerId,
                  gridX: hover.gridX,
                  gridY: hover.gridY,
                  radius: usePandolStore.getState().brushSize,
                  fillEmpty: true,
                })
                paintRef.current.lastKey = hover.key
              }
            }
            return
          }

          if (metadata.bulbId) {
            const bulb = usePandolStore.getState().bulbs.find((item) => item.id === metadata.bulbId)
            const hover = bulb ? computeHover(pickInfo, bulb.layerId) : null
            showHover(hover)
          }
          return
        }

        case PointerEventTypes.POINTERDOWN: {
          if (!pickInfo?.hit) {
            usePandolStore.getState().clearSelection()
            usePandolStore.getState().closeContextMenu()
            return
          }

          const button = pointerInfo.event.button
          if (button === 2) {
            if (metadata.bulbId) {
              usePandolStore.getState().setContextMenu({
                visible: true,
                x: pointerInfo.event.clientX,
                y: pointerInfo.event.clientY,
                bulbId: metadata.bulbId,
              })
            } else {
              usePandolStore.getState().closeContextMenu()
            }
            return
          }

          const state = usePandolStore.getState()
          if (metadata.bulbId) {
            if (state.tool === 'erase') {
              state.removeBulb(metadata.bulbId)
              return
            }

            state.selectBulb(metadata.bulbId, pointerInfo.event.shiftKey)
            state.closeContextMenu()
            if (state.tool === 'move') {
              dragRef.current.bulbId = metadata.bulbId
            }
            return
          }

          const hover = metadata.layerId ? computeHover(pickInfo, metadata.layerId) : null
          showHover(hover)
          if (!hover?.valid) {
            return
          }

          state.closeContextMenu()
          switch (state.tool) {
            case 'place':
              state.addBulb({
                layerId: hover.layerId,
                gridX: hover.gridX,
                gridY: hover.gridY,
              })
              break
            case 'paint':
              state.bulkPaintRegion({
                layerId: hover.layerId,
                gridX: hover.gridX,
                gridY: hover.gridY,
                radius: state.brushSize,
                fillEmpty: true,
              })
              paintRef.current.active = true
              paintRef.current.lastKey = hover.key
              break
            case 'erase':
              if (hover.occupiedBy) {
                state.removeBulb(hover.occupiedBy)
              }
              break
            case 'move':
              if (hover.occupiedBy) {
                dragRef.current.bulbId = hover.occupiedBy
                state.selectBulb(hover.occupiedBy)
              }
              break
            case 'select':
            default:
              if (hover.occupiedBy) {
                state.selectBulb(hover.occupiedBy, pointerInfo.event.shiftKey)
              } else {
                state.clearSelection()
              }
              break
          }
          return
        }

        case PointerEventTypes.POINTERUP: {
          if (dragRef.current.bulbId) {
            const hover = usePandolStore.getState().hoveredCell
            if (hover?.valid) {
              usePandolStore.getState().moveBulb(dragRef.current.bulbId, hover.layerId, hover.gridX, hover.gridY)
            }
          }

          dragRef.current.bulbId = null
          paintRef.current.active = false
          paintRef.current.lastKey = null
          return
        }

        default:
          return
      }
    })

    return () => {
      window.removeEventListener('resize', resize)
      window.clearInterval(updateStats)
      if (observerRef.current) {
        resources.scene.onPointerObservable.remove(observerRef.current)
      }
      bulbManagerRef.current?.dispose()
      layerMeshesRef.current.forEach((mesh) => {
        mesh.material?.albedoTexture?.dispose?.()
        mesh.material?.dispose()
        mesh.dispose()
      })
      layerMeshesRef.current.clear()
      importedRootRef.current?.dispose()
      resources.scene.dispose()
      resources.engine.dispose()
      usePandolStore.getState().setSceneResources({
        scene: null,
        camera: null,
        engine: null,
        baseMesh: null,
      })
    }
  }, [])

  useEffect(() => {
    const scene = sceneRef.current
    const root = baseRootRef.current
    const shadowGenerator = shadowGeneratorRef.current
    if (!scene || !root || !shadowGenerator) {
      return
    }

    layerMeshesRef.current.forEach((mesh) => {
      mesh.material?.albedoTexture?.dispose?.()
      mesh.material?.dispose()
      mesh.dispose()
    })
    layerMeshesRef.current.clear()

    layers.forEach((layer) => {
      const mesh = createLayerMesh(scene, root, layer, density, layer.id === activeLayerId, shadowGenerator)
      layerMeshesRef.current.set(layer.id, mesh)
    })
  }, [layers, density, activeLayerId])

  useEffect(() => {
    const camera = cameraRef.current
    if (!camera) {
      return
    }

    camera.useAutoRotationBehavior = renderMode === 'cinematic'
    if (camera.autoRotationBehavior) {
      camera.autoRotationBehavior.idleRotationSpeed = 0.2
      camera.autoRotationBehavior.idleRotationSpinupTime = 800
      camera.autoRotationBehavior.idleRotationWaitTime = 200
      camera.autoRotationBehavior.zoomStopsAnimation = false
    }
  }, [renderMode])

  useEffect(() => {
    const scene = sceneRef.current
    const root = importedRootRef.current
    if (!scene || !root) {
      return
    }

    root.getChildMeshes().forEach((mesh) => mesh.dispose())
    if (!customMeshSource?.file) {
      return
    }

    let disposed = false
    SceneLoader.ImportMeshAsync(customMeshSource.file, scene)
      .then((result) => {
        if (disposed) {
          result.meshes.forEach((mesh) => mesh.dispose())
          return
        }

        result.meshes.forEach((mesh) => {
          mesh.parent = root
          mesh.isPickable = false
          mesh.position.z -= 2
          if (mesh.material) {
            mesh.material.alpha = 0.32
          }
        })
      })
      .catch(() => undefined)

    return () => {
      disposed = true
      root.getChildMeshes().forEach((mesh) => mesh.dispose())
    }
  }, [customMeshSource])

  return (
    <div className="glass-panel relative min-h-0 overflow-hidden rounded-[34px]">
      <canvas ref={canvasRef} className="h-full w-full" />

      <div className="pointer-events-none absolute inset-x-4 top-4 flex items-start justify-between gap-3">
        <div className="rounded-2xl border border-white/10 bg-black/35 px-4 py-3 backdrop-blur-md">
          <p className="panel-heading">Viewport</p>
          <p className="mt-1 text-sm text-white/55">Orbit with drag. Scroll to zoom. Right-click bulbs for quick actions.</p>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="stat-card">
            <div className="text-xs uppercase tracking-[0.25em] text-white/35">FPS</div>
            <div className="font-display text-2xl text-white">{stats.fps}</div>
          </div>
          <div className="stat-card">
            <div className="text-xs uppercase tracking-[0.25em] text-white/35">Bulbs</div>
            <div className="font-display text-2xl text-white">{stats.bulbs}</div>
          </div>
          <div className="stat-card">
            <div className="text-xs uppercase tracking-[0.25em] text-white/35">Layers</div>
            <div className="font-display text-2xl text-white">{stats.layers}</div>
          </div>
          <div className="stat-card">
            <div className="text-xs uppercase tracking-[0.25em] text-white/35">Frame</div>
            <div className="font-display text-2xl text-white">{stats.frame}</div>
          </div>
        </div>
      </div>

      {selectedBulbIds.length > 0 ? (
        <div className="pointer-events-none absolute bottom-4 left-4 rounded-2xl border border-white/10 bg-black/35 px-4 py-3 text-sm text-white/65 backdrop-blur-md">
          {selectedBulbIds.length} bulb{selectedBulbIds.length > 1 ? 's' : ''} selected
        </div>
      ) : null}
    </div>
  )
}

export default SceneRenderer
