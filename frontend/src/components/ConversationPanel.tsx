import { Fragment, useEffect, useRef } from 'react'
import type { Turn } from '../machine/interactionMachine.ts'
import './ConversationPanel.css'

type Props = { turns: Turn[] }

export function ConversationPanel({ turns }: Props) {
  const ref = useRef<HTMLDivElement>(null)

  // Napisy dopisują się na dole – trzymamy widok przy najnowszym fragmencie.
  useEffect(() => {
    const el = ref.current
    if (el) el.scrollTop = el.scrollHeight
  }, [turns])

  return (
    <div className="conversation" ref={ref}>
      {turns.length ? (
        turns.map(({ question, answer, sources }, i) => (
          <Fragment key={i}>
            <p className="conversation__question">
              <span>Twoje pytanie</span>
              {question}
            </p>
            {answer && (
              <div className="conversation__answer">
                <p aria-live="polite">{answer}</p>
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
        <p className="conversation__hint">
          Zapytaj o dowolny projekt, na przykład w którym użyto danej
          technologii.
        </p>
      )}
    </div>
  )
}
