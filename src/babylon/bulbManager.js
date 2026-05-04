import {
  Color3,
  Color4,
  MeshBuilder,
  PBRMaterial,
  PointLight,
  TransformNode,
  Vector3,
} from '@babylonjs/core'
import { clamp01, hexToColor3 } from '../utils/colorUtils'

function createBulbEntry(scene, bulb, root, shadowGenerator) {
  const mesh = MeshBuilder.CreateSphere(
    `pandol-bulb-${bulb.id}`,
    {
      diameter: 0.46,
      segments: 10,
    },
    scene,
  )

  mesh.parent = root
  mesh.isPickable = true
  mesh.metadata = {
    bulbId: bulb.id,
  }
  mesh.renderOutline = true
  mesh.outlineColor = Color3.FromHexString('#ffffff')
  mesh.outlineWidth = 0

  const material = new PBRMaterial(`pandol-bulb-material-${bulb.id}`, scene)
  material.metallic = 0.08
  material.roughness = 0.18
  material.emissiveColor = Color3.FromHexString('#29d7ff')
  material.albedoColor = Color3.FromHexString('#103040')
  mesh.material = material

  const light = new PointLight(`pandol-bulb-light-${bulb.id}`, Vector3.Zero(), scene)
  light.range = 8
  light.radius = 2.6
  light.intensity = 0
  light.specular = Color3.FromHexString('#ffffff')

  shadowGenerator.addShadowCaster(mesh, false)

  return {
    mesh,
    material,
    light,
  }
}

export function createBulbManager(scene, shadowGenerator) {
  const root = new TransformNode('pandol-bulb-root', scene)
  const entries = new Map()

  function sync({ bulbs, runtimeLookup, selectedBulbIds, camera }) {
    const liveIds = new Set(bulbs.map((bulb) => bulb.id))
    const selected = new Set(selectedBulbIds)
    const ranked = bulbs
      .map((bulb) => {
        const runtime = runtimeLookup.get(bulb.id)
        const position = runtime?.position ?? bulb.position
        const cameraPosition = camera?.position ?? Vector3.Zero()
        const distance = Vector3.Distance(new Vector3(position.x, position.y, position.z), cameraPosition)
        return {
          id: bulb.id,
          distance,
          intensity: runtime?.intensity ?? bulb.intensity,
        }
      })
      .sort((left, right) => {
        if (Math.abs(right.intensity - left.intensity) > 0.08) {
          return right.intensity - left.intensity
        }
        return left.distance - right.distance
      })

    const lightBudget = new Set(ranked.slice(0, 28).map((item) => item.id))

    bulbs.forEach((bulb) => {
      const runtime = runtimeLookup.get(bulb.id) ?? {
        color: bulb.color,
        intensity: bulb.intensity,
        position: bulb.position,
        size: bulb.size,
      }

      const entry = entries.get(bulb.id) ?? createBulbEntry(scene, bulb, root, shadowGenerator)
      entries.set(bulb.id, entry)
      entry.mesh.metadata = {
        ...(entry.mesh.metadata ?? {}),
        bulbId: bulb.id,
      }

      const color = hexToColor3(runtime.color)
      entry.mesh.position.set(runtime.position.x, runtime.position.y, runtime.position.z)
      const scale = Math.max(0.12, runtime.size ?? bulb.size ?? 0.22)
      entry.mesh.scaling.setAll(scale)
      entry.material.albedoColor = color.scale(0.35).add(new Color3(0.05, 0.05, 0.08))
      entry.material.emissiveColor = color.scale(0.65 + clamp01(runtime.intensity) * 1.8)
      entry.material.alpha = 1
      entry.mesh.outlineWidth = selected.has(bulb.id) ? 0.12 : 0
      entry.mesh.outlineColor = Color3.FromHexString(selected.has(bulb.id) ? '#ffffff' : '#000000')

      const enableLight = lightBudget.has(bulb.id) && runtime.intensity > 0.1
      entry.light.setEnabled(enableLight)
      if (enableLight) {
        entry.light.position.copyFrom(entry.mesh.position)
        entry.light.diffuse = color
        entry.light.intensity = 0.6 + clamp01(runtime.intensity) * 3.4
        entry.light.range = 4 + clamp01(runtime.intensity) * 9
      }
    })

    Array.from(entries.keys()).forEach((id) => {
      if (liveIds.has(id)) {
        return
      }

      const entry = entries.get(id)
      entry?.light.dispose()
      entry?.material.dispose()
      entry?.mesh.dispose()
      entries.delete(id)
    })
  }

  function dispose() {
    Array.from(entries.values()).forEach((entry) => {
      entry.light.dispose()
      entry.material.dispose()
      entry.mesh.dispose()
    })
    entries.clear()
    root.dispose()
  }

  return {
    sync,
    dispose,
  }
}
