import { test, expect } from '@playwright/test'

/**
 * #49 — the AI Focus section reads the Wix `AIFocus` collection, and the collection is a carousel.
 *
 * This spec exists because the UNIT suite cannot see the bug it guards against: `AIFocus.test.tsx`
 * mocks framer-motion, so animation state is invisible to jsdom. The chips in this section are motion
 * elements with a `hidden` variant that animates them from `opacity: 0`; when the keyed carousel
 * wrapper (which animates with explicit objects, stopping variant propagation) was added, the chips
 * stayed at opacity 0 in a real browser while every unit test passed. Asserting VISIBILITY here is the
 * only thing that catches it.
 *
 * The Wix data endpoint is mocked, so the spec drives a known two-entry collection rather than
 * whatever the live CMS holds today.
 */
const entries = [
  {
    _id: 'e2e-af-1',
    title: 'AI is a strategy, not a tool.',
    subTitle: 'It is a shift in how value is created.',
    description: 'Plain text for now',
    details: {
      nodes: [
        {
          id: 'p1',
          type: 'PARAGRAPH',
          nodes: [
            { id: 't1', type: 'TEXT', textData: { text: 'Most organisations treat AI as a feature to bolt on.' } },
          ],
        },
      ],
    },
    quote: '“Every organisation will be transformed by AI.”',
    quoteBy: '— Richard Lloyd CMgr MCMI',
    arraystring: ['Gen AI Strategy', 'AI Governance'],
    image: 'wix:image://v1/77cdd2_1a2c814028a64053b4f1d14d538e75d6~mv2.png/x.png#originWidth=1600&originHeight=900',
    imageAltText: 'A glowing neural network diagram',
    _publishStatus: 'PUBLISHED',
  },
  {
    _id: 'e2e-af-2',
    title: 'A second focus entry.',
    subTitle: 'The rest of the collection.',
    description: 'Second description',
    quote: '“A second quote from the collection.”',
    quoteBy: '— Someone Else',
    arraystring: ['SkyeForge'],
    _publishStatus: 'PUBLISHED',
  },
]

