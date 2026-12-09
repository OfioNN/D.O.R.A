import { AvatarStage } from './components/AvatarStage.tsx'
import { ConversationPanel } from './components/ConversationPanel.tsx'
import { InputBar } from './components/InputBar.tsx'
import { StatusBar } from './components/StatusBar.tsx'
import { SuggestionChips } from './components/SuggestionChips.tsx'

// Przykładowe dane do czasu automatu stanów (1.3) i podstawionego asystenta (1.5).
const noop = () => {}
const suggestions = [
  'Z czego zbudowana jest DORA?',
  'Gdzie używałem PostgreSQL?',
  'Pokaż projekty w Pythonie',
]

export default function App() {
  return (
    <main className="app" data-tone="speaking">
      <StatusBar
        label="Mówię…"
        cameraOn
        micOn={false}
        onEnd={noop}
        onSettings={noop}
      />
      <AvatarStage />
      <section className="talk" aria-label="Rozmowa">
        <ConversationPanel
          question="W którym projekcie używałem WebSocketów?"
          answer="WebSocketów użyto w dwóch projektach. W kino-rezerwacje serwer na żywo odświeża zajęte miejsca na sali, a w smart-garden moduł ESP32 wysyła odczyty czujników do panelu."
          sources={[
            { project: 'kino-rezerwacje', file: 'server/src/realtime.ts' },
            { project: 'smart-garden', file: 'firmware/src/ws_client.cpp' },
          ]}
        />
        <div className="talk-controls">
          <SuggestionChips suggestions={suggestions} onPick={noop} />
          <InputBar micActive={false} onMic={noop} onSubmit={noop} />
        </div>
      </section>
    </main>
  )
}
