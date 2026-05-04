import { useRef, useState } from 'react'
import { Grid3x3, Layers3, Upload } from 'lucide-react'
import { GRID_DENSITIES } from '../data/pandolConfig'
import { SHAPE_PRESETS } from '../data/shapePresets'
import { usePandolStore } from '../store/pandolStore'

function ShapeCard({ preset, active, onClick }) {
  return (
    <button
      className={`rounded-3xl border p-4 text-left transition ${
        active
          ? 'border-cyan/50 bg-cyan/10 shadow-neon'
          : 'border-white/10 bg-black/20 hover:border-white/20'
      }`}
      onClick={onClick}
      type="button"
    >
      <div
        className="mb-3 h-24 rounded-2xl border border-white/10"
        style={{
          background: `radial-gradient(circle at 30% 20%, ${preset.accent}55, transparent 40%), linear-gradient(135deg, rgba(255,255,255,0.12), rgba(255,255,255,0.02))`,
        }}
      />
      <div className="flex items-center justify-between gap-2">
        <p className="font-display text-lg uppercase tracking-[0.15em] text-white">{preset.name}</p>
        <span
          className="rounded-full px-2 py-1 text-[10px] uppercase tracking-[0.25em] text-white/70"
          style={{ backgroundColor: `${preset.accent}22` }}
        >
          {preset.layers.length} layers
        </span>
      </div>
      <p className="mt-2 text-sm text-white/55">{preset.description}</p>
    </button>
  )
}

function LeftPanel() {
  const [tab, setTab] = useState('primitive')
  const shapePresetId = usePandolStore((state) => state.shapePresetId)
  const layers = usePandolStore((state) => state.layers)
  const activeLayerId = usePandolStore((state) => state.activeLayerId)
  const density = usePandolStore((state) => state.plugBoard.density)
  const customMeshSource = usePandolStore((state) => state.customMeshSource)
  const applyShapePreset = usePandolStore((state) => state.applyShapePreset)
  const setGridDensity = usePandolStore((state) => state.setGridDensity)
  const moveLayer = usePandolStore((state) => state.moveLayer)
  const setActiveLayer = usePandolStore((state) => state.setActiveLayer)
  const setCustomMeshSource = usePandolStore((state) => state.setCustomMeshSource)
  const clearCustomMeshSource = usePandolStore((state) => state.clearCustomMeshSource)
  const inputRef = useRef(null)

  const visiblePresets = SHAPE_PRESETS.filter((preset) => preset.category === tab)

  const handleMeshImport = (event) => {
    const file = event.target.files?.[0]
    if (!file) {
      return
    }

    setCustomMeshSource({
      file,
      name: file.name,
    })
    event.target.value = ''
  }

  return (
    <aside className="glass-panel scrollbar-thin flex min-h-0 flex-col overflow-y-auto rounded-[28px] px-4 py-4">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <p className="panel-heading">Shape Library</p>
          <p className="mt-1 text-sm text-white/55">Flat planes arranged in depth for a layered pandol build.</p>
        </div>
      </div>

      <div className="mb-4 grid grid-cols-2 gap-2 rounded-2xl border border-white/10 bg-black/20 p-1">
        {['primitive', 'custom'].map((item) => (
          <button
            key={item}
            className={`rounded-2xl px-3 py-2 text-sm uppercase tracking-[0.2em] ${
              tab === item ? 'bg-white/10 text-white' : 'text-white/45'
            }`}
            onClick={() => setTab(item)}
            type="button"
          >
            {item}
          </button>
        ))}
      </div>

      <div className="grid gap-3">
        {visiblePresets.map((preset) => (
          <ShapeCard
            key={preset.id}
            active={preset.id === shapePresetId}
            preset={preset}
            onClick={() => applyShapePreset(preset.id)}
          />
        ))}
      </div>

      <section className="mt-5 rounded-3xl border border-white/10 bg-black/20 p-4">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <p className="panel-heading">Plug Board</p>
            <p className="mt-1 text-xs text-white/50">Density controls snap spacing on every layer.</p>
          </div>
          <Grid3x3 size={16} className="text-cyan" />
        </div>
        <select
          className="input-shell w-full"
          value={density}
          onChange={(event) => setGridDensity(Number(event.target.value))}
        >
          {GRID_DENSITIES.map((value) => (
            <option key={value} value={value}>
              {value} x {value}
            </option>
          ))}
        </select>
      </section>

      <section className="mt-5 rounded-3xl border border-white/10 bg-black/20 p-4">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <p className="panel-heading">Depth Stack</p>
            <p className="mt-1 text-xs text-white/50">Move planes forward or backward to sculpt the silhouette.</p>
          </div>
          <Layers3 size={16} className="text-magenta" />
        </div>
        <div className="space-y-4">
          {layers.map((layer) => (
            <div
              key={layer.id}
              className={`rounded-2xl border px-3 py-3 ${
                layer.id === activeLayerId ? 'border-cyan/40 bg-cyan/10' : 'border-white/10 bg-black/20'
              }`}
            >
              <button
                className="mb-2 flex w-full items-center justify-between text-left"
                onClick={() => setActiveLayer(layer.id)}
                type="button"
              >
                <span className="font-medium text-white">{layer.name}</span>
                <span className="text-xs uppercase tracking-[0.2em] text-white/55">{layer.mask}</span>
              </button>
              <input
                className="w-full accent-cyan"
                max={16}
                min={-16}
                step={0.25}
                type="range"
                value={layer.z}
                onChange={(event) => moveLayer(layer.id, event.target.value)}
              />
              <div className="mt-2 flex justify-between text-xs text-white/45">
                <span>
                  {layer.width} x {layer.height}
                </span>
                <span>Z {layer.z.toFixed(2)}</span>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="mt-5 rounded-3xl border border-white/10 bg-black/20 p-4">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <p className="panel-heading">Reference Mesh</p>
            <p className="mt-1 text-xs text-white/50">Import a `.glb`, `.gltf`, or `.obj` as a visual reference.</p>
          </div>
          <Upload size={16} className="text-gold" />
        </div>
        <button className="neon-button w-full justify-center" onClick={() => inputRef.current?.click()} type="button">
          <Upload size={16} />
          Import Mesh
        </button>
        {customMeshSource ? (
          <div className="mt-3 rounded-2xl border border-white/10 bg-black/30 px-3 py-3 text-sm text-white/65">
            <p className="truncate">{customMeshSource.name}</p>
            <button className="mt-2 text-cyan" onClick={clearCustomMeshSource} type="button">
              Clear reference
            </button>
          </div>
        ) : null}
        <input
          ref={inputRef}
          accept=".glb,.gltf,.obj"
          className="hidden"
          type="file"
          onChange={handleMeshImport}
        />
      </section>
    </aside>
  )
}

export default LeftPanel
