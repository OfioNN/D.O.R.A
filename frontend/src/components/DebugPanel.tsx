import type { MockMode } from '../assistant/MockAssistantClient.ts'
import type { InteractionEvent } from '../machine/interactionMachine.ts'
import './DebugPanel.css'

// Symulacja zdarzeń kamery, mowy i asystenta – ręczne przejście wariantów bez urządzeń.
const EVENTS: [string, InteractionEvent][] = [
  ['Twarz wykryta', { type: 'FACE_DETECTED' }],
  ['Twarz zniknęła (> 5 s)', { type: 'FACE_LOST' }],
  ['Początek mowy', { type: 'SPEECH_START' }],
  ['Koniec mowy', { type: 'SPEECH_END' }],
  [
    'Transkrypcja poprawna',
    {
      type: 'TRANSCRIPT',
      text: 'W którym projekcie użyłem Dockera?',
      confidence: 0.9,
    },
  ],
  [
    'Transkrypcja niezrozumiała',
    { type: 'TRANSCRIPT', text: '', confidence: 0 },
  ],
  [
    'Powiedziano „koniec”',
    { type: 'TRANSCRIPT', text: 'Koniec', confidence: 0.9 },
  ],
  ['DORA skończyła mówić', { type: 'SPEAKING_DONE' }],
  ['Backend niedostępny', { type: 'SERVICE_DOWN' }],
  ['Backend wrócił', { type: 'SERVICE_UP' }],
]

type Props = {
  state: string
  failedTranscripts: number
  faceWidth: number // do kalibracji FACE_MIN_WIDTH
  onEvent: (event: InteractionEvent) => void
  mouth: number
  onMouth: (mouth: number) => void
  onAssistantMode: (mode: MockMode) => void
  browserStt?: boolean // undefined = przeglądarka bez rozpoznawania mowy
  onBrowserStt: (on: boolean) => void
}

export function DebugPanel({
  state,
  failedTranscripts,
  faceWidth,
  onEvent,
  mouth,
  onMouth,
  onAssistantMode,
  browserStt,
  onBrowserStt,
}: Props) {
  return (
    <aside className="debug-panel" aria-label="Panel deweloperski">
      <p>
        stan: <code>{state}</code> · nieudane próby: {failedTranscripts} ·
        twarz: {faceWidth.toFixed(2)}
      </p>
      {EVENTS.map(([label, event]) => (
        <button key={label} type="button" onClick={() => onEvent(event)}>
          {label}
        </button>
      ))}
      <label>
        usta
        <input
          type="range"
          min={0}
          max={1}
          step={0.05}
          value={mouth}
          onChange={(e) => onMouth(e.target.valueAsNumber)}
        />
      </label>
      <label>
        asystent
        <select
          defaultValue="normal"
          onChange={(e) => onAssistantMode(e.target.value as MockMode)}
        >
          <option value="normal">odpowiada</option>
          <option value="error">błąd</option>
          <option value="timeout">brak odpowiedzi (30 s)</option>
        </select>
      </label>
      {browserStt !== undefined && (
        <label>
          <input
            type="checkbox"
            checked={browserStt}
            onChange={(e) => onBrowserStt(e.target.checked)}
          />
          mowa przez przeglądarkę (wysyła dźwięk do Google)
        </label>
      )}
    </aside>
  )
}
