import { Fragment, useEffect, useRef } from 'react'
import type { Turn } from '../machine/interactionMachine.ts'
import './ConversationPanel.css'

type Props = {
  turns: Turn[]
  captions?: boolean // false = bez tekstu odpowiedzi (źródła zostają)
  hint?: string // zamiast podpowiedzi, np. gdy DORA jest niedostępna
}

const HINT =
  'Zapytaj o dowolny projekt, na przykład w którym użyto danej technologii.'

export function ConversationPanel({ turns, captions = true, hint }: Props) {
  const ref = useRef<HTMLDivElement>(null)

  // Napisy dopisują się na dole – trzymamy widok przy najnowszym fragmencie.
  useEffect(() => {
    const el = ref.current
    if (el) el.scrollTop = el.scrollHeight
  }, [turns])

  return (
    // role="log": czytnik ekranu ogłasza dopisywane pytania i napisy.
    <div className="conversation" role="log" ref={ref}>
      {hint ? (
        <p className="conversation__hint">{hint}</p>
      ) : turns.length ? (
        turns.map(({ question, answer, sources }, i) => (
          <Fragment key={i}>
            <p className="conversation__question">
              <span>Twoje pytanie</span>
              {question}
            </p>
            {answer && (
              <div className="conversation__answer">
                {captions && <p>{answer}</p>}
                {sources.length > 0 && (
                  <ul className="conversation__sources" aria-label="Źródła">
                    {sources.map((s) => (
                      <li key={`${s.project}/${s.file}`}>
                        <strong>{s.project}</strong>
                        <code>{s.file}</code>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </Fragment>
        ))
      ) : (
        <p className="conversation__hint">{HINT}</p>
      )}
    </div>
  )
}
