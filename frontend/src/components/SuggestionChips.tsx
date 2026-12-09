import './SuggestionChips.css'

type Props = {
  suggestions: string[]
  onPick: (question: string) => void
}

export function SuggestionChips({ suggestions, onPick }: Props) {
  return (
    <ul className="suggestions" aria-label="Podpowiedzi pytań">
      {suggestions.map((q) => (
        <li key={q}>
          <button type="button" onClick={() => onPick(q)}>
            {q}
          </button>
        </li>
      ))}
    </ul>
  )
}
