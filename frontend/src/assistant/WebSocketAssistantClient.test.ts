import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { AssistantEvent } from './AssistantClient.ts'
import { WebSocketAssistantClient } from './WebSocketAssistantClient.ts'

// Sztuczny serwer: test otwiera, zamyka i wysyła wiadomości za backend.
class FakeSocket {
  static all: FakeSocket[] = []
  static OPEN = 1
  readyState = 0
  sent: unknown[] = []
  onopen?: () => void
  onmessage?: (m: { data: string }) => void
  onclose?: () => void
  constructor() {
    FakeSocket.all.push(this)
  }
  send(data: string) {
    this.sent.push(JSON.parse(data))
  }
  close() {
    this.readyState = 3
    this.onclose?.()
  }
  open() {
    this.readyState = 1
    this.onopen?.()
  }
  receive(event: AssistantEvent) {
    this.onmessage?.({ data: JSON.stringify(event) })
  }
}
const last = () => FakeSocket.all.at(-1)!

beforeEach(() => {
  FakeSocket.all = []
  vi.useFakeTimers()
  vi.stubGlobal('WebSocket', FakeSocket)
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

function connected() {
  const client = new WebSocketAssistantClient('ws://test/ws')
  const available = vi.fn()
  const unwatch = client.watch(available)
  last().open()
  return { client, available, unwatch }
}

it('wysyła pytanie i przekazuje zdarzenia odpowiedzi w kolejności', () => {
  const { client } = connected()
  const events: AssistantEvent[] = []
  client.ask('Gdzie Docker?', (e) => events.push(e))
  expect(last().sent).toEqual([{ type: 'question', text: 'Gdzie Docker?' }])

  const answer: AssistantEvent[] = [
    { type: 'status', stage: 'searching' },
    { type: 'answer_delta', text: 'W kinie' },
    { type: 'answer_done', text: 'W kinie', sources: [] },
  ]
  answer.forEach((e) => last().receive(e))
  last().receive({ type: 'answer_delta', text: 'spóźnione' })
  expect(events).toEqual(answer)
})

it('cancel wysyła „cancel” i ucisza dalsze zdarzenia', () => {
  const { client } = connected()
  const onEvent = vi.fn()
  client.ask('Pytanie', onEvent)
  client.cancel()
  last().receive({ type: 'answer_delta', text: 'x' })
  expect(onEvent).not.toHaveBeenCalled()
  expect(last().sent.at(-1)).toEqual({ type: 'cancel' })
})

it('zerwanie w trakcie odpowiedzi → od razu błąd połączenia', () => {
  const { client } = connected()
  const onEvent = vi.fn()
  client.ask('Pytanie', onEvent)
  last().close()
  expect(onEvent).toHaveBeenCalledWith(
    expect.objectContaining({ type: 'error', kind: 'connection' }),
  )
})

it('pytanie bez połączenia → błąd połączenia', async () => {
  const client = new WebSocketAssistantClient('ws://test/ws')
  const onEvent = vi.fn()
  client.ask('Pytanie', onEvent)
  await Promise.resolve()
  expect(onEvent).toHaveBeenCalledWith(
    expect.objectContaining({ type: 'error', kind: 'connection' }),
  )
})

it('łączy ponownie co 5 s, po 3 próbach niedostępna, potem sprawdza co 30 s', () => {
  const { available } = connected()
  expect(available).toHaveBeenLastCalledWith(true)
  last().close()

  for (let i = 0; i < 3; i++) {
    const before = FakeSocket.all.length
    vi.advanceTimersByTime(4_999)
    expect(FakeSocket.all).toHaveLength(before)
    vi.advanceTimersByTime(1)
    expect(FakeSocket.all).toHaveLength(before + 1)
    last().close() // próba nieudana
  }
  expect(available).toHaveBeenLastCalledWith(false)

  vi.advanceTimersByTime(29_999)
  const before = FakeSocket.all.length
  vi.advanceTimersByTime(1)
  expect(FakeSocket.all).toHaveLength(before + 1)
  last().open()
  expect(available).toHaveBeenLastCalledWith(true)
})

it('po zakończeniu śledzenia nie łączy ponownie', () => {
  const { unwatch } = connected()
  unwatch()
  vi.advanceTimersByTime(60_000)
  expect(FakeSocket.all).toHaveLength(1)
})
