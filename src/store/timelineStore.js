import { create } from 'zustand'
import { nanoid } from 'nanoid'
import { DEFAULT_TIMELINE } from '../data/pandolConfig'

function quantizeFrame(frame, fps, bpm) {
  const beatLength = (60 / bpm) * fps
  if (!Number.isFinite(beatLength) || beatLength <= 0) {
    return Math.round(frame)
  }

  return Math.round(frame / beatLength) * beatLength
}

function createTrackForGroup(group, totalFrames) {
  return {
    id: group.id,
    targetType: 'group',
    targetId: group.id,
    name: group.name,
    color: group.color,
    keyframes: [
      {
        id: nanoid(8),
        frame: 0,
        intensity: 0.82,
        color: group.color,
        effectType: 'pulse',
        effectParams: {
          frequency: 2.2,
          amplitude: 0.82,
          phase: 0,
        },
        easing: 'ease-in-out',
        offset: { x: 0, y: 0, z: 0 },
      },
      {
        id: nanoid(8),
        frame: Math.round(totalFrames * 0.33),
        intensity: 1,
        color: group.color,
        effectType: 'rainbow',
        effectParams: {
          speed: 1.4,
        },
        easing: 'ease-out',
        offset: { x: 0, y: 0, z: 0.18 },
      },
      {
        id: nanoid(8),
        frame: Math.round(totalFrames * 0.66),
        intensity: 0.78,
        color: group.color,
        effectType: 'chase',
        effectParams: {
          speed: 1.7,
          direction: 1,
          tail: 3,
        },
        easing: 'ease-in',
        offset: { x: 0, y: 0, z: 0.08 },
      },
      {
        id: nanoid(8),
        frame: totalFrames,
        intensity: 0.9,
        color: group.color,
        effectType: 'pulse',
        effectParams: {
          frequency: 2.6,
          amplitude: 0.78,
          phase: 90,
        },
        easing: 'linear',
        offset: { x: 0, y: 0, z: 0 },
      },
    ],
  }
}

function sortTrack(track) {
  return {
    ...track,
    keyframes: [...track.keyframes].sort((left, right) => left.frame - right.frame),
  }
}

