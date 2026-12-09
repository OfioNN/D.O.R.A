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
  ['Asystent: generuje', { type: 'STATUS', stage: 'generating' }],
  ['Asystent: odpowiedź gotowa', { type: 'ANSWER_DONE' }],
  ['Asystent: błąd', { type: 'ERROR' }],
  ['DORA skończyła mówić', { type: 'SPEAKING_DONE' }],
  ['Backend niedostępny', { type: 'SERVICE_DOWN' }],
  ['Backend wrócił', { type: 'SERVICE_UP' }],
]

type Props = {
  state: string
  failedTranscripts: number
  onEvent: (event: InteractionEvent) => void
  mouth: number
  onMouth: (mouth: number) => void
}

export function DebugPanel({
  state,
  failedTranscripts,
  onEvent,
  mouth,
  onMouth,
}: Props) {
  return (
    <aside className="debug-panel" aria-label="Panel deweloperski">
      <p>
        stan: <code>{state}</code> · nieudane próby: {failedTranscripts}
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
    </aside>
  )
}
