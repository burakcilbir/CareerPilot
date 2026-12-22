import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, type RenderResult } from '@testing-library/react'
import type { ReactElement } from 'react'
import { vi } from 'vitest'

export function renderWithClient(ui: ReactElement): RenderResult {
  // Fresh client per test: no cache leaks between tests, no retries hiding errors.
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>)
}

export type ApiCall = { method: string; url: string; body: unknown }

/** Replace global fetch with a fake backend; returns the list of calls it received. */
export function mockApi(handler: (call: ApiCall) => { status: number; body?: unknown }): ApiCall[] {
  const calls: ApiCall[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: string, init?: RequestInit) => {
      const call = {
        method: init?.method ?? 'GET',
        url: input,
        // Uploads send FormData; keep it as-is so tests can read its fields.
        body:
          init?.body instanceof FormData
            ? init.body
            : init?.body
              ? JSON.parse(String(init.body))
              : undefined,
      }
      calls.push(call)
      const { status, body } = handler(call)
      return new Response(status === 204 ? null : JSON.stringify(body ?? null), {
        status,
        headers: { 'Content-Type': 'application/json' },
      })
    }),
  )
  return calls
}
