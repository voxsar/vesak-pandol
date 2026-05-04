export const GRID_DENSITIES = [4, 6, 8, 10, 12]

export const EFFECT_OPTIONS = ['static', 'pulse', 'strobe', 'fade', 'rainbow', 'chase']

export const TOOL_OPTIONS = [
  { id: 'place', label: 'Place' },
  { id: 'select', label: 'Select' },
  { id: 'paint', label: 'Paint' },
  { id: 'move', label: 'Move' },
  { id: 'erase', label: 'Erase' },
]

export const DEFAULT_GROUPS = [
  { id: 'group-cyan', name: 'Group_Cyan', color: '#29d7ff' },
  { id: 'group-magenta', name: 'Group_Magenta', color: '#ff57f6' },
  { id: 'group-gold', name: 'Group_Gold', color: '#ffc857' },
  { id: 'group-white', name: 'Group_White', color: '#f5f5ff' },
]

export const PALETTES = {
  cyber: ['#29d7ff', '#ff57f6', '#ffc857', '#f5f5ff', '#8e5cff'],
  vesak: ['#f7b801', '#ff6b6b', '#4cc9f0', '#ffffff', '#9d4edd'],
  warm: ['#ff7b54', '#ffd166', '#ffe29a', '#f8f9fa', '#fb7185'],
}

export const DEFAULT_EFFECT_PARAMS = {
  static: {},
  pulse: {
    frequency: 2.4,
    amplitude: 0.82,
    phase: 0,
    offsetStep: 0.18,
    zLift: 0.18,
  },
  strobe: {
    onFrames: 3,
    offFrames: 5,
    zLift: 0.06,
  },
  fade: {
    startIntensity: 0.12,
    endIntensity: 1,
    duration: 36,
    zLift: 0.12,
  },
  rainbow: {
    speed: 1.4,
    zLift: 0.2,
  },
  chase: {
    speed: 2,
    direction: 1,
    tail: 3,
    sequence: ['#29d7ff', '#ff57f6', '#ffc857', '#f5f5ff'],
    zLift: 0.22,
  },
}

export const DEFAULT_TIMELINE = {
  currentFrame: 0,
  totalFrames: 120,
  fps: 30,
  bpm: 120,
  isPlaying: false,
  isLooping: true,
  speed: 1,
  quantize: true,
}
