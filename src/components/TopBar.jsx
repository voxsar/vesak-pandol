import { useRef } from 'react'
import {
  Camera,
  Download,
  Film,
  FilePlus2,
  FolderOpen,
  Save,
} from 'lucide-react'
import { captureScreenshot, downloadDataUrl, downloadJson, readJsonFile, serializePandolState } from '../babylon/renderUtils'
import { usePandolStore } from '../store/pandolStore'
import { useTimelineStore } from '../store/timelineStore'

function TopBar() {
  const renderMode = usePandolStore((state) => state.renderMode)
  const setRenderMode = usePandolStore((state) => state.setRenderMode)
  const resetProject = usePandolStore((state) => state.resetProject)
  const engine = usePandolStore((state) => state.engine)
  const camera = usePandolStore((state) => state.camera)
  const loadRef = useRef(null)

  const handleNew = () => {
    resetProject()
    const timelineState = useTimelineStore.getState()
    timelineState.resetTimeline()
    timelineState.ensureTracksForGroups(usePandolStore.getState().groups)
  }

  const handleSave = () => {
    const payload = serializePandolState(usePandolStore.getState(), useTimelineStore.getState())
    downloadJson(`pandol-studio-${Date.now()}.json`, payload)
  }

  const handleLoad = async (event) => {
    const file = event.target.files?.[0]
    if (!file) {
      return
    }

    const payload = await readJsonFile(file)
    usePandolStore.getState().importPandol(payload)
    useTimelineStore.getState().importTimeline(payload.timeline ?? {})
    useTimelineStore.getState().ensureTracksForGroups(usePandolStore.getState().groups)
    event.target.value = ''
  }

  const handleScreenshot = async () => {
    if (!engine || !camera) {
      return
    }

    const screenshot = await captureScreenshot(engine, camera)
    downloadDataUrl(`pandol-render-${Date.now()}.png`, screenshot)
  }

  return (
    <header className="glass-panel relative z-20 mx-3 mt-3 rounded-[28px] border-white/10 px-5 py-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-white/15 bg-cyan/10 font-display text-xl font-semibold text-cyan">
            PS
          </div>
          <div>
            <p className="font-display text-xl uppercase tracking-[0.24em] text-white">Pandol Studio</p>
            <p className="text-xs uppercase tracking-[0.28em] text-white/45">Layered Vesak Light Composer</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button className="neon-button" onClick={handleNew}>
            <FilePlus2 size={16} />
            New
          </button>
          <button className="neon-button" onClick={() => loadRef.current?.click()}>
            <FolderOpen size={16} />
            Load
          </button>
          <button className="neon-button" onClick={handleSave}>
            <Save size={16} />
            Save
          </button>
          <button className="neon-button" onClick={handleSave}>
            <Download size={16} />
            Export JSON
          </button>
          <button className="neon-button" onClick={handleScreenshot}>
            <Camera size={16} />
            Screenshot
          </button>
          <button
            className={`neon-button ${renderMode === 'cinematic' ? 'neon-button-active' : ''}`}
            onClick={() => setRenderMode(renderMode === 'cinematic' ? 'editor' : 'cinematic')}
          >
            <Film size={16} />
            {renderMode === 'cinematic' ? 'Exit Cinematic' : 'Cinematic'}
          </button>
        </div>
      </div>

      <input
        ref={loadRef}
        accept=".json"
        className="hidden"
        type="file"
        onChange={handleLoad}
      />
    </header>
  )
}

export default TopBar
