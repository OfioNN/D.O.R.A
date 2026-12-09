import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createActor } from 'xstate'
import {
  ANSWER_TIMEOUT_MS,
  GREETING_COOLDOWN_MS,
  SILENCE_MS,
} from '../config/interaction.ts'
import {
  interactionMachine,
  isEndPhrase,
  leafState,
  statusOf,
  type InteractionEvent,
} from './interactionMachine.ts'

let actor: ReturnType<typeof createActor<typeof interactionMachine>>
const send = (...events: InteractionEvent[]) => events.forEach(actor.send)
const state = () => leafState(actor.getSnapshot().value)

const OK = {
  type: 'TRANSCRIPT',
  text: 'Gdzie użyłem Dockera?',
  confidence: 0.9,
} as const
const NOISE = { type: 'TRANSCRIPT', text: '', confidence: 0 } as const
const DONE = {
  type: 'ANSWER_DONE',
  text: 'W projekcie sklep.',
  sources: [{ project: 'sklep', file: 'docker-compose.yml' }],
} as const satisfies InteractionEvent

// Klient asystenta, który nic nie wysyła sam – zdarzenia podajemy w testach.
const assistant = { ask: vi.fn(), cancel: vi.fn() }

/** Od bezczynności do słuchania: twarz → powitanie → koniec mowy powitania. */
const startListening = () =>
  send({ type: 'FACE_DETECTED' }, { type: 'SPEAKING_DONE' })
/** Wypowiedź użytkownika aż do transkrypcji. */
const say = (transcript: InteractionEvent) =>
  send({ type: 'SPEECH_START' }, { type: 'SPEECH_END' }, transcript)

beforeEach(() => {
  vi.useFakeTimers()
  vi.clearAllMocks()
  actor = createActor(interactionMachine, { input: { assistant } }).start()
})
afterEach(() => {
  actor.stop()
  vi.useRealTimers()
})

describe('wariant 1 – przebieg prawidłowy', () => {
  it('twarz → powitanie → słuchanie → przetwarzanie → mówienie → słuchanie', () => {
    expect(state()).toBe('idle')
    send({ type: 'FACE_DETECTED' })
    expect(state()).toBe('greeting')
    send({ type: 'SPEAKING_DONE' })
    expect(state()).toBe('waiting')
    send({ type: 'SPEECH_START' })
    expect(state()).toBe('hearing')
    send({ type: 'SPEECH_END' })
    expect(state()).toBe('recognizing')
    send(OK)
    expect(state()).toBe('searching')
    send({ type: 'STATUS', stage: 'generating' })
    expect(state()).toBe('generating')
    send(DONE)
    expect(state()).toBe('answering')
    send({ type: 'SPEAKING_DONE' })
    expect(state()).toBe('waiting')
  })

  it('pytanie z pola tekstowego pomija rozpoznawanie mowy', () => {
    startListening()
    send({ type: 'QUESTION', text: 'Co to DORA?' })
    expect(state()).toBe('searching')
  })

  it('mowa trwająca dłużej niż 15 s nie jest ciszą', () => {
    startListening()
    vi.advanceTimersByTime(SILENCE_MS - 1)
    send({ type: 'SPEECH_START' })
    vi.advanceTimersByTime(SILENCE_MS)
    expect(state()).toBe('hearing')
  })

  it('pożegnanie → blokada 30 s (twarz ignorowana) → bezczynność', () => {
    startListening()
    vi.advanceTimersByTime(SILENCE_MS)
    send({ type: 'SPEAKING_DONE' })
    expect(state()).toBe('ended')
    send({ type: 'FACE_DETECTED' })
    expect(state()).toBe('ended')
    vi.advanceTimersByTime(GREETING_COOLDOWN_MS)
    expect(state()).toBe('idle')
    send({ type: 'FACE_DETECTED' })
    expect(state()).toBe('greeting')
  })
})

