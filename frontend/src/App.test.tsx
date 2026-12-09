import { act, fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import App from './App.tsx'
import type { SpeechInputHandlers } from './speech/speechInput.ts'
import type { SpeechOutputHandlers } from './speech/speechOutput.ts'

// Głos DORY, który kończy mówić dopiero na żądanie testu.
function fakeOutput() {
  let current: SpeechOutputHandlers | undefined
  return {
    speak: vi.fn((_: string, h: SpeechOutputHandlers) => (current = h)),
    cancel: vi.fn(),
    finish: () => act(() => current!.onEnd()),
  }
}

it('składa ekran główny i startuje w bezczynności', () => {
  render(<App speechOutput={fakeOutput()} />)
  expect(screen.getByRole('status')).toHaveTextContent('Czekam na rozmowę')
  expect(
    screen.getByRole('region', { name: 'Awatar DORY' }),
  ).toBeInTheDocument()
  expect(screen.getByText(/Zapytaj o dowolny projekt/)).toBeInTheDocument()
  expect(screen.getAllByRole('button', { name: /\?$|Pythonie/ })).toHaveLength(
    3,
  )
  expect(screen.getByRole('textbox', { name: 'Pytanie' })).toBeInTheDocument()
})

it('przycisk rozpoczyna rozmowę, pytanie z pola trafia do automatu, Esc kończy', () => {
  render(<App speechOutput={fakeOutput()} />)
  fireEvent.click(screen.getByRole('button', { name: 'Rozpocznij rozmowę' }))
  expect(screen.getByRole('status')).toHaveTextContent('Zapraszam do rozmowy')

  const field = screen.getByRole('textbox', { name: 'Pytanie' })
  fireEvent.change(field, { target: { value: 'Co to DORA?' } })
  fireEvent.submit(field)
  expect(screen.getByRole('status')).toHaveTextContent('Szukam w projektach…')

  fireEvent.keyDown(window, { key: 'Escape' })
  expect(screen.getByRole('status')).toHaveTextContent('Do zobaczenia')
})

it('podpowiedź → odpowiedź mocka ze źródłami → historia czyszczona przy pożegnaniu', () => {
  vi.useFakeTimers()
  render(<App speechOutput={fakeOutput()} />)
  fireEvent.click(screen.getByRole('button', { name: 'Rozpocznij rozmowę' }))
  fireEvent.click(
    screen.getByRole('button', { name: 'Gdzie używałem PostgreSQL?' }),
  )
  act(() => vi.advanceTimersByTime(1_500))
  expect(screen.getByRole('status')).toHaveTextContent('Myślę…')
  act(() => vi.runOnlyPendingTimers())
  act(() => vi.advanceTimersByTime(10_000))
  expect(screen.getByRole('status')).toHaveTextContent('Mówię…')
  expect(screen.getByRole('list', { name: 'Źródła' })).toHaveTextContent(
    'kino-rezerwacje',
  )

  fireEvent.keyDown(window, { key: 'Escape' })
  expect(
    screen.queryByText('Gdzie używałem PostgreSQL?', { selector: 'p' }),
  ).toBeNull()
  vi.useRealTimers()
})

it('mowa: mikrofon tylko w czasie słuchania, wyciszony gdy DORA mówi; „koniec” kończy rozmowę', async () => {
  vi.useFakeTimers()
  localStorage.setItem('dora.browserStt', '1')
  let mic: SpeechInputHandlers | undefined
  const input = {
    start: vi.fn(async (h: SpeechInputHandlers) => void (mic = h)),
    stop: vi.fn(),
  }
  const output = fakeOutput()
  render(<App speechInput={input} speechOutput={output} />)
  const status = screen.getByRole('status')

  fireEvent.click(screen.getByRole('button', { name: 'Rozpocznij rozmowę' }))
  expect(output.speak).toHaveBeenLastCalledWith(
    expect.stringContaining('jestem DORA'),
    expect.anything(),
  )
  expect(input.start).not.toHaveBeenCalled() // DORA wita – mikrofon wyciszony
  output.finish()
  expect(status).toHaveTextContent('Słucham…')
  expect(input.start).toHaveBeenCalledTimes(1)

  act(() => {
    mic!.onSpeechStart()
    mic!.onSpeechEnd()
  })
  expect(input.stop).toHaveBeenCalledTimes(1) // po wypowiedzi mikrofon wyciszony
  act(() => mic!.onTranscript('Gdzie używałem PostgreSQL?', 0.9))
  await act(() => vi.advanceTimersByTimeAsync(15_000))
  expect(status).toHaveTextContent('Mówię…')
  expect(output.speak).toHaveBeenLastCalledWith(
    expect.stringContaining('PostgreSQL'),
    expect.anything(),
  )
  expect(input.start).toHaveBeenCalledTimes(1) // nadal wyciszony, gdy DORA mówi

  output.finish()
  expect(input.start).toHaveBeenCalledTimes(2)
  act(() => {
    mic!.onSpeechStart()
    mic!.onSpeechEnd()
    mic!.onTranscript('Koniec.', 0.9)
  })
  expect(status).toHaveTextContent('Do zobaczenia')
  expect(output.speak).toHaveBeenLastCalledWith(
    'Dzięki, do zobaczenia!',
    expect.anything(),
  )

  localStorage.clear()
  vi.useRealTimers()
})
