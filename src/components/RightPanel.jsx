import { HexColorPicker } from 'react-colorful'
import {
  Copy,
  Eraser,
  Layers3,
  MousePointer2,
  Move3D,
  PaintBucket,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react'
import { DEFAULT_EFFECT_PARAMS, EFFECT_OPTIONS, PALETTES, TOOL_OPTIONS } from '../data/pandolConfig'
import { usePandolStore } from '../store/pandolStore'
import { useTimelineStore } from '../store/timelineStore'

const TOOL_ICONS = {
  place: Sparkles,
  select: MousePointer2,
  paint: PaintBucket,
  move: Move3D,
  erase: Eraser,
}

function PropertySlider({ label, min, max, step, value, onChange, format = null }) {
  return (
    <label className="block">
      <div className="mb-2 flex items-center justify-between text-xs uppercase tracking-[0.25em] text-white/45">
        <span>{label}</span>
        <span>{format ? format(value) : Number(value).toFixed(2)}</span>
      </div>
      <input
        className="w-full accent-cyan"
        max={max}
        min={min}
        step={step}
        type="range"
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </label>
  )
}

function RightPanel() {
  const bulbs = usePandolStore((state) => state.bulbs)
  const groups = usePandolStore((state) => state.groups)
  const selectedBulbIds = usePandolStore((state) => state.selectedBulbIds)
  const activeGroupId = usePandolStore((state) => state.activeGroupId)
  const bulbDraft = usePandolStore((state) => state.bulbDraft)
  const tool = usePandolStore((state) => state.tool)
  const brushSize = usePandolStore((state) => state.brushSize)
  const paintStrength = usePandolStore((state) => state.paintStrength)
  const setBulbDraft = usePandolStore((state) => state.setBulbDraft)
  const updateSelectedBulbs = usePandolStore((state) => state.updateSelectedBulbs)
  const setTool = usePandolStore((state) => state.setTool)
  const setBrushSize = usePandolStore((state) => state.setBrushSize)
  const setPaintStrength = usePandolStore((state) => state.setPaintStrength)
  const createGroup = usePandolStore((state) => state.createGroup)
  const updateGroup = usePandolStore((state) => state.updateGroup)
  const setActiveGroup = usePandolStore((state) => state.setActiveGroup)
  const assignSelectedToGroup = usePandolStore((state) => state.assignSelectedToGroup)
  const selectGroup = usePandolStore((state) => state.selectGroup)
  const selectByColor = usePandolStore((state) => state.selectByColor)
  const selectNearby = usePandolStore((state) => state.selectNearby)
  const removeSelectedBulbs = usePandolStore((state) => state.removeSelectedBulbs)

  const selectedBulbs = bulbs.filter((bulb) => selectedBulbIds.includes(bulb.id))
  const focusedBulb = selectedBulbs[0] ?? null
  const activeValues = focusedBulb ?? bulbDraft

  const applyPatch = (patch) => {
    setBulbDraft(patch)
    if (selectedBulbs.length > 0) {
      updateSelectedBulbs(patch)
    }
  }

  const applyEffectType = (nextEffectType) => {
    const effectParams = structuredClone(DEFAULT_EFFECT_PARAMS[nextEffectType] ?? {})
    applyPatch({
      effectType: nextEffectType,
      effectParams,
    })
  }

  const handleAddKeyframe = () => {
    if (!activeGroupId) {
      return
    }

    useTimelineStore.getState().addKeyframe(activeGroupId, {
      intensity: activeValues.intensity,
      color: activeValues.color,
      effectType: activeValues.effectType,
      effectParams: activeValues.effectParams,
      easing: 'ease-in-out',
      offset: {
        x: 0,
        y: 0,
        z: activeValues.effectParams?.zLift ?? 0,
      },
    })
  }

  return (
    <aside className="glass-panel scrollbar-thin flex min-h-0 flex-col gap-5 overflow-y-auto rounded-[28px] px-4 py-4">
      <section className="rounded-3xl border border-white/10 bg-black/20 p-4">
        <p className="panel-heading">Bulb Properties</p>
        <p className="mt-1 text-sm text-white/55">
          {focusedBulb
            ? `${selectedBulbs.length} bulb${selectedBulbs.length > 1 ? 's' : ''} selected`
            : 'Editing the current placement brush'}
        </p>

        <div className="mt-4 grid grid-cols-5 gap-2">
          {PALETTES.cyber.map((color) => (
            <button
              key={color}
              className="h-10 rounded-2xl border border-white/10"
              style={{ backgroundColor: color }}
              onClick={() => applyPatch({ color })}
              type="button"
            />
          ))}
        </div>

        <div className="mt-4 rounded-3xl border border-white/10 bg-black/20 p-3">
          <HexColorPicker color={activeValues.color} onChange={(color) => applyPatch({ color })} />
        </div>

        <div className="mt-4 space-y-4">
          <PropertySlider
            label="Intensity"
            max={1}
            min={0}
            step={0.01}
            value={activeValues.intensity}
            onChange={(value) => applyPatch({ intensity: value })}
          />
          <PropertySlider
            label="Size"
            max={0.48}
            min={0.12}
            step={0.01}
            value={activeValues.size}
            onChange={(value) => applyPatch({ size: value })}
          />

          <label className="block">
            <div className="mb-2 text-xs uppercase tracking-[0.25em] text-white/45">Effect</div>
            <select
              className="input-shell w-full"
              value={activeValues.effectType}
              onChange={(event) => applyEffectType(event.target.value)}
            >
              {EFFECT_OPTIONS.map((effect) => (
                <option key={effect} value={effect}>
                  {effect}
                </option>
              ))}
            </select>
          </label>

          <PropertySlider
            label={activeValues.effectType === 'pulse' ? 'Frequency' : activeValues.effectType === 'chase' ? 'Speed' : 'Rate'}
            max={6}
            min={0}
            step={0.1}
            value={activeValues.effectParams?.frequency ?? activeValues.effectParams?.speed ?? 2}
            onChange={(value) =>
              applyPatch({
                effectParams:
                  activeValues.effectType === 'pulse'
                    ? { frequency: value }
                    : { speed: value },
              })
            }
          />
          <PropertySlider
            label={
              activeValues.effectType === 'strobe'
                ? 'Off Frames'
                : activeValues.effectType === 'chase'
                  ? 'Tail'
                  : 'Amplitude'
            }
            max={activeValues.effectType === 'strobe' ? 12 : 1}
            min={activeValues.effectType === 'chase' ? 1 : 0}
            step={activeValues.effectType === 'chase' ? 1 : 0.05}
            value={
              activeValues.effectType === 'strobe'
                ? activeValues.effectParams?.offFrames ?? 5
                : activeValues.effectType === 'chase'
                  ? activeValues.effectParams?.tail ?? 3
                  : activeValues.effectParams?.amplitude ?? 0.8
            }
            onChange={(value) =>
              applyPatch({
                effectParams:
                  activeValues.effectType === 'strobe'
                    ? { offFrames: value }
                    : activeValues.effectType === 'chase'
                      ? { tail: value }
                      : { amplitude: value },
              })
            }
          />
          <PropertySlider
            label="Phase / Lift"
            max={180}
            min={0}
            step={1}
            value={activeValues.effectParams?.phase ?? (activeValues.effectParams?.zLift ?? 0) * 100}
            onChange={(value) =>
              applyPatch({
                effectParams:
                  activeValues.effectType === 'pulse'
                    ? { phase: value }
                    : { zLift: value / 100 },
              })
            }
          />
        </div>
      </section>

      <section className="rounded-3xl border border-white/10 bg-black/20 p-4">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <p className="panel-heading">Groups</p>
            <p className="mt-1 text-sm text-white/55">Select, recolor, and animate groups as shared tracks.</p>
          </div>
          <Layers3 size={16} className="text-magenta" />
        </div>

        <div className="space-y-3">
          {groups.map((group) => (
            <div
              key={group.id}
              className={`rounded-2xl border px-3 py-3 ${
                group.id === activeGroupId ? 'border-cyan/40 bg-cyan/10' : 'border-white/10 bg-black/20'
              }`}
            >
              <div className="flex items-center gap-3">
                <button
                  className="h-4 w-4 rounded-full border border-white/30"
                  style={{ backgroundColor: group.color }}
                  onClick={() => setActiveGroup(group.id)}
                  type="button"
                />
                <input
                  className="min-w-0 flex-1 bg-transparent text-sm text-white outline-none"
                  value={group.name}
                  onChange={(event) => updateGroup(group.id, { name: event.target.value })}
                />
                <span className="text-xs uppercase tracking-[0.25em] text-white/45">{group.bulbIds.length}</span>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <button className="neon-button px-2 py-1 text-xs" onClick={() => selectGroup(group.id)} type="button">
                  Select
                </button>
                <button
                  className="neon-button px-2 py-1 text-xs"
                  onClick={() => assignSelectedToGroup(group.id)}
                  type="button"
                >
                  Assign
                </button>
                <button
                  className="neon-button px-2 py-1 text-xs"
                  onClick={() => updateGroup(group.id, { visible: !group.visible })}
                  type="button"
                >
                  {group.visible ? 'Hide' : 'Show'}
                </button>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-4 flex gap-2">
          <button className="neon-button flex-1 justify-center" onClick={() => createGroup()} type="button">
            <Plus size={16} />
            Add Group
          </button>
          <button className="neon-button flex-1 justify-center" onClick={handleAddKeyframe} type="button">
            <Copy size={16} />
            Add Keyframe
          </button>
        </div>
      </section>

      <section className="rounded-3xl border border-white/10 bg-black/20 p-4">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <p className="panel-heading">Paint Tools</p>
            <p className="mt-1 text-sm text-white/55">Region paint, erase, select, and motion tools.</p>
          </div>
          <PaintBucket size={16} className="text-gold" />
        </div>

        <div className="grid grid-cols-5 gap-2">
          {TOOL_OPTIONS.map((item) => {
            const Icon = TOOL_ICONS[item.id]
            return (
              <button
                key={item.id}
                className={`rounded-2xl border px-3 py-3 text-xs uppercase tracking-[0.18em] ${
                  tool === item.id
                    ? 'border-cyan/50 bg-cyan/10 text-white'
                    : 'border-white/10 bg-black/20 text-white/55'
                }`}
                onClick={() => setTool(item.id)}
                type="button"
              >
                <Icon className="mx-auto mb-2" size={16} />
                {item.label}
              </button>
            )
          })}
        </div>

        <div className="mt-4 space-y-4">
          <PropertySlider
            label="Brush Size"
            max={5}
            min={1}
            step={1}
            value={brushSize}
            onChange={setBrushSize}
            format={(value) => `${Math.round(value)} cells`}
          />
          <PropertySlider
            label="Paint Strength"
            max={1}
            min={0.1}
            step={0.05}
            value={paintStrength}
            onChange={setPaintStrength}
          />
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2">
          <button className="neon-button justify-center" onClick={() => selectByColor()} type="button">
            <PaintBucket size={16} />
            Match Color
          </button>
          <button className="neon-button justify-center" onClick={() => selectNearby()} type="button">
            <Move3D size={16} />
            Nearby
          </button>
          <button className="neon-button justify-center" onClick={removeSelectedBulbs} type="button">
            <Trash2 size={16} />
            Delete
          </button>
          <button className="neon-button justify-center" onClick={() => assignSelectedToGroup(activeGroupId)} type="button">
            <Layers3 size={16} />
            Group
          </button>
        </div>
      </section>
    </aside>
  )
}

export default RightPanel
