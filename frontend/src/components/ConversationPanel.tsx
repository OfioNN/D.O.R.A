import './ConversationPanel.css'

export type Source = { project: string; file: string }

type Props = {
  question?: string
  answer?: string
  sources?: Source[]
}

export function ConversationPanel({ question, answer, sources = [] }: Props) {
  return (
    <div className="conversation">
      {question ? (
        <>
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
        </>
      ) : (
        <p className="conversation__hint">
          Zapytaj o dowolny projekt, na przykład w którym użyto danej
          technologii.
        </p>
      )}
    </div>
  )
}
