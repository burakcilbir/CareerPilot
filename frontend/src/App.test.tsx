import { screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import App from './App'
import { renderWithClient } from './test/utils'

test('shows the app title', () => {
  renderWithClient(<App />)
  expect(screen.getByRole('heading', { name: 'CareerPilot AI' })).toBeInTheDocument()
})
