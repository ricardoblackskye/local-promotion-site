/**
 * #49 task 1 — the AI Focus collection must survive the mapping.
 *
 * The section renders `title`, `subTitle`, `description`, `details`, `quote`, `quoteBy`, the tags and an
 * image. Each of those is a field on the Wix record, and the hook is the boundary where a record becomes
 * something the section can render — so if the mapping drops one, the failure appears far from its cause.
 *
 * Two things here are not guesswork but read off the live collection:
 *  - the Tags field's KEY is `arraystring` (display name "Tags"); anything reading `.tags` gets undefined;
 *  - `details` is a RICH_CONTENT document and must pass through unchanged (the section renders it through
 *    the existing `renderRichContent`), while `image` is a `wix:image://` reference the CSP refuses and
 *    must be converted.
 *
 * The controls: an entry with none of the optional fields must still be a usable item, and an entry whose
 * `_publishStatus` field is simply absent must NOT be hidden — only a record that says it is something
 * other than published is excluded.
 *
 * The mock shape is copied from `useWixServices-fields-41.test.ts`.
 */
import type { Mock } from 'vitest'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'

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
import { useWixAIFocus } from '@/hooks/useWixAIFocus'
import { queryWrapper as wrapper } from './test-utils'

const mockedQuery = vi.mocked(wixClient.items.query) as unknown as Mock

function respondWith(items: unknown[]) {
  mockedQuery.mockReturnValue({
    limit: vi.fn().mockReturnThis(),
    find: vi.fn().mockResolvedValue({ items }),
  } as unknown as ReturnType<typeof mockedQuery>)
}

beforeEach(() => {
  mockedQuery.mockReset()
})

const RICOS_DETAILS = {
  nodes: [
    {
      id: 'p1',
      type: 'PARAGRAPH',
      nodes: [{ id: 't1', type: 'TEXT', textData: { text: 'Most organisations treat AI as a feature to bolt on.' } }],
    },
    {
      id: 'p2',
      type: 'PARAGRAPH',
      nodes: [{ id: 't2', type: 'TEXT', textData: { text: 'Richard works with boards and executive teams.' } }],
    },
  ],
}

describe('the AI Focus collection mapping (#49)', () => {
  it('queries the AIFocus collection', async () => {
    respondWith([])

    renderHook(() => useWixAIFocus(), { wrapper })
    await waitFor(() => expect(mockedQuery).toHaveBeenCalled())

    expect(mockedQuery).toHaveBeenCalledWith('AIFocus')
  })

  it('maps every field the section renders, reading Tags from its real key `arraystring`', async () => {
    respondWith([
      {
        _id: 'af1',
        title: 'AI is not a tool.',
        subTitle: "It's a strategy.",
        description: 'Plain text for now',
        details: RICOS_DETAILS,
        quote: '“Every organisation will be transformed by AI.”',
        quoteBy: '— Richard Lloyd CMgr MCMI',
        arraystring: ['AI', 'Strategy'],
        image: 'wix:image://v1/77cdd2_abc~mv2.jpg/AIFocus.jpg#originWidth=1600&originHeight=900',
        imageAltText: 'A glowing neural network diagram',
      },
    ])

    const { result } = renderHook(() => useWixAIFocus(), { wrapper })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))

    const [item] = result.current.data!
    expect(item._id).toBe('af1')
    expect(item.title).toBe('AI is not a tool.')
    expect(item.subTitle).toBe("It's a strategy.")
    expect(item.description).toBe('Plain text for now')
    // The Ricos document is passed through whole - the section renders it, it is not flattened here.
    expect(item.details).toEqual(RICOS_DETAILS)
    expect(item.quote).toBe('“Every organisation will be transformed by AI.”')
    expect(item.quoteBy).toBe('— Richard Lloyd CMgr MCMI')
    expect(item.tags).toEqual(['AI', 'Strategy'])
    expect(item.imageAlt).toBe('A glowing neural network diagram')
  })

  it('turns a Wix image reference into a URL the page can actually load', async () => {
    respondWith([
      {
        _id: 'af2',
        title: 'With image',
        image: 'wix:image://v1/77cdd2_abc~mv2.jpg/AIFocus.jpg#originWidth=1600&originHeight=900',
      },
    ])

    const { result } = renderHook(() => useWixAIFocus(), { wrapper })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))

    const [item] = result.current.data!
    // A raw `wix:image://` in an <img src> is refused by the CSP ("img-src 'self' data: https:").
    expect(item.image).not.toMatch(/^wix:image:/)
    expect(item.image).toMatch(/^https:\/\/static\.wixstatic\.com\/media\//)
  })

  it('leaves a value that is already a URL untouched, and keeps an absent image absent', async () => {
    respondWith([
      { _id: 'af3', title: 'Already a URL', image: 'https://static.wixstatic.com/media/example.png' },
      { _id: 'af4', title: 'No image at all' },
    ])

    const { result } = renderHook(() => useWixAIFocus(), { wrapper })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))

    expect(result.current.data![0].image).toBe('https://static.wixstatic.com/media/example.png')
    // Absent must not become a broken source - the panel keeps its canvas instead.
    expect(result.current.data![1].image).toBeUndefined()
  })

  it('an entry with no optional fields is still a usable item', async () => {
    respondWith([{ _id: 'af5' }])

    const { result } = renderHook(() => useWixAIFocus(), { wrapper })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))

    const [item] = result.current.data!
    expect(item._id).toBe('af5')
    expect(item.tags).toEqual([])
    expect(item.description).toBeUndefined()
    expect(item.details).toBeUndefined()
    expect(item.quote).toBeUndefined()
    expect(item.image).toBeUndefined()
  })

  it('hides an entry that says it is not published', async () => {
    respondWith([
      { _id: 'draft', title: 'Still a draft', _publishStatus: 'DRAFT' },
      { _id: 'live', title: 'Published', _publishStatus: 'PUBLISHED' },
    ])

    const { result } = renderHook(() => useWixAIFocus(), { wrapper })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))

    expect(result.current.data!.map((i) => i._id)).toEqual(['live'])
  })

  it('keeps an entry whose status field is missing - an absent field must not hide content', async () => {
    respondWith([{ _id: 'unlabelled', title: 'No status field' }])

    const { result } = renderHook(() => useWixAIFocus(), { wrapper })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))

    expect(result.current.data!.map((i) => i._id)).toEqual(['unlabelled'])
  })

  it('returns an empty array when the collection cannot be read', async () => {
    mockedQuery.mockReturnValue({
      limit: vi.fn().mockReturnThis(),
      find: vi.fn().mockRejectedValue(new Error('wix down')),
    } as unknown as ReturnType<typeof mockedQuery>)

    const { result } = renderHook(() => useWixAIFocus(), { wrapper })
    await waitFor(() => expect(result.current.isSuccess).toBe(true))

    expect(result.current.data).toEqual([])
  })
})
