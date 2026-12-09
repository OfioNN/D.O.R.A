import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { AssistantEvent } from './AssistantClient.ts'
import { MockAssistantClient } from './MockAssistantClient.ts'

let mock: MockAssistantClient
let events: AssistantEvent[]
const ask = (question: string) =>
  mock.ask(question, (e) => {
    events.push(e)
  })

beforeEach(() => {
  vi.useFakeTimers()
  mock = new MockAssistantClient()
  events = []
})
afterEach(() => {
  vi.useRealTimers()
})

it('status → strumień słów → pełna odpowiedź ze źródłami', () => {
  ask('Gdzie używałem PostgreSQL?')
  vi.runAllTimers()
  const types = events.map((e) => e.type)
  expect(types.slice(0, 3)).toEqual(['status', 'status', 'answer_delta'])
  expect(types.at(-1)).toBe('answer_done')
  const done = events.at(-1) as Extract<AssistantEvent, { type: 'answer_done' }>
  const streamed = events
    .flatMap((e) => (e.type === 'answer_delta' ? [e.text] : []))
    .join('')
  expect(streamed).toBe(done.text)
  expect(done.sources[0]?.project).toBe('kino-rezerwacje')
})

it('nieznane pytanie → „nie znalazłam”, bez źródeł', () => {
  ask('Jaka jest pogoda na Marsie?')
  vi.runAllTimers()
  expect(events.at(-1)).toMatchObject({ type: 'answer_done', sources: [] })
  expect(JSON.stringify(events.at(-1))).toContain('Nie znalazłam')
})

it('cancel przerywa strumień', () => {
  ask('Z czego zbudowana jest DORA?')
  vi.advanceTimersByTime(2_000)
  const count = events.length
  expect(count).toBeGreaterThan(0)
  mock.cancel()
  vi.runAllTimers()
  expect(events).toHaveLength(count)
  expect(events.some((e) => e.type === 'answer_done')).toBe(false)
})

it('tryby: błąd kończy się zdarzeniem error, timeout milknie po „generuję”', () => {
  mock.mode = 'error'
  ask('Co to DORA?')
  vi.runAllTimers()
  expect(events.at(-1)?.type).toBe('error')

  events = []
  mock.mode = 'timeout'
  ask('Co to DORA?')
  vi.runAllTimers()
  expect(events.at(-1)).toEqual({ type: 'status', stage: 'generating' })
})
