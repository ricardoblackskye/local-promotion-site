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
    // Absolute page coordinates, not viewport ones: Playwright scrolls the button into view before
    // clicking, and a viewport-relative reading would report that scroll as movement (22.8px of it).
    const top = (locator: typeof badge) =>
      locator.evaluate((el) => Math.round((el.getBoundingClientRect().top + window.scrollY) * 10) / 10)

    const before = { badge: await top(badge), heading: await top(heading), arrow: await top(next) }
    await next.click()
    await page.waitForTimeout(700)
    const after = { badge: await top(badge), heading: await top(heading), arrow: await top(next) }

    expect(Math.abs(after.badge - before.badge)).toBeLessThanOrEqual(1)
    expect(Math.abs(after.heading - before.heading)).toBeLessThanOrEqual(1)
    expect(Math.abs(after.arrow - before.arrow)).toBeLessThanOrEqual(1)
  })
})
