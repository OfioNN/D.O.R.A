import './StatusBar.css'

type Props = {
  label: string
  cameraOn: boolean
  micOn: boolean
  inConversation: boolean
  canStart?: boolean // false, gdy DORA jest niedostępna
  onStart: () => void
  onEnd: () => void
  onSettings: () => void
}

export function StatusBar({
  label,
  cameraOn,
  micOn,
  inConversation,
  canStart = true,
  onStart,
  onEnd,
  onSettings,
}: Props) {
  return (
    <header className="status-bar">
      <span className="status-bar__brand">
        DORA<small>asystentka portfolio</small>
      </span>
      <span className="status-bar__state" role="status">
        {label}
      </span>
      <span className="status-bar__devices">
        <span className="device" data-on={cameraOn}>
          {cameraOn ? 'Kamera' : 'Kamera wyłączona'}
        </span>
        <span className="device" data-on={micOn}>
          {micOn ? 'Mikrofon' : 'Mikrofon wyciszony'}
        </span>
      </span>
      <button
        type="button"
        className="status-bar__button"
        disabled={!inConversation && !canStart}
        onClick={inConversation ? onEnd : onStart}
      >
        {inConversation ? 'Zakończ' : 'Rozpocznij rozmowę'}
      </button>
      <button
        type="button"
        className="status-bar__button status-bar__icon"
        aria-label="Ustawienia"
        onClick={onSettings}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M4 7h10M18 7h2M4 17h4M12 17h8" />
          <circle cx="16" cy="7" r="2" />
          <circle cx="10" cy="17" r="2" />
        </svg>
      </button>
    </header>
  )
}
