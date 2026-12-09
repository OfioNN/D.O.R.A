import { act, fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import App from './App.tsx'

it('składa ekran główny i startuje w bezczynności', () => {
  render(<App />)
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
  render(<App />)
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
  render(<App />)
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
