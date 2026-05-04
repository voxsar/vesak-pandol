import {
  Pause,
  Play,
  Repeat,
  Square,
  WandSparkles,
} from 'lucide-react'
import { useTimelineStore } from '../store/timelineStore'

function TimelineEditor() {
  const currentFrame = useTimelineStore((state) => state.currentFrame)
  const totalFrames = useTimelineStore((state) => state.totalFrames)
  const fps = useTimelineStore((state) => state.fps)
  const bpm = useTimelineStore((state) => state.bpm)
  const isPlaying = useTimelineStore((state) => state.isPlaying)
  const isLooping = useTimelineStore((state) => state.isLooping)
  const speed = useTimelineStore((state) => state.speed)
  const quantize = useTimelineStore((state) => state.quantize)
  const tracks = useTimelineStore((state) => state.tracks)
  const selectedTrackId = useTimelineStore((state) => state.selectedTrackId)
  const selectedKeyframeId = useTimelineStore((state) => state.selectedKeyframeId)
  const setCurrentFrame = useTimelineStore((state) => state.setCurrentFrame)
  const setTotalFrames = useTimelineStore((state) => state.setTotalFrames)
  const setFps = useTimelineStore((state) => state.setFps)
  const setBpm = useTimelineStore((state) => state.setBpm)
  const setSpeed = useTimelineStore((state) => state.setSpeed)
  const toggleLoop = useTimelineStore((state) => state.toggleLoop)
  const togglePlayback = useTimelineStore((state) => state.togglePlayback)
  const stop = useTimelineStore((state) => state.stop)
  const toggleQuantize = useTimelineStore((state) => state.toggleQuantize)
  const selectKeyframe = useTimelineStore((state) => state.selectKeyframe)
  const selectTrack = useTimelineStore((state) => state.selectTrack)
  const updateKeyframe = useTimelineStore((state) => state.updateKeyframe)
  const removeKeyframe = useTimelineStore((state) => state.removeKeyframe)

  const selectedTrack = tracks.find((track) => track.id === selectedTrackId) ?? tracks[0]
  const selectedKeyframe = selectedTrack?.keyframes.find((keyframe) => keyframe.id === selectedKeyframeId) ?? null
  const currentTime = (currentFrame / fps).toFixed(2)

  const jumpWithinTrack = (event) => {
    const bounds = event.currentTarget.getBoundingClientRect()
    const ratio = (event.clientX - bounds.left) / bounds.width
    setCurrentFrame(Math.round(ratio * totalFrames))
  }

  return (
    <section className="glass-panel mx-3 mb-3 mt-3 rounded-[28px] px-4 py-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <button className={`neon-button ${isPlaying ? 'neon-button-active' : ''}`} onClick={togglePlayback} type="button">
            {isPlaying ? <Pause size={16} /> : <Play size={16} />}
            {isPlaying ? 'Pause' : 'Play'}
          </button>
          <button className="neon-button" onClick={stop} type="button">
            <Square size={16} />
            Stop
          </button>
          <button className={`neon-button ${isLooping ? 'neon-button-active' : ''}`} onClick={toggleLoop} type="button">
            <Repeat size={16} />
            Loop
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-sm text-white/65">
          <label className="flex items-center gap-2">
            BPM
            <input
              className="input-shell w-20 px-2 py-1 text-center"
              type="number"
              value={bpm}
              onChange={(event) => setBpm(event.target.value)}
            />
          </label>
          <label className="flex items-center gap-2">
            FPS
            <input
              className="input-shell w-20 px-2 py-1 text-center"
              type="number"
              value={fps}
              onChange={(event) => setFps(event.target.value)}
            />
          </label>
          <label className="flex items-center gap-2">
            Frames
            <input
              className="input-shell w-24 px-2 py-1 text-center"
              type="number"
              value={totalFrames}
              onChange={(event) => setTotalFrames(event.target.value)}
            />
          </label>
        </div>

        <div className="flex items-center gap-3">
          <button className={`neon-button ${quantize ? 'neon-button-active' : ''}`} onClick={toggleQuantize} type="button">
            <WandSparkles size={16} />
            Quantize
          </button>
          <label className="flex items-center gap-2 text-sm text-white/65">
            Speed
            <input
              className="accent-cyan"
              max={4}
              min={0.25}
              step={0.25}
              type="range"
              value={speed}
              onChange={(event) => setSpeed(event.target.value)}
            />
            <span>{speed.toFixed(2)}x</span>
          </label>
          <div className="rounded-2xl border border-white/10 bg-black/20 px-4 py-2 text-right">
            <div className="font-display text-2xl text-white">{Math.round(currentFrame)}</div>
            <div className="text-xs uppercase tracking-[0.25em] text-white/45">{currentTime}s</div>
          </div>
        </div>
      </div>

      <div className="mt-4 rounded-3xl border border-white/10 bg-black/20 p-4">
        <input
          className="w-full accent-magenta"
          max={totalFrames}
          min={0}
          step={1}
          type="range"
          value={Math.round(currentFrame)}
          onChange={(event) => setCurrentFrame(Number(event.target.value))}
        />
      </div>

      <div className="mt-4 rounded-3xl border border-white/10 bg-black/20 p-4">
        <div className="mb-3 grid grid-cols-[180px_1fr] gap-3 px-2 text-xs uppercase tracking-[0.25em] text-white/35">
          <span>Track</span>
          <span>Frames</span>
        </div>

        <div className="scrollbar-thin max-h-60 space-y-2 overflow-y-auto pr-1">
          {tracks.map((track) => (
            <div key={track.id} className="grid grid-cols-[180px_1fr] gap-3">
              <button
                className={`rounded-2xl border px-3 py-3 text-left ${
                  track.id === selectedTrackId ? 'border-cyan/50 bg-cyan/10' : 'border-white/10 bg-black/20'
                }`}
                onClick={() => selectTrack(track.id)}
                type="button"
              >
                <div className="mb-2 flex items-center gap-2">
                  <span className="h-3 w-3 rounded-full" style={{ backgroundColor: track.color }} />
                  <span className="font-medium text-white">{track.name}</span>
                </div>
                <p className="text-xs uppercase tracking-[0.22em] text-white/45">{track.keyframes.length} keys</p>
              </button>

              <div
                className="timeline-grid relative h-16 rounded-2xl border border-white/10 bg-[#090c18]"
                onClick={jumpWithinTrack}
                role="presentation"
              >
                {track.keyframes.map((keyframe) => (
                  <button
                    key={keyframe.id}
                    className={`diamond absolute top-1/2 h-4 w-4 -translate-y-1/2 border ${
                      keyframe.id === selectedKeyframeId ? 'border-white bg-white' : 'border-white/40 bg-white/20'
                    }`}
                    style={{ left: `calc(${(keyframe.frame / totalFrames) * 100}% - 8px)` }}
                    onClick={(event) => {
                      event.stopPropagation()
                      selectKeyframe(track.id, keyframe.id, keyframe.frame)
                    }}
                    type="button"
                  />
                ))}
                <div
                  className="absolute inset-y-0 w-px bg-magenta shadow-[0_0_18px_rgba(245,86,255,0.55)]"
                  style={{ left: `${(currentFrame / totalFrames) * 100}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {selectedTrack && selectedKeyframe ? (
        <div className="mt-4 rounded-3xl border border-white/10 bg-black/20 p-4">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <p className="panel-heading">Keyframe Editor</p>
              <p className="mt-1 text-sm text-white/55">{selectedTrack.name}</p>
            </div>
            <button
              className="neon-button px-3 py-2 text-xs"
              onClick={() => removeKeyframe(selectedTrack.id, selectedKeyframe.id)}
              type="button"
            >
              Delete
            </button>
          </div>

          <div className="grid gap-4 md:grid-cols-4">
            <label className="block">
              <div className="mb-2 text-xs uppercase tracking-[0.25em] text-white/45">Frame</div>
              <input
                className="input-shell w-full"
                type="number"
                value={selectedKeyframe.frame}
                onChange={(event) =>
                  updateKeyframe(selectedTrack.id, selectedKeyframe.id, {
                    frame: Number(event.target.value),
                  })
                }
              />
            </label>
            <label className="block">
              <div className="mb-2 text-xs uppercase tracking-[0.25em] text-white/45">Intensity</div>
              <input
                className="input-shell w-full"
                max={1}
                min={0}
                step={0.05}
                type="number"
                value={selectedKeyframe.intensity ?? 1}
                onChange={(event) =>
                  updateKeyframe(selectedTrack.id, selectedKeyframe.id, {
                    intensity: Number(event.target.value),
                  })
                }
              />
            </label>
            <label className="block">
              <div className="mb-2 text-xs uppercase tracking-[0.25em] text-white/45">Color</div>
              <input
                className="input-shell h-11 w-full px-2"
                type="color"
                value={selectedKeyframe.color}
                onChange={(event) =>
                  updateKeyframe(selectedTrack.id, selectedKeyframe.id, {
                    color: event.target.value,
                  })
                }
              />
            </label>
            <label className="block">
              <div className="mb-2 text-xs uppercase tracking-[0.25em] text-white/45">Easing</div>
              <select
                className="input-shell w-full"
                value={selectedKeyframe.easing ?? 'linear'}
                onChange={(event) =>
                  updateKeyframe(selectedTrack.id, selectedKeyframe.id, {
                    easing: event.target.value,
                  })
                }
              >
                <option value="linear">linear</option>
                <option value="ease-in">ease-in</option>
                <option value="ease-out">ease-out</option>
                <option value="ease-in-out">ease-in-out</option>
              </select>
            </label>
          </div>
        </div>
      ) : null}
    </section>
  )
}

export default TimelineEditor
