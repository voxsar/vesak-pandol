import {
  ArcRotateCamera,
  AxesViewer,
  Color3,
  Color4,
  CubeTexture,
  DefaultRenderingPipeline,
  DirectionalLight,
  DynamicTexture,
  Engine,
  GlowLayer,
  HemisphericLight,
  MeshBuilder,
  PBRMaterial,
  Scene,
  ShadowGenerator,
  TransformNode,
  Vector3,
} from '@babylonjs/core'

function drawMaskOutline(context, size, mask) {
  const center = size / 2
  const radius = size * 0.38

  context.beginPath()
  switch (mask) {
    case 'circle':
      context.arc(center, center, radius, 0, Math.PI * 2)
      break
    case 'ring':
      context.arc(center, center, radius, 0, Math.PI * 2)
      context.moveTo(center + radius * 0.45, center)
      context.arc(center, center, radius * 0.45, 0, Math.PI * 2)
      break
    case 'diamond':
      context.moveTo(center, center - radius)
      context.lineTo(center + radius, center)
      context.lineTo(center, center + radius)
      context.lineTo(center - radius, center)
      context.closePath()
      break
    case 'cross':
      context.rect(center - radius * 0.24, center - radius, radius * 0.48, radius * 2)
      context.rect(center - radius, center - radius * 0.24, radius * 2, radius * 0.48)
      break
    case 'rect':
    default:
      context.rect(center - radius, center - radius, radius * 2, radius * 2)
      break
  }
}

function createPanelTexture(scene, layer, density, active) {
  const size = 1024
  const texture = new DynamicTexture(`panel-texture-${layer.id}`, { width: size, height: size }, scene, false)
  const context = texture.getContext()
  const gradient = context.createLinearGradient(0, 0, size, size)
  gradient.addColorStop(0, active ? 'rgba(65, 230, 255, 0.22)' : 'rgba(14, 24, 48, 0.84)')
  gradient.addColorStop(1, 'rgba(8, 10, 25, 0.96)')
  context.fillStyle = gradient
  context.fillRect(0, 0, size, size)

  context.strokeStyle = 'rgba(255, 255, 255, 0.07)'
  context.lineWidth = 1
  const cellSize = size / Math.max(4, density)
  for (let step = 0; step <= size; step += cellSize) {
    context.beginPath()
    context.moveTo(step, 0)
    context.lineTo(step, size)
    context.stroke()
    context.beginPath()
    context.moveTo(0, step)
    context.lineTo(size, step)
    context.stroke()
  }

  context.strokeStyle = active ? 'rgba(65, 230, 255, 0.92)' : 'rgba(245, 86, 255, 0.42)'
  context.lineWidth = active ? 6 : 4
  drawMaskOutline(context, size, layer.mask)
  context.stroke()

  context.fillStyle = 'rgba(255, 255, 255, 0.05)'
  context.fillRect(size * 0.08, size * 0.08, size * 0.12, size * 0.12)
  texture.update()
  return texture
}

function createGroundMaterial(scene) {
  const texture = new DynamicTexture('ground-grid', { width: 2048, height: 2048 }, scene, false)
  const context = texture.getContext()
  const gradient = context.createLinearGradient(0, 0, 2048, 2048)
  gradient.addColorStop(0, 'rgba(14, 17, 37, 1)')
  gradient.addColorStop(1, 'rgba(3, 4, 10, 1)')
  context.fillStyle = gradient
  context.fillRect(0, 0, 2048, 2048)

  for (let step = 0; step <= 2048; step += 64) {
    const strong = step % 256 === 0
    context.strokeStyle = strong ? 'rgba(65, 230, 255, 0.18)' : 'rgba(255, 255, 255, 0.05)'
    context.lineWidth = strong ? 2 : 1
    context.beginPath()
    context.moveTo(step, 0)
    context.lineTo(step, 2048)
    context.stroke()
    context.beginPath()
    context.moveTo(0, step)
    context.lineTo(2048, step)
    context.stroke()
  }

  texture.update()
  const material = new PBRMaterial('ground-material', scene)
  material.albedoTexture = texture
  material.metallic = 0.2
  material.roughness = 0.92
  material.emissiveColor = Color3.FromHexString('#101736')
  material.alpha = 1
  return material
}

export function createLayerMesh(scene, parent, layer, density, active, shadowGenerator) {
  const mesh = MeshBuilder.CreateBox(
    `pandol-layer-${layer.id}`,
    {
      width: layer.width,
      height: layer.height,
      depth: layer.thickness ?? 0.18,
    },
    scene,
  )

  mesh.parent = parent
  mesh.position.z = layer.z
  mesh.isPickable = true
  mesh.receiveShadows = true
  mesh.metadata = {
    layerId: layer.id,
  }

  const material = new PBRMaterial(`layer-material-${layer.id}`, scene)
  material.albedoColor = Color3.FromHexString('#0a1024')
  material.emissiveColor = Color3.FromHexString(active ? '#102b3a' : '#160d24')
  material.metallic = 0.72
  material.roughness = 0.48
  material.alpha = layer.opacity ?? 0.94
  material.albedoTexture = createPanelTexture(scene, layer, density, active)
  material.bumpTexture = material.albedoTexture
  mesh.material = material

  mesh.enableEdgesRendering()
  mesh.edgesWidth = active ? 2.6 : 1.6
  mesh.edgesColor = Color4.FromHexString(active ? '#4ae2ffff' : '#f556ff77')
  shadowGenerator.addShadowCaster(mesh)
  return mesh
}

