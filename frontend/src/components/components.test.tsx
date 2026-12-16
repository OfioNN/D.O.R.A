import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { AvatarStage } from './AvatarStage.tsx'
import { ConversationPanel } from './ConversationPanel.tsx'
import { InputBar } from './InputBar.tsx'
import { StatusBar } from './StatusBar.tsx'
import { SuggestionChips } from './SuggestionChips.tsx'

describe('StatusBar', () => {
  it('pokazuje stan i urządzenia, „Zakończ” wywołuje onEnd', () => {
    const onEnd = vi.fn()
    render(
      <StatusBar
        label="Słucham…"
        cameraOn={false}
        micOn
        inConversation
        onStart={() => {}}
        onEnd={onEnd}
        onSettings={() => {}}
      />,
    )
    expect(screen.getByRole('status')).toHaveTextContent('Słucham…')
    expect(screen.getByText('Kamera wyłączona')).toBeInTheDocument()
    expect(screen.getByText('Mikrofon')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Zakończ' }))
    expect(onEnd).toHaveBeenCalledOnce()
  })

  it('poza rozmową przycisk „Rozpocznij rozmowę” wywołuje onStart', () => {
    const onStart = vi.fn()
    render(
      <StatusBar
        label="Czekam na rozmowę"
        cameraOn
        micOn={false}
        inConversation={false}
        onStart={onStart}
        onEnd={() => {}}
        onSettings={() => {}}
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Rozpocznij rozmowę' }))
    expect(onStart).toHaveBeenCalledOnce()
  })

  it('gdy DORA niedostępna, „Rozpocznij rozmowę” jest wyłączony', () => {
    render(
      <StatusBar
        label="DORA jest chwilowo niedostępna"
        cameraOn
        micOn={false}
        inConversation={false}
        canStart={false}
        onStart={() => {}}
        onEnd={() => {}}
        onSettings={() => {}}
      />,
    )
    expect(
      screen.getByRole('button', { name: 'Rozpocznij rozmowę' }),
    ).toBeDisabled()
  })
})

describe('ConversationPanel', () => {
  it('bez pytania pokazuje podpowiedź, a gdy DORA niedostępna – komunikat', () => {
    const { rerender } = render(<ConversationPanel turns={[]} />)
    expect(screen.getByText(/Zapytaj o dowolny projekt/)).toBeInTheDocument()
    rerender(<ConversationPanel turns={[]} hint="DORA jest niedostępna" />)
    expect(screen.getByRole('log')).toHaveTextContent('DORA jest niedostępna')
  })

  it('bez napisów ukrywa tekst odpowiedzi, źródła zostają', () => {
    render(
      <ConversationPanel
        captions={false}
        turns={[
          {
            question: 'Gdzie jest Docker?',
            answer: 'W projekcie sklep.',
            sources: [{ project: 'sklep', file: 'docker-compose.yml' }],
          },
        ]}
      />,
    )
    expect(screen.queryByText('W projekcie sklep.')).toBeNull()
    expect(screen.getByRole('list', { name: 'Źródła' })).toBeInTheDocument()
  })

  it('pokazuje historię pytań, odpowiedź i źródła', () => {
    render(
      <ConversationPanel
        turns={[
          { question: 'Co to DORA?', answer: 'Asystent.', sources: [] },
          {
            question: 'Gdzie jest Docker?',
            answer: 'W projekcie sklep.',
            sources: [{ project: 'sklep', file: 'docker-compose.yml' }],
          },
        ]}
      />,
    )
    expect(screen.getByText('Co to DORA?')).toBeInTheDocument()
    expect(screen.getByText('Gdzie jest Docker?')).toBeInTheDocument()
    expect(screen.getByText('W projekcie sklep.')).toBeInTheDocument()
    const sources = screen.getByRole('list', { name: 'Źródła' })
    expect(sources).toHaveTextContent('sklep')
    expect(sources).toHaveTextContent('docker-compose.yml')
  })
})

describe('SuggestionChips', () => {
  it('kliknięcie podpowiedzi przekazuje pytanie', () => {
    const onPick = vi.fn()
    render(<SuggestionChips suggestions={['A?', 'B?']} onPick={onPick} />)
    fireEvent.click(screen.getByRole('button', { name: 'B?' }))
    expect(onPick).toHaveBeenCalledWith('B?')
  })
})

describe('InputBar', () => {
  it('Enter wysyła przycięty tekst i czyści pole, pusty tekst pomija', () => {
    const onSubmit = vi.fn()
    render(
      <InputBar micActive level={0} onMic={() => {}} onSubmit={onSubmit} />,
    )
    const field = screen.getByRole('textbox', { name: 'Pytanie' })

    fireEvent.change(field, { target: { value: '   ' } })
    fireEvent.submit(field)
    expect(onSubmit).not.toHaveBeenCalled()

    fireEvent.change(field, { target: { value: '  Co to DORA? ' } })
    fireEvent.submit(field)
    expect(onSubmit).toHaveBeenCalledWith('Co to DORA?')
    expect(field).toHaveValue('')
    expect(screen.getByRole('button', { name: 'Mikrofon' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  })
})

describe('AvatarStage', () => {
  it('pokazuje pozę i otwarcie ust z propsów (usta przycięte do 0–1)', () => {
    const { container, rerender } = render(
      <AvatarStage pose="idle" mouth={0} />,
    )
    const robot = container.querySelector('.robot')!
    expect(robot).toHaveAttribute('data-pose', 'idle')
    rerender(<AvatarStage pose="speaking" mouth={1.4} />)
    expect(robot).toHaveAttribute('data-pose', 'speaking')
    expect(robot).toHaveStyle({ '--mouth': '1' })
  })
})
