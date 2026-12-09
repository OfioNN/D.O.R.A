import { describe, expect, it } from 'vitest'
import {
  VAD_END_MS,
  VAD_FRAME_MS,
  VAD_START_MS,
} from '../config/interaction.ts'
import { createVad, levelOf } from './vad.ts'

/** Przepuszcza ciąg poziomów (jeden na klatkę) przez VAD, zwraca czasy zdarzeń. */
function run(levels: number[]) {
  const vad = createVad()
  return levels.flatMap((level, i) => {
    const edge = vad(level, i * VAD_FRAME_MS)
    return edge ? [{ edge, ms: i * VAD_FRAME_MS }] : []
  })
}
const frames = (ms: number, level: number) =>
  Array<number>(ms / VAD_FRAME_MS).fill(level)

describe('levelOf', () => {
  it('cisza = 0, głośny sinus = 1, cichy pomiędzy', () => {
    const sine = (amp: number) =>
      Float32Array.from({ length: 1024 }, (_, i) => amp * Math.sin(i / 5))
    expect(levelOf(new Float32Array(1024))).toBe(0)
    expect(levelOf(sine(0.5))).toBe(1)
    expect(levelOf(sine(0.01))).toBeCloseTo(0.07, 2)
  })
})

describe('VAD', () => {
  it('wypowiedź w ciszy: początek po VAD_START_MS, koniec po VAD_END_MS ciszy', () => {
    const events = run([
      ...frames(1_000, 0.03),
      ...frames(2_000, 0.5),
      ...frames(1_500, 0.03),
    ])
    expect(events).toEqual([
      { edge: 'start', ms: 1_000 + VAD_START_MS },
      { edge: 'end', ms: 3_000 + VAD_END_MS },
    ])
  })

  it('krótka pauza między słowami nie kończy wypowiedzi', () => {
    const events = run([
      ...frames(500, 0.03),
      ...frames(1_000, 0.5),
      ...frames(VAD_END_MS - 200, 0.03),
      ...frames(1_000, 0.5),
      ...frames(1_500, 0.03),
    ])
    expect(events.map((e) => e.edge)).toEqual(['start', 'end'])
  })

  it('stuknięcie krótsze niż VAD_START_MS to nie mowa', () => {
    expect(
      run([...frames(500, 0.03), ...frames(100, 0.9), ...frames(500, 0.03)]),
    ).toEqual([])
  })

  it('w szumie tła mowa wykrywana dopiero wyraźnie ponad szumem', () => {
    const noisy = [...frames(2_000, 0.2), ...frames(1_000, 0.4)]
    expect(run(noisy)).toEqual([])
    expect(run([...frames(2_000, 0.2), ...frames(1_000, 0.8)])).toHaveLength(1)
  })

  it('hałas, który zaczął się i nie ustaje, nie trzyma „mowy” w nieskończoność', () => {
    const events = run([...frames(500, 0.03), ...frames(10_000, 0.5)])
    expect(events.map((e) => e.edge)).toEqual(['start', 'end'])
  })
})