test.describe('AI Focus reads the collection (#49)', () => {
  test.beforeEach(async ({ page }) => {
    // The app mints Wix visitor tokens on module load (`src/lib/wixClient.ts`). Without them the SDK
    // never issues the query at all, so the mocked collection below would never be read and the section
    // would silently render its static copy. CI runs with no `.env.local`, and the real OAuth call cannot
    // succeed there (the app id is absent), so the token endpoint is mocked too and this spec stays
    // self-contained instead of depending on local credentials.
    await page.route('**/oauth2/token*', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          access_token: 'e2e-visitor-token',
          refresh_token: 'e2e-refresh-token',
          expires_in: 3600,
          token_type: 'Bearer',
        }),
      }),
    )

    // The Wix data endpoint serves every collection, and a broader mock starves the other sections of
    // their own fields (About reads `date` off SpeakingEvents and throws). So only the AIFocus query is
    // answered here; everything else goes to the real backend.
    await page.route('**/wix-data/v2/items/query*', (route) => {
      const encoded = new URL(route.request().url()).searchParams.get('.r')
      let collection = ''
      if (encoded) {
        try {
          collection = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')).dataCollectionId ?? ''
        } catch {
          collection = ''
        }
      }
      if (collection !== 'AIFocus') return route.continue()
      // The REST v2 shape WRAPS each record: the fields live under `data`, with the record id beside
      // them. Handing over bare field objects makes the SDK yield nothing and the section silently
      // falls back to its static copy - which is what the first version of this fixture did.
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          dataItems: entries.map((record) => ({
            id: record._id,
            dataCollectionId: 'AIFocus',
            data: record,
          })),
          pagingMetadata: { count: entries.length, total: entries.length },
        }),
      })
    })
    await page.goto('/')
    await page.waitForLoadState('domcontentloaded')
    await page.locator('#ai-focus').scrollIntoViewIfNeeded()
  })

  test('renders the first entry, with its tags visible and its image in the panel', async ({ page }) => {
    const section = page.locator('#ai-focus')

    await expect(section.locator('h2:visible')).toContainText('AI is a strategy, not a tool.')
    await expect(section.locator('h2:visible')).toContainText('It is a shift in how value is created.')
    await expect(section.getByText('Plain text for now')).toBeVisible()
    await expect(section.getByText('— Richard Lloyd CMgr MCMI')).toBeVisible()

    // The regression guard: the chips must be VISIBLE, not merely present in the DOM at opacity 0.
    await expect(section.getByText('Gen AI Strategy')).toBeVisible()
    await expect(section.getByText('AI Governance')).toBeVisible()

    // The entry has an image, so it takes the panel and the canvas stands down.
    await expect(section.getByRole('img', { name: 'A glowing neural network diagram' })).toBeVisible()
    await expect(section.locator('canvas')).toHaveCount(0)
  })

  test('swaps entries with the arrows, keeps the canvas for an entry without an image, and wraps', async ({ page }) => {
    const section = page.locator('#ai-focus')
    await expect(section.getByText(/01\s*\/\s*02/)).toBeVisible()

    await section.getByRole('button', { name: /next/i }).click()

    await expect(section.locator('h2:visible')).toContainText('A second focus entry.')
    await expect(section.getByText('SkyeForge')).toBeVisible()
    await expect(section.getByText(/02\s*\/\s*02/)).toBeVisible()
    // No image on this entry, so the NeuralCanvas comes back.
    await expect(section.locator('canvas')).toHaveCount(1)

    // Next from the last entry wraps to the first.
    await section.getByRole('button', { name: /next/i }).click()
    await expect(section.locator('h2:visible')).toContainText('AI is a strategy, not a tool.')
    await expect(section.getByText(/01\s*\/\s*02/)).toBeVisible()
  })

  /**
   * Reported from the live page: "when I click the arrows to a new block of content with an image the
   * content on the left moves down slightly".
   *
   * Measured before this was fixed: entry 1's left column is 433px and entry 2's is 559px, and the
   * two-column grid centres both columns (`items-center`), so the row grew from 480px to 559px and
   * re-centred the shorter column by (559-480)/2 = 39.5px - the badge moved 23.5px and the panel 40px.
   * The IMAGE was never the cause: it sits inside the same fixed-height panel as the canvas at
   * `absolute inset-0`, and that panel keeps its size throughout.
   *
   * So the assertion is not "the image fills the panel" (it always did) but "nothing moves" - which is
   * what a reader perceives, and what a jsdom test can never measure because it has no layout engine.
   */
  test('does not move the copy or the arrows when the entry changes', async ({ page }) => {
    const section = page.locator('#ai-focus')
    const badge = section.getByText('AI Focus', { exact: true })
    const next = section.getByRole('button', { name: /next/i })
    const heading = section.locator('h2:visible')

    // Wait for the mocked entry to render, so both readings describe the collection content rather than
    // the static fallback the section shows while the query is still in flight.
    await expect(heading).toContainText('AI is a strategy, not a tool.')

    // Measured RELATIVE to the section, not in absolute page coordinates. This spec answers only the
    // AIFocus query, so every other section still fetches its own collection from the live CMS; as that
    // content arrives the page reflows and everything below it - this section included - is pushed down
    // (measured: #about grew 2013px mid-test, shifting #ai-focus 2200px). An absolute reading counted that
    // unrelated reflow as the carousel moving. Relative to its own section the copy stays put, which is
    // the property a reader perceives; the section's own height is asserted separately so a carousel that
    // RESIZED would still fail, since that is what shoves the rest of the page around.
    const offset = (locator: typeof badge) =>
      locator.first().evaluate((el) => {
        const own = el.closest('#ai-focus')
        if (!own) throw new Error('expected the element to sit inside #ai-focus')
        return Math.round((el.getBoundingClientRect().top - own.getBoundingClientRect().top) * 10) / 10
      })
    const height = () => section.evaluate((el) => Math.round(el.getBoundingClientRect().height))

    // Settle the badge's entrance before the first reading. Waiting for the position to "stop changing" is
    // NOT enough, and CI's WebKit proved it: the `fadeUp` entrance (y: 24 -> 0, 0.6s) had not STARTED when
    // the first two samples were taken, so that poll returned while the badge still sat at its initial 24px
    // offset - and the entrance was then measured as movement, a deterministic 24px (exactly the travel) on
    // every retry. The wrapper's own transform is the signal that cannot pass early: while the entrance is
    // pending it reads `matrix(1, 0, 0, 1, 0, 24)` and it is only dropped once the animation is done.
    const wrapperTranslateY = () =>
      badge.first().evaluate((el) => {
        let node: Element | null = el
        while (node && node.id !== 'ai-focus') {
          const transform = getComputedStyle(node).transform
          if (transform && transform !== 'none') {
            const matrix = /matrix\(([^)]+)\)/.exec(transform)
            const parts = matrix ? matrix[1].split(',').map(Number) : []
            return parts.length >= 6 ? Math.round(parts[5] * 10) / 10 : 0
          }
          node = node.parentElement
        }
        return 0
      })
    await expect.poll(wrapperTranslateY, { timeout: 10_000, intervals: [100] }).toBeLessThanOrEqual(0.5)

    const before = {
      badge: await offset(badge),
      heading: await offset(heading),
      arrow: await offset(next),
      height: await height(),
    }
    await next.click()
    await page.waitForTimeout(700)
    const after = {
      badge: await offset(badge),
      heading: await offset(heading),
      arrow: await offset(next),
      height: await height(),
    }

    expect(Math.abs(after.badge - before.badge)).toBeLessThanOrEqual(1)
    expect(Math.abs(after.heading - before.heading)).toBeLessThanOrEqual(1)
    expect(Math.abs(after.arrow - before.arrow)).toBeLessThanOrEqual(1)
    expect(Math.abs(after.height - before.height)).toBeLessThanOrEqual(1)
  })
})
