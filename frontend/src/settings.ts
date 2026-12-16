// Ustawienia z okna „Ustawienia”, zapamiętane w localStorage.
export type Settings = {
  cameraId: string // '' = urządzenie domyślne
  micId: string
  volume: number // 0–1
  captions: boolean
  autoGreeting: boolean
  browserStt: boolean // tymczasowe STT przeglądarki – wysyła dźwięk do Google
}

const KEY = 'dora.settings'

export const DEFAULT_SETTINGS: Settings = {
  cameraId: '',
  micId: '',
  volume: 1,
  captions: true,
  autoGreeting: true,
  browserStt: false,
}

export function loadSettings(): Settings {
  try {
    return { ...DEFAULT_SETTINGS, ...JSON.parse(localStorage.getItem(KEY)!) }
  } catch {
    return DEFAULT_SETTINGS
  }
}

export const saveSettings = (settings: Settings) =>
  localStorage.setItem(KEY, JSON.stringify(settings))
