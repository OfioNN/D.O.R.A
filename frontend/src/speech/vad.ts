import {
  LEVEL_GAIN,
  VAD_END_MS,
  VAD_MIN_LEVEL,
  VAD_NOISE_RATIO,
  VAD_START_MS,
} from '../config/interaction.ts'

/** Poziom głosu 0–1 z próbek audio [-1, 1]. */
export function levelOf(samples: Float32Array) {
  let sum = 0
  for (const s of samples) sum += s * s
  return Math.min(1, Math.sqrt(sum / samples.length) * LEVEL_GAIN)
}

/**
 * VAD z progiem energii. Szum tła śledzi minima poziomu i powoli rośnie (także w trakcie mowy),
 * więc stały hałas (wentylator) po kilku sekundach przestaje być „mową”. Start od poziomu pierwszej klatki.
 */
export function createVad() {
  let noise: number | undefined
  let speaking = false
  let since: number | null = null
  return (level: number, now: number): 'start' | 'end' | null => {
    noise = Math.min(level, (noise ?? level) * 1.02 + 0.0005)
    const loud = level > Math.max(VAD_MIN_LEVEL, noise * VAD_NOISE_RATIO)
    if (loud === speaking) {
      since = null
      return null
    }
    since ??= now
    if (now - since < (speaking ? VAD_END_MS : VAD_START_MS)) return null
    speaking = loud
    since = null
    return speaking ? 'start' : 'end'
  }
}
