import { and, assign, setup, type StateValue } from 'xstate'
import {
  ANSWER_TIMEOUT_MS,
  END_PHRASES,
  GREETING_COOLDOWN_MS,
  MAX_FAILED_TRANSCRIPTS,
  MIN_TRANSCRIPT_CONFIDENCE,
  SILENCE_MS,
} from '../config/interaction.ts'

// Zdarzenia abstrakcyjne: kamera (1.7), mowa (1.6) i asystent (1.5) tylko je wysyłają.
export type InteractionEvent =
  | { type: 'FACE_DETECTED' } // twarz ≥ 1 s i dość duża (próg liczy detektor)
  | { type: 'FACE_LOST' } // twarz niewidoczna > 5 s
  | { type: 'START' } // przycisk „Rozpocznij rozmowę”
  | { type: 'END' } // przycisk „Zakończ” lub Esc
  | { type: 'SPEECH_START' } // VAD: początek wypowiedzi
  | { type: 'SPEECH_END' } // VAD: koniec wypowiedzi
  | { type: 'TRANSCRIPT'; text: string; confidence: number }
  | { type: 'QUESTION'; text: string } // pole tekstowe lub podpowiedź – pomija STT
  | { type: 'STATUS'; stage: 'recognizing' | 'searching' | 'generating' }
  | { type: 'ANSWER_DONE' }
  | { type: 'ERROR' } // błąd asystenta w trakcie odpowiedzi
  | { type: 'SPEAKING_DONE' } // DORA skończyła mówić
  | { type: 'SERVICE_DOWN' } // backend niedostępny po ponownych próbach
  | { type: 'SERVICE_UP' }

export function isEndPhrase(text: string) {
  const normalized = text
    .toLowerCase()
    .replace(/[^\p{L}\s]/gu, '')
    .replace(/\s+/g, ' ')
    .trim()
  return END_PHRASES.includes(normalized)
}

const failedTranscript = (text: string, confidence: number) =>
  !text.trim() || confidence < MIN_TRANSCRIPT_CONFIDENCE

export const interactionMachine = setup({
  types: {
    context: {} as { failedTranscripts: number },
    events: {} as InteractionEvent,
  },
  delays: {
    SILENCE: SILENCE_MS,
    ANSWER_TIMEOUT: ANSWER_TIMEOUT_MS,
    COOLDOWN: GREETING_COOLDOWN_MS,
  },
  guards: {
    transcriptFailed: ({ event }) =>
      event.type === 'TRANSCRIPT' &&
      failedTranscript(event.text, event.confidence),
    lastAttempt: ({ context }) =>
      context.failedTranscripts + 1 >= MAX_FAILED_TRANSCRIPTS,
    endPhrase: ({ event }) =>
      event.type === 'TRANSCRIPT' && isEndPhrase(event.text),
    generating: ({ event }) =>
      event.type === 'STATUS' && event.stage === 'generating',
  },
  actions: {
    resetFailures: assign({ failedTranscripts: 0 }),
    countFailure: assign({
      failedTranscripts: ({ context }) => context.failedTranscripts + 1,
    }),
    logTimeout: () =>
      console.warn(
        'DORA: brak odpowiedzi w limicie czasu, zapytanie anulowane',
      ),
  },
}).createMachine({
  id: 'interaction',
  context: { failedTranscripts: 0 },
  initial: 'idle',
  on: { SERVICE_DOWN: '.unavailable' },
  states: {
    idle: {
      on: { FACE_DETECTED: 'conversation', START: 'conversation' },
    },
    conversation: {
      entry: 'resetFailures',
      initial: 'greeting',
      on: { END: 'farewell', FACE_LOST: 'ended' },
      states: {
        greeting: {
          on: {
            SPEAKING_DONE: 'listening',
            QUESTION: {
              target: 'processing.searching',
              actions: 'resetFailures',
            },
          },
        },
        listening: {
          initial: 'waiting',
          on: {
            QUESTION: {
              target: 'processing.searching',
              actions: 'resetFailures',
            },
          },
          states: {
            waiting: {
              after: { SILENCE: '#interaction.farewell' },
              on: { SPEECH_START: 'hearing' },
            },
            hearing: {
              on: { SPEECH_END: '#interaction.conversation.processing' },
            },
          },
        },
        processing: {
          initial: 'recognizing',
          // Bez ponawiania: po przeprosinach wracamy do słuchania.
          after: {
            ANSWER_TIMEOUT: { target: 'apology', actions: 'logTimeout' },
          },
          on: { ANSWER_DONE: 'answering', ERROR: 'apology' },
          states: {
            recognizing: {
              on: {
                TRANSCRIPT: [
                  {
                    guard: and(['transcriptFailed', 'lastAttempt']),
                    target: '#interaction.farewell',
                  },
                  {
                    guard: 'transcriptFailed',
                    target: '#interaction.conversation.reprompt',
                    actions: 'countFailure',
                  },
                  { guard: 'endPhrase', target: '#interaction.farewell' },
                  { target: 'searching', actions: 'resetFailures' },
                ],
              },
            },
            searching: {
              on: { STATUS: { guard: 'generating', target: 'generating' } },
            },
            generating: {},
          },
        },
        answering: { on: { SPEAKING_DONE: 'listening' } },
        reprompt: { on: { SPEAKING_DONE: 'listening' } },
        apology: { on: { SPEAKING_DONE: 'listening' } },
      },
    },
    farewell: { on: { SPEAKING_DONE: 'ended', START: 'conversation' } },
    // Blokada automatycznego powitania; przycisk działa od razu.
    ended: {
      after: { COOLDOWN: 'idle' },
      on: { START: 'conversation' },
    },
    unavailable: { on: { SERVICE_UP: 'idle' } },
  },
})