describe('wariant 2 – przerwanie świadome', () => {
  it('„koniec” w czasie słuchania → pożegnanie', () => {
    startListening()
    say({ type: 'TRANSCRIPT', text: 'Koniec.', confidence: 0.9 })
    expect(state()).toBe('farewell')
  })

  it('„Dziękuję, to wszystko” → pożegnanie, ale pytanie ze słowem „koniec” nie', () => {
    expect(isEndPhrase('Dziękuję, to wszystko!')).toBe(true)
    expect(isEndPhrase('Jak działa koniec gry w projekcie?')).toBe(false)
  })

  it('przycisk / Esc w trakcie odpowiedzi → pożegnanie', () => {
    startListening()
    say(OK)
    send(DONE, { type: 'END' })
    expect(state()).toBe('farewell')
  })

  it('odejście w trakcie przetwarzania → od razu koniec rozmowy, bez mowy', () => {
    startListening()
    say(OK)
    send({ type: 'FACE_LOST' })
    expect(state()).toBe('ended')
    expect(statusOf(actor.getSnapshot().value).label).toBe('Rozmowa zakończona')
  })

  it('w blokadzie „Rozpocznij rozmowę” działa od razu', () => {
    startListening()
    send({ type: 'END' }, { type: 'SPEAKING_DONE' })
    expect(state()).toBe('ended')
    send({ type: 'START' })
    expect(state()).toBe('greeting')
    send({ type: 'END' }, { type: 'START' }) // także w trakcie pożegnania
    expect(state()).toBe('greeting')
  })

  it('„Rozpocznij rozmowę” z bezczynności (tryb zapasowy bez kamery)', () => {
    send({ type: 'START' })
    expect(state()).toBe('greeting')
  })
})

describe('wariant 3 – błędne dane', () => {
  it('cisza 15 s → pożegnanie, nie prośba o powtórzenie', () => {
    startListening()
    vi.advanceTimersByTime(SILENCE_MS - 1)
    expect(state()).toBe('waiting')
    vi.advanceTimersByTime(1)
    expect(state()).toBe('farewell')
  })

  it('cisza liczy się też po odpowiedzi', () => {
    startListening()
    say(OK)
    send(DONE, { type: 'SPEAKING_DONE' })
    vi.advanceTimersByTime(SILENCE_MS)
    expect(state()).toBe('farewell')
  })

  it('3 kolejne nieudane transkrypcje → pożegnanie', () => {
    startListening()
    say(NOISE)
    expect(state()).toBe('reprompt')
    send({ type: 'SPEAKING_DONE' })
    say({ type: 'TRANSCRIPT', text: 'eee', confidence: 0.2 })
    expect(state()).toBe('reprompt')
    send({ type: 'SPEAKING_DONE' })
    say(NOISE)
    expect(state()).toBe('farewell')
  })

  it('błąd – sukces – błąd – błąd nie kończy rozmowy (licznik zerowany)', () => {
    startListening()
    say(NOISE)
    send({ type: 'SPEAKING_DONE' })
    say(OK)
    send(DONE, { type: 'SPEAKING_DONE' })
    say(NOISE)
    send({ type: 'SPEAKING_DONE' })
    say(NOISE)
    expect(state()).toBe('reprompt')
    expect(actor.getSnapshot().context.failedTranscripts).toBe(2)
  })

  it('licznik zerowany na początku nowej rozmowy', () => {
    startListening()
    say(NOISE)
    send({ type: 'SPEAKING_DONE' })
    say(NOISE)
    expect(actor.getSnapshot().context.failedTranscripts).toBe(2)
    send({ type: 'END' }, { type: 'SPEAKING_DONE' }, { type: 'START' })
    expect(actor.getSnapshot().context.failedTranscripts).toBe(0)
  })
})

