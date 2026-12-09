import { useMachine } from '@xstate/react'
import { useEffect, useState } from 'react'
import { MockAssistantClient } from './assistant/MockAssistantClient.ts'
import { AvatarStage } from './components/AvatarStage.tsx'
import { ConversationPanel } from './components/ConversationPanel.tsx'
import { DebugPanel } from './components/DebugPanel.tsx'
import { InputBar } from './components/InputBar.tsx'
import { StatusBar } from './components/StatusBar.tsx'
import { SuggestionChips } from './components/SuggestionChips.tsx'
import { interactionMachine, statusOf } from './machine/interactionMachine.ts'

const debug =
  import.meta.env.DEV && new URLSearchParams(location.search).has('debug')

// shortcut: zawsze mock, w 2.3 wybór mock/WebSocket przez VITE_ASSISTANT.
const assistant = new MockAssistantClient()
const noop = () => {}
const suggestions = [
  'Z czego zbudowana jest DORA?',
  'Gdzie używałem PostgreSQL?',
  'Pokaż projekty w Pythonie',
]

export default function App() {
  const [snapshot, send] = useMachine(interactionMachine, {
    input: { assistant },
  })
  const { state, label, tone, pose } = statusOf(snapshot.value)
  // Do 1.6 usta ustawia tylko suwak w panelu ?debug.
  const [mouth, setMouth] = useState(0)
  const ask = (text: string) => send({ type: 'QUESTION', text })

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') send({ type: 'END' })
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [send])

  return (
    <main className="app" data-tone={tone}>
      <StatusBar
        label={label}
        cameraOn
        micOn={snapshot.matches({ conversation: 'listening' })}
        inConversation={snapshot.matches('conversation')}
        onStart={() => send({ type: 'START' })}
        onEnd={() => send({ type: 'END' })}
        onSettings={noop}
      />
      <AvatarStage pose={pose} mouth={mouth} />
      <section className="talk" aria-label="Rozmowa">
        <ConversationPanel turns={snapshot.context.turns} />
        <div className="talk-controls">
          <SuggestionChips suggestions={suggestions} onPick={ask} />
          <InputBar micActive={false} onMic={noop} onSubmit={ask} />
        </div>
      </section>
      {debug && (
        <DebugPanel
          state={state}
          failedTranscripts={snapshot.context.failedTranscripts}
          onEvent={send}
          mouth={mouth}
          onMouth={setMouth}
          onAssistantMode={(mode) => (assistant.mode = mode)}
        />
      )}
    </main>
  )
}
