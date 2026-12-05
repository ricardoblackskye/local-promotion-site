# #49 — AI Focus becomes CMS-driven, with a futuristic carousel

Plan for `ricardoblackskye/local-promotion-site#49`. **Approved by the owner and implemented** on
`feat/ai-focus-cms-carousel-49` — the sections after *Amendments* at the end record what the build and the
browser actually showed. PR creation remains its own gate.

Branch: `feat/ai-focus-cms-carousel-49`, created off `origin/main` at `396951e` (the merge of #48).

## Goal

Replace the hard-coded manifesto under the **AI Focus** badge with content from the new Wix collection
`AI Focus`, and turn the section into a carousel that can swap between records — nav arrows at the bottom,
futuristic styling — with every field the collection carries mapped onto the element that already looks
like it:

| Collection field                      | Element it fills (the static copy it replaces)                                                    |
|---------------------------------------|---------------------------------------------------------------------------------------------------|
| `title`                               | the first line of the `<h2>` — *AI is not a tool.*                                                |
| `subTitle`                            | the accent second line — *It's a strategy.*                                                       |
| `description`                         | plain-text paragraph (new — the record's short intro)                                             |
| `details` (**RICH_CONTENT**)          | the two paragraphs — *Most organisations treat AI as a feature…* and *Richard works with boards…* |
| `quote`                               | the pull-quote — *"Every organisation will be transformed by AI…"*                                |
| `quoteBy`                             | the attribution — *— Richard Lloyd CMgr MCMI*                                                     |
| `arraystring` (display name **Tags**) | the chips, same style as *Gen AI Strategy*                                                        |
| `image` + `imageAltText`              | the right-hand panel (today the animated NeuralCanvas)                                            |

## Recon — verified in the live backend, not assumed

The collection schema and its contents were read from Wix itself (an anonymous visitor token generated
with the site's own `VITE_WIX_CLIENT_ID`; no credential is recorded here), so the field names below are
the API's, not the dashboard labels.

| Fact                                                                                                                                                                                                                                                                                                         | Evidence                                           |
|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------|
| The section is `src/components/sections/AIFocus.tsx`; the copy to replace sits at lines 46–86                                                                                                                                                                                                                | read                                               |
| The chips already come from `AI_CAPABILITIES` (`src/lib/constants.ts:32`) and their classes are `px-3 py-1.5 text-xs … border-accent/20 text-accent/80 bg-accent/[0.05] rounded-sm` (`AIFocus.tsx:81`)                                                                                                       | read                                               |
| Collection id is **`AIFocus`**, display name *AI Focus*, display field `title`                                                                                                                                                                                                                               | `GET /wix-data/v2/collections/AIFocus`             |
| Fields: `title` TEXT · `description` TEXT · `image` **IMAGE** · `imageAltText` TEXT · `details` **RICH_CONTENT** · `subTitle` TEXT · `quote` TEXT · `quoteBy` TEXT · `arraystring` **ARRAY_STRING** (display name *Tags*) · `_id` · `_publishStatus` (display name *Status*) · `_publishDate` · `_draftDate` | same                                               |
| **The issue's "Tags" field key is `arraystring`** — not `tags`. Anything reading `.tags` gets `undefined`                                                                                                                                                                                                    | same                                               |
| `Details` is **Ricos rich content**, not text: the record's `details` is a `{ nodes: [PARAGRAPH, PARAGRAPH] }` document                                                                                                                                                                                      | live item read                                     |
| The collection holds **exactly one** record right now: `title` "AI is a tool", `subTitle` "It's a strategy", `quoteBy` "- Richard Lloyd CMgr FCMI", `arraystring` `["AI"]`, and **no `description` and no `image`**                                                                                          | live item read                                     |
| A renderer for that content shape already exists: `renderRichContent` (`src/lib/ricosRenderer.tsx:216`), used by `FeatureDetailPage`                                                                                                                                                                         | read                                               |
| A Wix `image` value is an **internal reference** (`wix:image://…`); the CSP is `img-src 'self' data: https:` (`vercel.json:16`), so rendering it raw is blocked and the image silently never loads                                                                                                           | read + recorded in #41                             |
| The house conversion already exists: `toLoadableImage` → `getScaledToFillImageUrl` (`src/hooks/useWixServices.ts:25-37`)                                                                                                                                                                                     | read                                               |
| The generic hook `useWixData<T>(collectionId, limit)` exists and is used by `About`/`CaseStudies` (`useWixData.ts:9`)                                                                                                                                                                                        | read                                               |
| The **axe** e2e (`tests/e2e/accessibility.spec.ts`) asserts *every* `img[src]` has a non-empty `alt`                                                                                                                                                                                                         | read                                               |
| `tests/e2e/wix-content.spec.ts` makes **no** assertions about AI Focus, so the section is currently uncovered e2e                                                                                                                                                                                            | read                                               |
| `src/test/components/sections/AIFocus.test.tsx` renders `<AIFocus />` with **no** QueryClient, asserting the static strings, the canvas and the chips                                                                                                                                                        | read                                               |
| Coverage thresholds of 86% are enforced, and CI runs `vitest run --coverage` on pull requests                                                                                                                                                                                                                | `vite.config.ts:49`, `.github/workflows/ci.yml:36` |
| cspell (`en,en-GB`, `.cspell.json`) already carries `CMgr`, `MCMI`, `FCMI`, `Ricos`, `wixstatic` — but **not `arraystring`**, which the mapper will have to name                                                                                                                                             | read                                               |

### The collection holds one record with content that contradicts the issue

This is data, not code, so the plan cannot fix it — but it must be on the record before coding, because
after this change the live page renders *what is in Wix*:

| Field                  | Live value                  | Issue says                                                                  |
|------------------------|-----------------------------|-----------------------------------------------------------------------------|
| `title`                | **AI is a tool**            | *AI is **not** a tool.* — the live record says the opposite of the intent   |
| `subTitle`             | It's a strategy             | It's a strategy**.** (no full stop in the record)                           |
| `quoteBy`              | `- Richard Lloyd CMgr FCMI` | `— Richard Lloyd CMgr MCMI` (hyphen-minus vs em dash; **FCMI** vs **MCMI**) |
| `description`, `image` | empty                       | present                                                                     |

The code will render these verbatim (a CMS that is silently overridden is worse than one that is wrong);
so the headline must be corrected in Wix before this ships, or the page will headline "AI is a tool".
**Owner action, out of code scope.** Until an `image` exists the panel keeps the NeuralCanvas, which is
the agreed fallback — so an empty `image` today is not a blocker.

## Decisions

Decisions 1–3 are the owner's answers to the questions raised before this plan; 4–9 are mine, taken
because the alternative would contradict something the repo already does.

| # | Decision                                                                                                                                       | Why                                                                                                                                                                                                         |
|---|------------------------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| 1 | **Where a record has an image it replaces the canvas; where it does not, the NeuralCanvas stays**                                              | owner's answer; also means the panel is never an empty box                                                                                                                                                  |
| 2 | **Arrows live under the whole section (below the chips); manual only, no autoplay**                                                            | owner's answer — and no autoplay keeps it accessible                                                                                                                                                        |
| 3 | **With one record: render it, hide the arrows; they appear once a second record exists**                                                       | owner's answer; the same "a control that controls nothing is a dead control" rule as #44                                                                                                                    |
| 4 | A **dedicated hook `useWixAIFocus`** maps the collection, rather than `useWixData<AIFocusItem>` in the component                               | matches the `useWixServices` precedent: the field-key mapping, the Ricos pass-through and the image conversion are boundary work, and putting them in the component spreads Wix's wire format into the view |
| 5 | `description` renders as **plain text**; `details` renders through `renderRichContent`                                                         | the issue's split matches the fields' real types exactly                                                                                                                                                    |
| 6 | An absent/empty optional field renders **nothing** — no empty paragraph, no broken `<img>`                                                     | the collection already has both cases today (`description`, `image` empty)                                                                                                                                  |
| 7 | Tags come from **`arraystring`**, rendered with the **existing chip classes unchanged**; `AI_CAPABILITIES` stays as the static fallback's tags | the issue asks for the same style, and the constant is asserted by `constants.test.ts`                                                                                                                      |
| 8 | Navigation **wraps** at both ends, and a `aria-live="polite"` index readout (e.g. `02 / 03`) reports position                                  | a carousel that dead-ends reads as broken; the readout is the accessible name for "where am I"                                                                                                              |
| 9 | The current static copy is kept as a **fallback record** when the collection is empty or unreachable                                           | mirrors `Services.tsx:66` — the section must never go blank. Note the fallback's title stays *AI is not a tool*, i.e. the correct copy                                                                      |

## Tasks (TDD: RED then GREEN, separate commits)

| #  | The RED asserts                                                                                                                                                                                                                             | The GREEN does                                                                                                                  |
|----|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------------------------------------------------------------|
| 1  | the hook maps a wire record onto the field set — including `arraystring` → tags, `details` passed through as rich content, `image` converted to a loadable `https://` URL, and a record missing `description`/`image` still mapping cleanly | `useWixAIFocus` + mapper, mirroring `useWixServices`                                                                            |
| 2  | given a 2-entry collection the section shows the **first** entry's `title`, `subTitle`, `quote`, `quoteBy` and its tags as chips                                                                                                            | the section reads the hook and renders the active entry                                                                         |
| 3  | a `details` document renders its two paragraphs; a record with no `description` renders **no** empty paragraph                                                                                                                              | `renderRichContent` in the details slot, conditional on description                                                             |
| 4  | an entry's image renders with `alt` from `imageAltText`, **falling back to the entry title** — never empty                                                                                                                                  | the panel's `<img>` (this is what keeps the axe assertion green)                                                                |
| 5  | image present ⇒ **canvas absent**; image absent ⇒ **canvas present**                                                                                                                                                                        | the conditional panel (decision 1)                                                                                              |
| 6  | Next shows the **second** entry's title, quote and chips; Previous returns to the first; navigation **wraps**; the index readout follows                                                                                                    | carousel state + the two arrow buttons                                                                                          |
| 7  | with exactly one entry the arrows are **absent**; with two they are **present**                                                                                                                                                             | the conditional (decision 3)                                                                                                    |
| 8  | a record whose `_publishStatus` exists and is not `PUBLISHED` is not rendered; a record with no `_publishStatus` field is **still** rendered                                                                                                | the mapper's filter — defensive, since a visitor query should already exclude drafts, and a missing field must not hide content |
| 9  | with an empty/failed collection the static copy still renders, the canvas renders, and there are no arrows                                                                                                                                  | the fallback record (decision 9)                                                                                                |
| 10 | gates: `npx tsc --noEmit`, `npm run lint`, `npx vitest run --coverage`, cspell, Playwright                                                                                                                                                  | validation, not a test cycle                                                                                                    |

Task 5 and task 7 are the controls that a naive "it shows CMS content" test would pass without: a panel
that always shows the canvas ignores the image field, and arrows over a one-record collection are dead
controls.

## Risks, and what I do about them

| Risk                                                                                                                                                                           | Handling                                                                                                                                                                          |
|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **The unit suite mocks `framer-motion` (`AIFocus.test.tsx:5`)**, so a swap animation that never actually renders, or a slide that leaves the DOM blank, passes every unit test | verify the swap in a **real browser** against the live CMS (a throwaway Playwright spec, run then deleted — the #44 precedent), and screenshot each state                         |
| The existing 5 `AIFocus` tests render with **no QueryClient**; adding a query makes them throw                                                                                 | re-point that file: wrap in a `QueryClientProvider` and assert through the fallback path (the same edit #41 made to `App-features-route-41.test.tsx`)                             |
| Rendering the image raw puts a `wix:` scheme into `img[src]`, which the CSP blocks                                                                                             | convert at the hook boundary; the existing `useWixServices-image-scheme-41.test.tsx` is the mock pattern to copy                                                                  |
| A non-empty `alt` is required by the axe e2e                                                                                                                                   | alt = `imageAltText \|\| title`; task 4 pins it                                                                                                                                   |
| The record's title currently reads *"AI is a tool"* — the code will faithfully render the opposite of the intent                                                               | flagged above as an owner action; the plan does not silently override CMS content                                                                                                 |
| Coverage thresholds are 86% and enforced on PRs                                                                                                                                | new hook + new branches are all exercised by tasks 1–9; run `--coverage` locally before the PR                                                                                    |
| `arraystring` is a misspelling-shaped identifier and cspell scans source                                                                                                       | add it to `.cspell.json` in the same commit that introduces it (the `wixstatic`/`ricos` precedent)                                                                                |
| The carousel could break the section's existing structure (`#ai-focus`, `aria-labelledby="ai-heading"`, the `h2` id, `role="list"` chips)                                      | keep all of them; the h2 id and section id are anchor/nav targets                                                                                                                 |
| With one record today, the carousel is barely exercised on the live site                                                                                                       | tasks 6–7 cover 1- and 2-entry cases in tests; the live walkthrough will state plainly that only one entry exists, so the arrows are correctly hidden until a second is published |

## Files likely to change

| File                                                        | Change                                                                                                       |
|-------------------------------------------------------------|--------------------------------------------------------------------------------------------------------------|
| `src/hooks/useWixAIFocus.ts`                                | **new** — the collection mapper (tags key, Ricos pass-through, image conversion, published filter, fallback) |
| `src/components/sections/AIFocus.tsx`                       | CMS-driven content + carousel + conditional panel                                                            |
| `src/types/index.ts`                                        | `AIFocusItem` (the mapped shape)                                                                             |
| `src/test/hooks/useWixAIFocus.test.ts`                      | **new** — task 1, 8                                                                                          |
| `src/test/components/sections/AIFocus.test.tsx`             | re-pointed to a QueryClient + fallback assertions                                                            |
| `src/test/components/sections/AIFocus-carousel-49.test.tsx` | **new** — tasks 2–7, 9                                                                                       |
| `.cspell.json`                                              | `arraystring`                                                                                                |

## Validation — provable on this machine

- `npx tsc --noEmit`, `npm run lint`, `npx vitest run` and `npx vitest run --coverage` (86% floor),
  cspell — all green
- **a local walkthrough against the live CMS**: `npm run dev`, then the section shows the record's
  content; the canvas is replaced once an image exists; with one entry the arrows are hidden; with a
  second (draft→published or a temporary second record) Next/Previous swap every field and wrap
- **a real-browser check of the swap**, because jsdom cannot prove the framer-motion transition
  (throwaway spec, deleted after; screenshots of each state)
- Playwright across its four projects for the three e2e specs that touch this page (`wix-content`,
  `accessibility`, `mobile`), with the pre-existing `main` failures named rather than folded in

## Gate 1

Approval is permission to start coding, not sign-off. The branch exists off `origin/main` (`396951e`)
with this plan committed on it, so approval begins task 1's RED directly.

**Open items for the owner, none of which block coding:** correct the live record's `title` (it currently
reads *"AI is a tool"*), decide whether `quoteBy` should be the issue's *"— Richard Lloyd CMgr MCMI"* or
the record's *"- CMgr FCMI"*, and add a `description` and `image` when they are ready.

## Amendments made while implementing (recorded, not implied)

### The collection changed under this plan, and the first entry is placeholder copy

Recon found **one** record. By the time the section was wired, the live collection held **two**, and the
first one is test data:

| # | title                                                                                                    | image | tags                |
|---|----------------------------------------------------------------------------------------------------------|-------|---------------------|
| 1 | *"AI is your friend."* / *"Just remember to keep it happy!"* with the quote *"I'm amazing" — Joe Bloggs* | yes   | `["AI","Strategy"]` |
| 2 | *"AI is a tool"* / *"It's a strategy"* (no full stop), `quoteBy` *"- CMgr FCMI"*                         | no    | `["AI"]`            |

So the section is live and CMS-driven, but the copy on the page is currently the owner's placeholders —
the code renders the records verbatim by design. The earlier note in this plan ("the module renders *AI is
a tool*") now applies to entry 2, and the whole plan's "one record" statements describe the moment of
recon, not the shipped state.

### The browser found a bug the unit suite cannot see: the chips were invisible

Every unit test passed while the tag chips sat at **`opacity: 0`** in a real browser — present in the DOM,
correctly styled, and invisible:

```text
chipCount 2 | chipTexts ["AI","Strategy"] | chipOpacity ["0","0"] | transform scale(0.8)
```

The cause: the keyed carousel wrapper animates with explicit `initial`/`animate` objects, and
framer-motion stops propagating variant state through such a child, so the chips were stuck in their
`hidden` variant (`opacity: 0`, `scale: 0.8`). The unit suite mocks framer-motion, so it structurally
cannot see this — the risk the plan named up front, and it was real. Fixed by giving the chips container
its own `initial="hidden" / animate={inView ? 'visible' : 'hidden'}` variant state; re-verified live at
`opacity: 1` for both chips.

**The guard is permanent, not a throwaway.** `tests/e2e/ai-focus-carousel.spec.ts` asserts chip
*visibility* (not presence) in a real browser, and drives the carousel end to end.

### Two traps in writing that browser guard

- **A broad route mock crashes the app.** The Wix data endpoint serves every collection from one URL, so
  intercepting it wholesale starves `About` of `SpeakingEvents` fields and throws
  (`Cannot read properties of undefined (reading 'date')`), which unmounts the page — `#ai-focus`
  disappears and the failure looks like a mocking detail. The spec now decodes the query payload and
  answers **only** `dataCollectionId === 'AIFocus'`, passing everything else through.
- **The REST v2 response wraps each record.** Fields live under `dataItems[].data`, with the record id
  beside them. A flat fixture makes the SDK yield nothing and the section **silently falls back to the
  static copy**, so the test fails for a reason that has nothing to do with the feature.

### The unit tests were initially passing against the fallback

The section renders its static entry while the query is in flight, so five collection assertions were
satisfied by the fallback heading before the data arrived — a test that would have passed with the
feature switched off. They now wait on a string that can only come from the collection, and the spec
raises testing-library's async timeout for the coverage run, where the same resolution exceeded the 1s
default and failed intermittently.

### Verified in a real browser against the live CMS

```text
[49] first entry : AI is your friend. | Just remember to keep it happy!   panel: image   readout 01 / 02
[49] after Next  : AI is a tool | It's a strategy                        panel: canvas  readout 02 / 02
Previous from the first entry wrapped to 02 / 02
```

### Gates actually run

- `npx vitest run` — **289 tests passed, 43 files** (with `.env.local` moved aside, i.e. CI's condition).
- `npx vitest run --coverage` — **98.78% statements / 91.87% branches / 98.75% functions / 99.04% lines**,
  all above the 86% floor; `AIFocus.tsx` and `useWixAIFocus.ts` both at 100% statements.
- `npx tsc --noEmit` clean; `npm run lint` clean; cspell 0 issues (`arraystring`, `domcontentloaded` added).
- Playwright, four projects on the specs that touch this page — **119 passed, 1 failed**: the Mobile
  Safari skip-nav focus test. That failure was **reproduced unchanged on `origin/main`** (checked out, run,
  returned), so it is pre-existing and not this change.
- **Local-env caveat worth knowing:** on this machine three `api/blog*` tests fail because they assert a
  500 when `VITE_WIX_CLIENT_ID` is missing and `.env.local` supplies it. They pass with `.env.local`
  moved aside; `.env.local` is gitignored, so CI is unaffected.
- **MegaLinter on the branch — success with one warning, now fixed.** Its run on `c14c6b9` is green
  (23 linters: ESLint, TypeScript, cspell, jscpd, and the security/dependency scanners — OSV, Grype,
  Trivy, Checkov, Secretlint, TruffleHog — all pass). The single warning was
  `markdown-table-formatter` naming **this plan file**: its tables were not in the repo's format. Fixed by
  running the same formatter over the file rather than leaving the warning open.