export function updateLayerMesh(mesh, layer, density, active) {
  mesh.scaling.x = layer.width / mesh.getBoundingInfo().boundingBox.extendSize.x / 2
  mesh.scaling.y = layer.height / mesh.getBoundingInfo().boundingBox.extendSize.y / 2
  mesh.scaling.z = (layer.thickness ?? 0.18) / mesh.getBoundingInfo().boundingBox.extendSize.z / 2
  mesh.position.z = layer.z
  mesh.metadata = {
    ...(mesh.metadata ?? {}),
    layerId: layer.id,
  }

  const material = mesh.material
  if (material?.albedoTexture) {
    material.albedoTexture.dispose()
  }

  if (material) {
    material.albedoTexture = createPanelTexture(mesh.getScene(), layer, density, active)
    material.emissiveColor = Color3.FromHexString(active ? '#102b3a' : '#160d24')
    material.alpha = layer.opacity ?? 0.94
  }

  mesh.edgesWidth = active ? 2.6 : 1.6
  mesh.edgesColor = Color4.FromHexString(active ? '#4ae2ffff' : '#f556ff77')
}

export function createHoverIndicator(scene) {
  const indicator = MeshBuilder.CreateTorus(
    'grid-hover-indicator',
    {
      diameter: 0.78,
      thickness: 0.08,
      tessellation: 48,
    },
    scene,
  )

  const material = new PBRMaterial('hover-indicator-material', scene)
  material.albedoColor = Color3.Black()
  material.emissiveColor = Color3.FromHexString('#4ae2ff')
  material.metallic = 0.1
  material.roughness = 0.22
  indicator.material = material
  indicator.isPickable = false
  indicator.isVisible = false
  indicator.rotation.x = Math.PI / 2
  return indicator
}

export function initializeScene(canvas) {
  const engine = new Engine(canvas, true, { preserveDrawingBuffer: true, stencil: true }, true)
  engine.renderEvenInBackground = true

  const scene = new Scene(engine)
  scene.clearColor = new Color4(0.02, 0.03, 0.08, 1)
  scene.environmentTexture = CubeTexture.CreateFromPrefilteredData(
    'https://assets.babylonjs.com/environments/studio.env',
    scene,
  )
  scene.environmentIntensity = 1.15

  const camera = new ArcRotateCamera('pandol-camera', -Math.PI / 2, Math.PI / 2.5, 42, Vector3.Zero(), scene)
  camera.attachControl(canvas, true)
  camera.lowerRadiusLimit = 14
  camera.upperRadiusLimit = 100
  camera.wheelPrecision = 25
  camera.pinchPrecision = 80
  camera.useBouncingBehavior = true
  camera.panningSensibility = 1200

  const fillLight = new HemisphericLight('fill-light', new Vector3(0, 1, 0), scene)
  fillLight.intensity = 0.68
  fillLight.groundColor = Color3.FromHexString('#0b1022')

  const keyLight = new DirectionalLight('key-light', new Vector3(-0.45, -0.9, -0.25), scene)
  keyLight.position = new Vector3(18, 28, 30)
  keyLight.intensity = 2.6

  const rimLight = new DirectionalLight('rim-light', new Vector3(0.2, -0.6, 0.8), scene)
  rimLight.position = new Vector3(-24, 18, -35)
  rimLight.intensity = 1.2

  const shadowGenerator = new ShadowGenerator(2048, keyLight)
  shadowGenerator.useBlurCloseExponentialShadowMap = true
  shadowGenerator.blurKernel = 24
  shadowGenerator.darkness = 0.35

  const ground = MeshBuilder.CreateGround('pandol-ground', { width: 180, height: 180 }, scene)
  ground.material = createGroundMaterial(scene)
  ground.position.y = -16
  ground.receiveShadows = true

  const renderPipeline = new DefaultRenderingPipeline('pandol-pipeline', true, scene, [camera])
  renderPipeline.samples = 4
  renderPipeline.fxaaEnabled = true
  renderPipeline.bloomEnabled = true
  renderPipeline.bloomWeight = 0.75
  renderPipeline.bloomScale = 0.6
  renderPipeline.bloomThreshold = 0.18
  renderPipeline.imageProcessing.toneMappingEnabled = true
  renderPipeline.imageProcessing.contrast = 1.15
  renderPipeline.imageProcessing.exposure = 1.2
  renderPipeline.vignetteEnabled = true
  renderPipeline.motionBlurEnabled = false

  const glowLayer = new GlowLayer('pandol-glow', scene, {
    blurKernelSize: 64,
  })
  glowLayer.intensity = 0.6

  const baseRoot = new TransformNode('pandol-base-root', scene)
  new AxesViewer(scene, 3.2)

  const hoverIndicator = createHoverIndicator(scene)

  return {
    engine,
    scene,
    camera,
    shadowGenerator,
    glowLayer,
    hoverIndicator,
    baseRoot,
    ground,
  }
}
