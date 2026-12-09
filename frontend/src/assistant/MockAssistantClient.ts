import type {
  AssistantClient,
  AssistantEvent,
  Source,
} from './AssistantClient.ts'

/** normal – odpowiada; error – błąd modelu; timeout – milknie po „generuję” (limit 30 s w automacie). */
export type MockMode = 'normal' | 'error' | 'timeout'

// Opóźnienia zbliżone do lokalnego modelu ~4B (ms).
const SEARCH_MS = 400
const GENERATE_MS = 800
const FIRST_TOKEN_MS = 700
const WORD_MS = 90

const NOT_FOUND = 'Nie znalazłam tego w projektach. Zapytaj o inny projekt.'

// Przykładowe projekty – pierwsze pasujące słowo kluczowe wygrywa.
const ANSWERS: { keywords: string[]; text: string; sources: Source[] }[] = [
  {
    keywords: ['dora'],
    text: 'Jestem zbudowana z dwóch części. Interfejs to React z TypeScriptem, a rozmową steruje automat stanów w XState. Backend w Pythonie z FastAPI łączy się z lokalnym modelem językowym przez Ollamę.',
    sources: [
      { project: 'dora', file: 'frontend/src/machine/interactionMachine.ts' },
      { project: 'dora', file: 'docs/zalozenia-projektu.md' },
    ],
  },
  {
    keywords: ['postgres'],
    text: 'PostgreSQL działa w projekcie kino-rezerwacje. Przechowuje seanse, sale i rezerwacje miejsc, a migracje schematu robi Prisma.',
    sources: [
      { project: 'kino-rezerwacje', file: 'server/prisma/schema.prisma' },
      { project: 'kino-rezerwacje', file: 'docker-compose.yml' },
    ],
  },
  {
    keywords: ['python'],
    text: 'W Pythonie są dwa projekty. Analiza-pogody pobiera dane z czujników i rysuje wykresy w pandas, a w DORZE w Pythonie napisany jest backend.',
    sources: [
      { project: 'analiza-pogody', file: 'pyproject.toml' },
      { project: 'dora', file: 'backend/pyproject.toml' },
    ],
  },
  {
    keywords: ['docker'],
    text: 'Dockera użyto w projekcie kino-rezerwacje. Docker Compose uruchamia tam serwer aplikacji i bazę PostgreSQL jednym poleceniem.',
    sources: [{ project: 'kino-rezerwacje', file: 'docker-compose.yml' }],
  },
  {
    keywords: ['websocket'],
    text: 'WebSocketów użyto w dwóch projektach. W kino-rezerwacje serwer na żywo odświeża zajęte miejsca na sali, a w smart-garden moduł ESP32 wysyła odczyty czujników do panelu.',
    sources: [
      { project: 'kino-rezerwacje', file: 'server/src/realtime.ts' },
      { project: 'smart-garden', file: 'firmware/src/ws_client.cpp' },
    ],
  },
]

type Step = [delayMs: number, event: AssistantEvent]

function script(question: string, mode: MockMode): Step[] {
  const steps: Step[] = [[SEARCH_MS, { type: 'status', stage: 'searching' }]]
  if (mode === 'error') {
    return [
      ...steps,
      [
        GENERATE_MS,
        { type: 'error', kind: 'model', message: 'Model nie odpowiada.' },
      ],
    ]
  }
  steps.push([GENERATE_MS, { type: 'status', stage: 'generating' }])
  if (mode === 'timeout') return steps

  const q = question.toLowerCase()
  const found = ANSWERS.find((a) => a.keywords.some((k) => q.includes(k)))
  const text = found?.text ?? NOT_FOUND
  text.split(' ').forEach((word, i) => {
    steps.push([
      i === 0 ? FIRST_TOKEN_MS : WORD_MS,
      { type: 'answer_delta', text: i === 0 ? word : ` ${word}` },
    ])
  })
  steps.push([
    WORD_MS,
    { type: 'answer_done', text, sources: found?.sources ?? [] },
  ])
  return steps
}

export class MockAssistantClient implements AssistantClient {
  mode: MockMode = 'normal'
  private timer?: ReturnType<typeof setTimeout>

  ask(question: string, onEvent: (event: AssistantEvent) => void) {
    this.cancel()
    const steps = script(question, this.mode)
    const next = (i: number) => {
      const step = steps[i]
      if (!step) return
      this.timer = setTimeout(() => {
        onEvent(step[1])
        next(i + 1)
      }, step[0])
    }
    next(0)
  }

  cancel() {
    clearTimeout(this.timer)
  }
}
