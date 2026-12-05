import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useInView } from 'react-intersection-observer'
import React from 'react'

vi.mock('framer-motion')
vi.mock('react-intersection-observer')
vi.mock('@/lib/wixClient', () => ({
  wixClient: {
    items: { query: vi.fn() },
  },
}))

import { wixClient } from '@/lib/wixClient'
import AIFocus from '@/components/sections/AIFocus'

/**
 * #49: the section reads the AI Focus collection now, so it needs a QueryClient — and with the client
 * returning nothing, these assertions describe the FALLBACK the section shows when the CMS is empty or
 * unreachable. The collection-driven behaviour lives in `AIFocus-carousel-49.test.tsx`.
 */
function wrapper({ children }: { children: React.ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return React.createElement(QueryClientProvider, { client }, children)
}

vi.mocked(wixClient.items.query).mockReturnValue({
  limit: vi.fn().mockReturnThis(),
  find: vi.fn().mockResolvedValue({ items: [] }),
} as unknown as ReturnType<typeof wixClient.items.query>)

describe('AIFocus', () => {
  it('renders the section heading', () => {
    render(<AIFocus />, { wrapper })
    expect(screen.getByRole('heading', { level: 2 })).toBeInTheDocument()
  })

  it('renders all AI capability chips', () => {
    render(<AIFocus />, { wrapper })
    expect(screen.getByText('GenAI Strategy')).toBeInTheDocument()
    expect(screen.getByText('LLM Implementation')).toBeInTheDocument()
    expect(screen.getByText('AI Ethics & Governance')).toBeInTheDocument()
  })

  it('renders the NeuralCanvas', () => {
    render(<AIFocus />, { wrapper })
    expect(document.querySelector('canvas')).toBeInTheDocument()
  })

  it('renders the quote', () => {
    render(<AIFocus />, { wrapper })
    expect(
      screen.getByText(/every organisation will be transformed by ai/i),
    ).toBeInTheDocument()
  })

  it('renders correctly when inView is false (covers animate falsy branch)', () => {
    vi.mocked(useInView).mockReturnValueOnce({ ref: vi.fn(), inView: false, entry: undefined } as unknown as ReturnType<typeof useInView>)
    render(<AIFocus />, { wrapper })
    // Component should still render without errors
    expect(screen.getByRole('heading', { level: 2 })).toBeInTheDocument()
  })
})
