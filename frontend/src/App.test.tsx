import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import App from './App.tsx'

it('składa ekran główny z przykładowymi danymi', () => {
  render(<App />)
  expect(screen.getByRole('status')).toHaveTextContent('Mówię…')
  expect(
    screen.getByRole('region', { name: 'Awatar DORY' }),
  ).toBeInTheDocument()
  expect(screen.getByText('kino-rezerwacje')).toBeInTheDocument()
  expect(screen.getAllByRole('button', { name: /\?$|Pythonie/ })).toHaveLength(
    3,
  )
  expect(screen.getByRole('textbox', { name: 'Pytanie' })).toBeInTheDocument()
})
