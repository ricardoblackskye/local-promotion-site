/**
 * #49 — the AI Focus section reads the collection, and the collection is a carousel.
 *
 * These run through the REAL hook against a mocked Wix client, so the wire format is exercised too:
 * the Tags field's key is `arraystring`, `details` is a Ricos document, and `image` arrives as a
 * `wix:image://` reference.
 *
 * Two of these are controls, not decorations:
 *  - the panel must show the record's IMAGE when it has one and the NeuralCanvas when it does not — a
 *    panel that always draws the canvas would pass a naive "renders a canvas" test while ignoring the
 *    image field entirely;
 *  - the arrows must be ABSENT when the collection holds a single entry. A carousel that offers to
 *    "swap" between one record is a dead control (the #44 rule).
 *
 * No fixture here repeats the static copy verbatim, so every assertion below proves the content came
 * from the collection rather than from the fallback.
 */
import type { Mock } from 'vitest'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { configure, fireEvent, render, screen, within } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

// The query resolves through several layers, and under coverage instrumentation that can exceed the
// 1s default; the assertions below wait on data, not on a fixed delay.
configure({ asyncUtilTimeout: 5000 })

vi.mock('framer-motion')
vi.mock('react-intersection-observer')
vi.mock('@/lib/wixClient', () => ({
  wixClient: {
    items: {
      query: vi.fn(),
    },
  },
}))

vi.mock('@wix/sdk/media', () => ({
  getScaledToFillImageUrl: vi.fn(
    (...args: unknown[]) => `https://static.wixstatic.com/media/${String(args[0])}`,
  ),
}))

import { wixClient } from '@/lib/wixClient'
import AIFocus from '@/components/sections/AIFocus'
import { AI_CAPABILITIES } from '@/lib/constants'

const mockedQuery = vi.mocked(wixClient.items.query) as unknown as Mock

function respondWith(items: unknown[]) {
  mockedQuery.mockReturnValue({
    limit: vi.fn().mockReturnThis(),
    find: vi.fn().mockResolvedValue({ items }),
  } as unknown as ReturnType<typeof mockedQuery>)
}

function renderSection() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <AIFocus />
    </QueryClientProvider>,
  )
}

/**
 * The section renders its fallback entry while the query is in flight, so an assertion that merely
 * waits for "a heading" passes against the static copy. Every collection-driven test therefore waits
 * for a string that can ONLY have come from the collection.
 */
function waitForEntry(title: RegExp) {
  return screen.findByRole('heading', { level: 2, name: title })
}

function ricos(...paragraphs: string[]) {
  return {
    nodes: paragraphs.map((text, i) => ({
      id: `p${i}`,
      type: 'PARAGRAPH',
      nodes: [{ id: `t${i}`, type: 'TEXT', textData: { text } }],
    })),
  }
}

/** Deliberately NOT the static copy — each string here can only come from the collection. */
const firstEntry = {
  _id: 'af1',
  title: 'AI is a strategy, not a tool.',
  subTitle: 'It is a shift in how value is created.',
  description: 'Plain text for now',
  details: ricos(
    'Most organisations treat AI as a feature to bolt on.',
    'Richard works with boards and executive teams.',
  ),
  quote: '“Every organisation will be transformed by AI.”',
  quoteBy: '— Richard Lloyd CMgr MCMI',
  arraystring: ['Gen AI Strategy', 'AI Governance'],
  image: 'wix:image://v1/77cdd2_abc~mv2.jpg/AIFocus.jpg#originWidth=1600&originHeight=900',
  imageAltText: 'A glowing neural network diagram',
}

const secondEntry = {
  _id: 'af2',
  title: 'A second focus entry.',
  subTitle: 'The rest of the collection.',
  quote: '“A second quote from the collection.”',
  quoteBy: '— Someone Else',
  description: 'Second description',
  details: ricos('Second details paragraph one.', 'Second details paragraph two.'),
  arraystring: ['SkyeForge'],
  image: 'https://static.wixstatic.com/media/second.png',
  imageAltText: 'A second image',
}

beforeEach(() => {
  mockedQuery.mockReset()
})

describe('the section renders collection content (#49)', () => {
  it('fills the heading, the paragraphs, the quote and the chips from the entry', async () => {
    respondWith([firstEntry])
    renderSection()

    const heading = await waitForEntry(/a strategy, not a tool/i)
    expect(heading).toHaveTextContent('AI is a strategy, not a tool.')
    expect(heading).toHaveTextContent('It is a shift in how value is created.')
    expect(screen.getByText('Plain text for now')).toBeInTheDocument()
    expect(screen.getByText(/every organisation will be transformed by ai/i)).toBeInTheDocument()
    expect(screen.getByText('— Richard Lloyd CMgr MCMI')).toBeInTheDocument()
    // The Tags field, in the same chip style the section already used. The VISIBLE list is the active
    // slide's (every entry is in the DOM, but only one is in the accessibility tree).
    const tags = within(screen.getByRole('list', { name: 'AI focus tags' }))
    expect(tags.getByText('Gen AI Strategy')).toBeInTheDocument()
    expect(tags.getByText('AI Governance')).toBeInTheDocument()
  })

  it('keeps the section id and the heading id the page and nav depend on', async () => {
    respondWith([firstEntry])
    const { container } = renderSection()

    await waitForEntry(/a strategy, not a tool/i)
    expect(container.querySelector('#ai-focus')).toBeInTheDocument()
    expect(container.querySelector('#ai-heading')).toBeInTheDocument()
  })

  it('renders the Ricos details as real paragraphs', async () => {
    respondWith([firstEntry])
    const { container } = renderSection()

    await waitForEntry(/a strategy, not a tool/i)
    const paragraphs = Array.from(container.querySelectorAll('p')).map((p) => p.textContent)
    expect(paragraphs).toContain('Most organisations treat AI as a feature to bolt on.')
    expect(paragraphs).toContain('Richard works with boards and executive teams.')
  })

  it('renders no empty paragraph when an entry has no description', async () => {
    const withoutDescription = { ...firstEntry, description: undefined }
    respondWith([withoutDescription])
    const { container } = renderSection()

    await waitForEntry(/a strategy, not a tool/i)
    const blanks = Array.from(container.querySelectorAll('p')).filter(
      (p) => (p.textContent ?? '').trim() === '',
    )
    expect(blanks).toHaveLength(0)
  })
})

