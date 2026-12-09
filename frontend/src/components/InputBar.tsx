import type { CSSProperties, FormEvent } from 'react'
import './InputBar.css'

type Props = {
  micActive: boolean
  level: number // 0–1, poziom głosu z mikrofonu
  onMic: () => void
  onSubmit: (text: string) => void
}

export function InputBar({ micActive, level, onMic, onSubmit }: Props) {
  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const input = e.currentTarget.elements.namedItem(
      'question',
    ) as HTMLInputElement
    const text = input.value.trim()
    if (!text) return
    onSubmit(text)
    input.value = ''
  }

  return (
    <form className="input-bar" onSubmit={handleSubmit}>
      <button
        type="button"
        className="input-bar__mic"
        aria-label="Mikrofon"
        aria-pressed={micActive}
        style={{ '--level': level } as CSSProperties}
        onClick={onMic}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <rect x="9" y="3" width="6" height="11" rx="3" />
          <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
        </svg>
      </button>
      <input
        name="question"
        className="input-bar__field"
        aria-label="Pytanie"
        placeholder="Albo napisz pytanie i naciśnij Enter"
        autoComplete="off"
      />
    </form>
  )
}
