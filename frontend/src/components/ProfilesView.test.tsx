import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test } from 'vitest'
import { makeProfile } from '../test/fixtures'
import { mockApi, renderWithClient } from '../test/utils'
import { ProfilesView } from './ProfilesView'

const PROFILES = [
  makeProfile({ id: 1, name: 'Software' }),
  makeProfile({ id: 2, name: 'AI/Data' }),
  makeProfile({ id: 3, name: 'QA' }),
  makeProfile({ id: 4, name: 'E-commerce' }),
]

test('shows one section per profile', async () => {
  mockApi(() => ({ status: 200, body: PROFILES }))
  renderWithClient(<ProfilesView />)
  for (const name of ['Software', 'AI/Data', 'QA', 'E-commerce']) {
    expect(await screen.findByRole('heading', { name })).toBeInTheDocument()
  }
})

test('saving sends comma-separated lists as arrays', async () => {
  const calls = mockApi((call) =>
    call.method === 'PATCH'
      ? { status: 200, body: { ...PROFILES[0], target_titles: ['Junior Backend', 'Python Developer'] } }
      : { status: 200, body: PROFILES },
  )
  renderWithClient(<ProfilesView />)
  const software = await screen.findByRole('region', { name: 'Software' })
  const titles = within(software).getByLabelText('Target titles')
  await userEvent.type(titles, 'Junior Backend, Python Developer')
  await userEvent.click(within(software).getByRole('button', { name: 'Save' }))

  await screen.findByText('Saved')
  const patch = calls.find((c) => c.method === 'PATCH')
  expect(patch?.url).toBe('/api/profiles/1')
  expect(patch?.body).toMatchObject({ target_titles: ['Junior Backend', 'Python Developer'] })
})

test('shows the server error when saving fails', async () => {
  mockApi((call) =>
    call.method === 'PATCH'
      ? { status: 422, body: { detail: [{ loc: ['body', 'seniority'], msg: 'too long' }] } }
      : { status: 200, body: PROFILES },
  )
  renderWithClient(<ProfilesView />)
  const qa = await screen.findByRole('region', { name: 'QA' })
  await userEvent.click(within(qa).getByRole('button', { name: 'Save' }))
  expect(await within(qa).findByRole('alert')).toHaveTextContent('seniority: too long')
})