describe('the right-hand panel (#49)', () => {
  it("shows the entry's image with its alt text, and no canvas", async () => {
    respondWith([firstEntry])
    renderSection()

    const img = await screen.findByRole('img', { name: 'A glowing neural network diagram' })
    // Converted at the hook boundary: a raw wix: reference in src is refused by the CSP.
    expect(img.getAttribute('src')).toMatch(/^https:\/\/static\.wixstatic\.com\/media\//)
    expect(document.querySelector('canvas')).not.toBeInTheDocument()
  })

  it('falls back to the entry title for the alt text when ImageAltText is empty', async () => {
    const noAlt = { ...firstEntry, imageAltText: undefined }
    respondWith([noAlt])
    renderSection()

    // The axe e2e requires a non-empty alt on every img[src]; it must never be empty.
    expect(await screen.findByRole('img', { name: 'AI is a strategy, not a tool.' })).toBeInTheDocument()
  })

  it('keeps the NeuralCanvas when the entry has no image', async () => {
    const noImage = { ...firstEntry, image: undefined }
    respondWith([noImage])
    const { container } = renderSection()

    await waitForEntry(/a strategy, not a tool/i)
    expect(container.querySelector('canvas')).toBeInTheDocument()
    expect(screen.queryByRole('img')).not.toBeInTheDocument()
  })
})

describe('the carousel (#49)', () => {
  it('swaps every field when Next is pressed, and returns with Previous', async () => {
    respondWith([firstEntry, secondEntry])
    renderSection()

    await waitForEntry(/a strategy, not a tool/i)
    fireEvent.click(screen.getByRole('button', { name: /next/i }))

    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('A second focus entry.')
    expect(screen.getByText(/a second quote from the collection/i)).toBeInTheDocument()
    expect(screen.getByText('SkyeForge')).toBeInTheDocument()
    // Every entry now lives in the DOM — that is what reserves the column's height — so "not shown"
    // means hidden from the accessibility tree, not absent from the DOM.
    expect(
      within(screen.getByRole('list', { name: 'AI focus tags' })).queryByText('Gen AI Strategy'),
    ).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /previous/i }))

    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('AI is a strategy, not a tool.')
    expect(screen.getByText('Gen AI Strategy')).toBeInTheDocument()
  })

  it('reports the position, and wraps at both ends', async () => {
    respondWith([firstEntry, secondEntry])
    renderSection()

    await waitForEntry(/a strategy, not a tool/i)
    expect(screen.getByText(/01\s*\/\s*02/)).toBeInTheDocument()

    // Previous from the first entry wraps to the last...
    fireEvent.click(screen.getByRole('button', { name: /previous/i }))
    expect(screen.getByText(/02\s*\/\s*02/)).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('A second focus entry.')

    // ...and Next from the last wraps back to the first.
    fireEvent.click(screen.getByRole('button', { name: /next/i }))
    expect(screen.getByText(/01\s*\/\s*02/)).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('AI is a strategy, not a tool.')
  })

  it('hides the arrows when the collection holds a single entry', async () => {
    respondWith([firstEntry])
    renderSection()

    await waitForEntry(/a strategy, not a tool/i)
    expect(screen.queryByRole('button', { name: /next/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /previous/i })).not.toBeInTheDocument()
  })

  it('shows both arrows as soon as a second entry exists', async () => {
    respondWith([firstEntry, secondEntry])
    renderSection()

    await waitForEntry(/a strategy, not a tool/i)
    expect(screen.getByRole('button', { name: /next/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /previous/i })).toBeInTheDocument()
  })
})

describe('when the collection is empty or unreachable (#49)', () => {
  it('still renders the static copy, the canvas and the capability chips — and no arrows', async () => {
    respondWith([])
    const { container } = renderSection()

    const heading = await screen.findByRole('heading', { level: 2 })
    expect(heading).toHaveTextContent('AI is not a tool.')
    expect(heading).toHaveTextContent("It's a strategy.")
    expect(screen.getByText(/most organisations treat ai as a feature/i)).toBeInTheDocument()
    expect(screen.getByText(/every organisation will be transformed by ai/i)).toBeInTheDocument()
    expect(screen.getByText(AI_CAPABILITIES[0])).toBeInTheDocument()
    expect(container.querySelector('canvas')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /next/i })).not.toBeInTheDocument()
  })
})
