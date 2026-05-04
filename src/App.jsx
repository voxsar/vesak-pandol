import { useEffect } from 'react'
import { Copy, PencilLine, Trash2 } from 'lucide-react'
import LeftPanel from './components/LeftPanel'
import RightPanel from './components/RightPanel'
import SceneRenderer from './components/SceneRenderer'
import TimelineEditor from './components/TimelineEditor'
import TopBar from './components/TopBar'
import { usePandolStore } from './store/pandolStore'
import { useTimelineStore } from './store/timelineStore'

function App() {
  const groups = usePandolStore((state) => state.groups)
  const contextMenu = usePandolStore((state) => state.contextMenu)
  const renderMode = usePandolStore((state) => state.renderMode)
  const closeContextMenu = usePandolStore((state) => state.closeContextMenu)
  const cloneBulb = usePandolStore((state) => state.cloneBulb)
  const removeBulb = usePandolStore((state) => state.removeBulb)
  const selectBulb = usePandolStore((state) => state.selectBulb)
  const removeSelectedBulbs = usePandolStore((state) => state.removeSelectedBulbs)
  const setTool = usePandolStore((state) => state.setTool)

  useEffect(() => {
    useTimelineStore.getState().ensureTracksForGroups(groups)
  }, [groups])

  useEffect(() => {
    const onKeyDown = (event) => {
      const target = event.target
      const tagName = target?.tagName?.toLowerCase()
      if (tagName === 'input' || tagName === 'textarea' || tagName === 'select') {
        return
      }

      if (event.key === ' ') {
        event.preventDefault()
        useTimelineStore.getState().togglePlayback()
      }

      if (event.key === 'Delete' || event.key === 'Backspace') {
        removeSelectedBulbs()
      }

      if (event.key === 'Escape') {
        closeContextMenu()
      }

      const keyTools = {
        '1': 'place',
        '2': 'select',
        '3': 'paint',
        '4': 'move',
        '5': 'erase',
      }

      if (keyTools[event.key]) {
        setTool(keyTools[event.key])
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [closeContextMenu, removeSelectedBulbs, setTool])

  return (
    <div
      className="relative flex h-screen flex-col bg-mesh"
      onPointerDown={() => {
        if (contextMenu.visible) {
          closeContextMenu()
        }
      }}
    >
      <TopBar />

      <main
        className={`grid min-h-0 flex-1 gap-3 px-3 py-3 ${
          renderMode === 'cinematic' ? 'grid-cols-1' : 'grid-cols-[300px_minmax(0,1fr)_340px]'
        }`}
      >
        {renderMode === 'cinematic' ? null : <LeftPanel />}
        <SceneRenderer />
        {renderMode === 'cinematic' ? null : <RightPanel />}
      </main>

      {renderMode === 'cinematic' ? null : <TimelineEditor />}

      {contextMenu.visible ? (
        <div
          className="glass-panel absolute z-50 min-w-44 rounded-2xl border border-white/10 p-2"
          style={{
            left: contextMenu.x,
            top: contextMenu.y,
          }}
          onPointerDown={(event) => event.stopPropagation()}
        >
          <button
            className="neon-button w-full justify-start border-transparent bg-transparent px-3 py-2"
            onClick={() => {
              selectBulb(contextMenu.bulbId)
              setTool('select')
              closeContextMenu()
            }}
            type="button"
          >
            <PencilLine size={16} />
            Edit bulb
          </button>
          <button
            className="neon-button w-full justify-start border-transparent bg-transparent px-3 py-2"
            onClick={() => {
              cloneBulb(contextMenu.bulbId)
              closeContextMenu()
            }}
            type="button"
          >
            <Copy size={16} />
            Clone bulb
          </button>
          <button
            className="neon-button w-full justify-start border-transparent bg-transparent px-3 py-2"
            onClick={() => {
              removeBulb(contextMenu.bulbId)
              closeContextMenu()
            }}
            type="button"
          >
            <Trash2 size={16} />
            Delete bulb
          </button>
        </div>
      ) : null}
    </div>
  )
}

export default App