describe('wariant 4 – błąd systemu', () => {
  it('brak odpowiedzi w 30 s → przeprosiny → słuchanie, bez ponawiania', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    startListening()
    say(OK)
    vi.advanceTimersByTime(ANSWER_TIMEOUT_MS)
    expect(state()).toBe('apology')
    expect(warn).toHaveBeenCalledOnce()
    send({ type: 'SPEAKING_DONE' })
    expect(state()).toBe('waiting')
    // Bez pętli: dalej tylko zwykła cisza, żadnego ponownego zapytania.
    vi.advanceTimersByTime(SILENCE_MS)
    expect(state()).toBe('farewell')
    expect(warn).toHaveBeenCalledOnce()
  })

  it('odpowiedź przed limitem anuluje licznik czasu', () => {
    startListening()
    say(OK)
    vi.advanceTimersByTime(ANSWER_TIMEOUT_MS - 1)
    send(DONE)
    vi.advanceTimersByTime(ANSWER_TIMEOUT_MS)
    expect(state()).toBe('answering')
  })

  it('błąd asystenta → przeprosiny', () => {
    startListening()
    send({ type: 'QUESTION', text: 'Co to DORA?' }, { type: 'ERROR' })
    expect(state()).toBe('apology')
    expect(statusOf(actor.getSnapshot().value).tone).toBe('error')
  })

  it('backend niedostępny z każdego stanu → ekran niedostępności → bezczynność', () => {
    startListening()
    send({ type: 'SERVICE_DOWN' })
    expect(statusOf(actor.getSnapshot().value).label).toBe(
      'DORA jest chwilowo niedostępna',
    )
    send({ type: 'FACE_DETECTED' })
    expect(state()).toBe('unavailable')
    send({ type: 'SERVICE_UP' })
    expect(state()).toBe('idle')
  })
})

describe('asystent i historia rozmowy', () => {
  const turns = () => actor.getSnapshot().context.turns

  it('pytanie trafia do asystenta, zdarzenia budują odpowiedź ze źródłami', () => {
    startListening()
    say(OK)
    expect(assistant.ask).toHaveBeenCalledWith(OK.text, expect.any(Function))
    const onEvent = assistant.ask.mock.calls[0]![1]
    onEvent({ type: 'status', stage: 'generating' })
    expect(state()).toBe('generating')
    onEvent({ type: 'answer_delta', text: 'W projekcie' })
    onEvent({ type: 'answer_delta', text: ' sklep' })
    expect(turns()).toEqual([
      { question: OK.text, answer: 'W projekcie sklep', sources: [] },
    ])
    onEvent({ type: 'answer_done', text: DONE.text, sources: DONE.sources })
    expect(state()).toBe('answering')
    expect(turns()[0]).toMatchObject({
      answer: DONE.text,
      sources: DONE.sources,
    })
    expect(assistant.cancel).not.toHaveBeenCalled()
  })

  it('limit 30 s anuluje zapytanie u asystenta', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    startListening()
    send({ type: 'QUESTION', text: 'Co to DORA?' })
    vi.advanceTimersByTime(ANSWER_TIMEOUT_MS)
    expect(assistant.cancel).toHaveBeenCalledOnce()
  })

  it('historia rośnie w rozmowie i znika przy pożegnaniu', () => {
    startListening()
    send({ type: 'QUESTION', text: 'A?' }, DONE, { type: 'SPEAKING_DONE' })
    send({ type: 'QUESTION', text: 'B?' })
    expect(turns().map((t) => t.question)).toEqual(['A?', 'B?'])
    assistant.cancel.mockClear()
    send({ type: 'END' })
    expect(assistant.cancel).toHaveBeenCalledOnce()
    expect(turns()).toEqual([])
  })
})

describe('poza awatara', () => {
  it('podąża za stanami rozmowy (pkt 4 założeń)', () => {
    const pose = () => statusOf(actor.getSnapshot().value).pose
    expect(pose()).toBe('idle')
    send({ type: 'FACE_DETECTED' })
    expect(pose()).toBe('waving')
    send({ type: 'SPEAKING_DONE' })
    expect(pose()).toBe('listening')
    say(OK)
    expect(pose()).toBe('thinking')
    send(DONE)
    expect(pose()).toBe('speaking')
    send({ type: 'SERVICE_DOWN' })
    expect(pose()).toBe('worried')
  })
})