export type Tone = 'idle' | 'listening' | 'thinking' | 'speaking' | 'error'
export type AvatarPose =
  'idle' | 'waving' | 'listening' | 'thinking' | 'speaking' | 'worried'

// Pasek stanu i poza awatara (pkt 4 założeń i schematy), klucz = najgłębszy aktywny stan.
const STATUS = {
  idle: { label: 'Czekam na rozmowę', tone: 'idle', pose: 'idle' },
  greeting: { label: 'Zapraszam do rozmowy', tone: 'speaking', pose: 'waving' },
  waiting: { label: 'Słucham…', tone: 'listening', pose: 'listening' },
  hearing: { label: 'Słucham…', tone: 'listening', pose: 'listening' },
  recognizing: {
    label: 'Rozpoznaję mowę…',
    tone: 'thinking',
    pose: 'thinking',
  },
  searching: {
    label: 'Szukam w projektach…',
    tone: 'thinking',
    pose: 'thinking',
  },
  generating: { label: 'Myślę…', tone: 'thinking', pose: 'thinking' },
  answering: { label: 'Mówię…', tone: 'speaking', pose: 'speaking' },
  reprompt: {
    label: 'Nie zrozumiałam – powtórz lub wpisz pytanie',
    tone: 'speaking',
    pose: 'speaking',
  },
  apology: {
    label: 'Przepraszam, mam problem techniczny',
    tone: 'error',
    pose: 'worried',
  },
  farewell: { label: 'Do zobaczenia', tone: 'speaking', pose: 'waving' },
  ended: { label: 'Rozmowa zakończona', tone: 'idle', pose: 'idle' },
  unavailable: {
    label: 'DORA jest chwilowo niedostępna',
    tone: 'error',
    pose: 'worried',
  },
} satisfies Record<string, { label: string; tone: Tone; pose: AvatarPose }>

export type LeafState = keyof typeof STATUS

export function leafState(value: StateValue): LeafState {
  return typeof value === 'string'
    ? (value as LeafState)
    : leafState(Object.values(value)[0]!)
}

export function statusOf(value: StateValue) {
  const state = leafState(value)
  return { state, ...STATUS[state] }
}
