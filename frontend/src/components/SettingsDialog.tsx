import { useEffect, useRef, useState } from 'react'
import type { Settings } from '../settings.ts'
import './SettingsDialog.css'

type Props = {
  open: boolean
  settings: Settings
  sttSupported: boolean
  onChange: (patch: Partial<Settings>) => void
  onClose: () => void
}

export function SettingsDialog({
  open,
  settings,
  sttSupported,
  onChange,
  onClose,
}: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([])

  useEffect(() => {
    const dialog = ref.current!
    if (!open) {
      dialog.close()
      return
    }
    dialog.showModal()
    // Nazwy urządzeń są znane dopiero po zgodzie na kamerę/mikrofon.
    navigator.mediaDevices
      ?.enumerateDevices()
      .then(setDevices)
      .catch(() => {})
  }, [open])

  const deviceSelect = (
    label: string,
    kind: MediaDeviceKind,
    key: 'cameraId' | 'micId',
  ) => (
    <label className="settings__field">
      {label}
      <select
        value={settings[key]}
        onChange={(e) => onChange({ [key]: e.target.value })}
      >
        <option value="">Domyślne</option>
        {devices
          .filter((d) => d.kind === kind && d.deviceId)
          .map((d, i) => (
            <option key={d.deviceId} value={d.deviceId}>
              {d.label || `${label} ${i + 1}`}
            </option>
          ))}
      </select>
    </label>
  )

  const toggle = (
    label: string,
    key: 'captions' | 'autoGreeting' | 'browserStt',
  ) => (
    <label className="settings__toggle">
      <input
        type="checkbox"
        checked={settings[key]}
        onChange={(e) => onChange({ [key]: e.target.checked })}
      />
      {label}
    </label>
  )

  return (
    <dialog
      ref={ref}
      className="settings"
      aria-labelledby="settings-title"
      onClose={onClose}
      // Esc zamyka tylko okno, nie kończy rozmowy.
      onKeyDown={(e) => e.stopPropagation()}
    >
      <h2 id="settings-title">Ustawienia</h2>
      {deviceSelect('Kamera', 'videoinput', 'cameraId')}
      {deviceSelect('Mikrofon', 'audioinput', 'micId')}
      <label className="settings__field">
        Głośność: {Math.round(settings.volume * 100)}%
        <input
          type="range"
          min={0}
          max={1}
          step={0.1}
          value={settings.volume}
          onChange={(e) => onChange({ volume: e.target.valueAsNumber })}
        />
      </label>
      {toggle('Napisy odpowiedzi', 'captions')}
      {toggle('Automatyczne powitanie po wykryciu twarzy', 'autoGreeting')}
      {sttSupported && (
        <>
          {toggle('Rozpoznawanie mowy przez przeglądarkę', 'browserStt')}
          <p className="settings__warning">
            Tylko do testów: Chrome i Edge wysyłają nagranie na serwery Google.
            Bez tej opcji pytania wpisuje się w pole tekstowe.
          </p>
        </>
      )}
      <button type="button" className="settings__close" onClick={onClose}>
        Zamknij
      </button>
    </dialog>
  )
}