export const useTimelineStore = create((set, get) => ({
  ...DEFAULT_TIMELINE,
  tracks: [],
  selectedTrackId: null,
  selectedKeyframeId: null,

  ensureTracksForGroups: (groups) =>
    set((state) => {
      const byId = new Map(state.tracks.map((track) => [track.targetId, track]))
      const tracks = groups.map((group) => {
        const existing = byId.get(group.id)
        if (!existing) {
          return createTrackForGroup(group, state.totalFrames)
        }

        return {
          ...existing,
          name: group.name,
          color: group.color,
        }
      })

      return {
        tracks: tracks.map(sortTrack),
        selectedTrackId:
          state.selectedTrackId && tracks.some((track) => track.id === state.selectedTrackId)
            ? state.selectedTrackId
            : tracks[0]?.id ?? null,
      }
    }),

  setCurrentFrame: (currentFrame) =>
    set((state) => ({
      currentFrame: Math.max(0, Math.min(state.totalFrames, Math.round(currentFrame))),
    })),

  setTotalFrames: (totalFrames) =>
    set((state) => ({
      totalFrames: Math.max(24, Math.round(totalFrames)),
      currentFrame: Math.min(state.currentFrame, Math.max(24, Math.round(totalFrames))),
      tracks: state.tracks.map((track) =>
        sortTrack({
          ...track,
          keyframes: track.keyframes.map((keyframe) => ({
            ...keyframe,
            frame: Math.min(Math.max(0, keyframe.frame), Math.max(24, Math.round(totalFrames))),
          })),
        }),
      ),
    })),

  setFps: (fps) => set({ fps: Math.max(12, Math.min(60, Math.round(fps))) }),
  setBpm: (bpm) => set({ bpm: Math.max(30, Math.min(240, Math.round(bpm))) }),
  setSpeed: (speed) => set({ speed: Math.max(0.25, Math.min(4, Number(speed))) }),
  toggleQuantize: () => set((state) => ({ quantize: !state.quantize })),

  play: () => set({ isPlaying: true }),
  pause: () => set({ isPlaying: false }),
  stop: () => set({ isPlaying: false, currentFrame: 0 }),
  toggleLoop: () => set((state) => ({ isLooping: !state.isLooping })),
  togglePlayback: () => set((state) => ({ isPlaying: !state.isPlaying })),

  advanceByDelta: (deltaMs) => {
    const state = get()
    if (!state.isPlaying) {
      return
    }

    const deltaFrames = (deltaMs / 1000) * state.fps * state.speed
    let nextFrame = state.currentFrame + deltaFrames

    if (nextFrame >= state.totalFrames) {
      if (state.isLooping) {
        nextFrame %= state.totalFrames || 1
      } else {
        nextFrame = state.totalFrames
      }
    }

    set({
      currentFrame: nextFrame,
      isPlaying: state.isLooping ? state.isPlaying : nextFrame < state.totalFrames,
    })
  },

  addKeyframe: (trackId, payload) =>
    set((state) => {
      const currentFrame = state.quantize
        ? quantizeFrame(state.currentFrame, state.fps, state.bpm)
        : state.currentFrame

      const tracks = state.tracks.map((track) => {
        if (track.id !== trackId) {
          return track
        }

        const existing = track.keyframes.find((keyframe) => Math.round(keyframe.frame) === Math.round(currentFrame))
        if (existing) {
          return sortTrack({
            ...track,
            keyframes: track.keyframes.map((keyframe) =>
              keyframe.id === existing.id
                ? {
                    ...keyframe,
                    ...payload,
                    frame: currentFrame,
                  }
                : keyframe,
            ),
          })
        }

        return sortTrack({
          ...track,
          keyframes: [
            ...track.keyframes,
            {
              id: nanoid(8),
              frame: currentFrame,
              intensity: 1,
              color: track.color,
              effectType: 'static',
              effectParams: {},
              easing: 'linear',
              offset: { x: 0, y: 0, z: 0 },
              ...payload,
            },
          ],
        })
      })

      return {
        tracks,
        selectedTrackId: trackId,
      }
    }),

  updateKeyframe: (trackId, keyframeId, patch) =>
    set((state) => ({
      tracks: state.tracks.map((track) =>
        track.id === trackId
          ? sortTrack({
              ...track,
              keyframes: track.keyframes.map((keyframe) =>
                keyframe.id === keyframeId ? { ...keyframe, ...patch } : keyframe,
              ),
            })
          : track,
      ),
    })),

  removeKeyframe: (trackId, keyframeId) =>
    set((state) => ({
      tracks: state.tracks.map((track) =>
        track.id === trackId
          ? sortTrack({
              ...track,
              keyframes: track.keyframes.filter((keyframe) => keyframe.id !== keyframeId),
            })
          : track,
      ),
      selectedKeyframeId: state.selectedKeyframeId === keyframeId ? null : state.selectedKeyframeId,
    })),

  selectTrack: (selectedTrackId) => set({ selectedTrackId }),
  selectKeyframe: (selectedTrackId, selectedKeyframeId, currentFrame) =>
    set({
      selectedTrackId,
      selectedKeyframeId,
      currentFrame,
    }),

  resetTimeline: () =>
    set({
      ...DEFAULT_TIMELINE,
      tracks: [],
      selectedTrackId: null,
      selectedKeyframeId: null,
    }),

  importTimeline: (timeline = {}) =>
    set((state) => ({
      currentFrame: timeline.currentFrame ?? DEFAULT_TIMELINE.currentFrame,
      totalFrames: timeline.totalFrames ?? DEFAULT_TIMELINE.totalFrames,
      fps: timeline.fps ?? DEFAULT_TIMELINE.fps,
      bpm: timeline.bpm ?? DEFAULT_TIMELINE.bpm,
      isPlaying: false,
      isLooping: timeline.isLooping ?? DEFAULT_TIMELINE.isLooping,
      speed: timeline.speed ?? DEFAULT_TIMELINE.speed,
      quantize: timeline.quantize ?? DEFAULT_TIMELINE.quantize,
      tracks: (timeline.tracks ?? state.tracks).map(sortTrack),
      selectedTrackId: timeline.tracks?.[0]?.id ?? state.selectedTrackId,
      selectedKeyframeId: null,
    })),
}))
