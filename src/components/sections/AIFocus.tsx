import { useState } from 'react'
import { motion } from 'framer-motion'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useInView } from 'react-intersection-observer'
import NeuralCanvas from '@/components/ui/NeuralCanvas'
import Badge from '@/components/ui/Badge'
import { AI_CAPABILITIES } from '@/lib/constants'
import { renderRichContent, type RichContent } from '@/lib/ricosRenderer'
import { useWixAIFocus } from '@/hooks/useWixAIFocus'
import type { AIFocusItem } from '@/types'

const stagger = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.08 } },
}

const chipVariant = {
  hidden: { opacity: 0, scale: 0.8 },
  visible: { opacity: 1, scale: 1, transition: { duration: 0.4, ease: 'easeOut' } },
}

const fadeUp = {
  hidden: { opacity: 0, y: 24 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.6, ease: 'easeOut' } },
}

/**
 * #49: the collection is the source of truth for this section, but an unreachable CMS must not empty
 * the page — so the previous hard-coded manifesto survives here as the fallback ENTRY, in the same
 * shape the collection maps to. It renders through the same components, which is why the copy cannot
 * drift away from the CMS path's styling.
 */
const FALLBACK_DETAILS: RichContent = {
  nodes: [
    {
      id: 'fallback-paragraph-1',
      type: 'PARAGRAPH',
      nodes: [
        {
          id: 'fallback-text-1',
          type: 'TEXT',
          textData: {
            text: 'Most organisations treat AI as a feature to bolt on. The leaders who win treat it as a fundamental shift in how value is created, decisions are made, and competitive moats are built.',
          },
        },
      ],
    },
    {
      id: 'fallback-paragraph-2',
      type: 'PARAGRAPH',
      nodes: [
        {
          id: 'fallback-text-2',
          type: 'TEXT',
          textData: {
            text: 'Richard works with boards and executive teams to move beyond experimentation — building the strategy, governance and capability to deploy AI at scale, responsibly and with measurable impact.',
          },
        },
      ],
    },
  ],
}

const FALLBACK_ENTRY: AIFocusItem = {
  _id: 'ai-focus-fallback',
  title: 'AI is not a tool.',
  subTitle: "It's a strategy.",
  details: FALLBACK_DETAILS,
  quote:
    '“Every organisation will be transformed by AI. The question is whether you lead that transformation or respond to it.”',
  quoteBy: '— Richard Lloyd CMgr MCMI',
  tags: AI_CAPABILITIES,
}

const CHIP_CLASS =
  'px-3 py-1.5 text-xs font-medium border border-accent/20 text-accent/80 bg-accent/[0.05] rounded-sm tracking-wide hover:border-accent/50 hover:text-accent transition-colors cursor-default'

const ARROW_CLASS =
  'w-10 h-10 flex items-center justify-center rounded-sm border border-accent/30 text-accent transition-colors hover:bg-accent/10 hover:border-accent/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/60'

interface EntrySlideProps {
  readonly entry: AIFocusItem
  readonly isActive: boolean
  readonly inView: boolean
}

/**
 * #49 follow-up: every entry renders into the SAME grid cell, so the column is as tall as the tallest
 * entry and swapping shifts nothing.
 *
 * The first version swapped one keyed slide, which made the column's height change per entry (433px vs
 * 559px on the live collection). With `items-center` on the two-column grid, the row grew to the taller
 * column and re-centred the other — a measured 23.5px jump of the badge (30px in the e2e fixture) and
 * 40px of the panel. The image was never involved: it already fills the fixed-height panel at
 * `absolute inset-0`.
 *
 * Inactive slides stay in the DOM, hidden with `invisible` (which keeps their box, unlike display:none)
 * and removed from the accessibility tree with `aria-hidden`. That reserves the height, keeps the copy
 * crawlable, and lets the active slide fade in without a layout change.
 */
function EntrySlide({ entry, isActive, inView }: EntrySlideProps) {
  return (
    <div
      aria-hidden={isActive ? undefined : true}
      className={[
        'col-start-1 row-start-1 space-y-8 transition-opacity duration-300',
        isActive ? 'visible opacity-100' : 'invisible opacity-0',
      ].join(' ')}
    >
      <h2
        // Exactly one heading carries the id the section points at with aria-labelledby.
        id={isActive ? 'ai-heading' : undefined}
        className="font-display text-4xl sm:text-5xl font-bold text-white leading-tight"
      >
        {entry.title}
        {entry.subTitle && (
          <>
            <br />
            <span className="text-accent">{entry.subTitle}</span>
          </>
        )}
      </h2>

      {entry.description && <p className="text-white/60 leading-relaxed text-lg">{entry.description}</p>}

      {/* The collection's `details` is Ricos rich content, so it renders through the same renderer the
          feature detail page uses rather than being printed as a string. */}
      {entry.details && (
        <div className="space-y-4 text-white/60 leading-relaxed">{renderRichContent(entry.details)}</div>
      )}

      {entry.quote && (
        <div className="border-l-2 border-accent/40 pl-6">
          <p className="font-display text-xl font-semibold text-white">{entry.quote}</p>
          {entry.quoteBy && <p className="text-accent text-sm mt-2">{entry.quoteBy}</p>}
        </div>
      )}

      {/* The Tags field, in the chip style the section already used. */}
      {entry.tags.length > 0 && (
        <motion.div
          variants={stagger}
          // The chips carry their own variant state: without it they can sit in their `hidden` variant
          // at opacity 0 while every unit test passes, because the suite mocks framer-motion.
          initial="hidden"
          animate={inView ? 'visible' : 'hidden'}
          className="flex flex-wrap gap-2 pt-2"
          role="list"
          aria-label="AI focus tags"
        >
          {entry.tags.map((tag) => (
            <motion.span key={tag} variants={chipVariant} role="listitem" className={CHIP_CLASS}>
              {tag}
            </motion.span>
          ))}
        </motion.div>
      )}
    </div>
  )
}

export default function AIFocus() {
  const { ref, inView } = useInView({ threshold: 0.1, triggerOnce: true })
  const { data } = useWixAIFocus()

  // The collection holds the section's content; the static entry covers an empty or failed read.
  const entries = data && data.length > 0 ? data : [FALLBACK_ENTRY]
  const count = entries.length
  const [index, setIndex] = useState(0)
  const activeIndex = index % count
  const active = entries[activeIndex] ?? FALLBACK_ENTRY
  // #49: a control that has nothing to control is a dead control - the same rule as #44's "Show More".
  const canSwap = count > 1
  const go = (delta: number) => setIndex((current) => (current + delta + count) % count)
  const position = String(activeIndex + 1).padStart(2, '0')
  const total = String(count).padStart(2, '0')

  return (
    <section
      id="ai-focus"
      ref={ref}
      className="section-padding relative bg-black overflow-hidden"
      aria-labelledby="ai-heading"
    >
      {/* Full-width accent line */}
      <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-accent/50 to-transparent" aria-hidden="true" />
      <div className="absolute bottom-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-accent/30 to-transparent" aria-hidden="true" />

      <div className="max-w-7xl mx-auto">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-16 items-center">
          {/* Left: every entry, stacked in one cell so the column's height never changes */}
          <motion.div
            initial="hidden"
            animate={inView ? 'visible' : 'hidden'}
            variants={stagger}
            className="space-y-8"
          >
            <motion.div variants={fadeUp}>
              <Badge className="mb-4">AI Focus</Badge>
            </motion.div>

            <div className="grid">
              {entries.map((entry, entryIndex) => (
                <EntrySlide
                  key={entry._id}
                  entry={entry}
                  isActive={entryIndex === activeIndex}
                  inView={inView}
                />
              ))}
            </div>
          </motion.div>

          {/* Right: the entry's image, or the Neural Canvas when it has none (owner's decision). */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={inView ? { opacity: 1 } : {}}
            transition={{ duration: 1, delay: 0.3 }}
            className="relative h-80 lg:h-[480px] rounded-sm border border-white/[0.08] overflow-hidden bg-white/[0.02]"
            aria-hidden={active.image ? undefined : 'true'}
          >
            {active.image ? (
              <img
                key={active.image}
                src={active.image}
                alt={active.imageAlt?.trim() || active.title.trim() || 'AI Focus'}
                className="absolute inset-0 w-full h-full object-cover"
                loading="lazy"
              />
            ) : (
              <NeuralCanvas className="absolute inset-0" />
            )}
            {/* Corner labels */}
            <div className="absolute top-4 left-4 text-xs text-accent/40 font-mono tracking-widest">
              {active.image ? 'AI_FOCUS_CMS' : 'NEURAL_NET_VIZ'}
            </div>
            <div className="absolute bottom-4 right-4 text-xs text-accent/40 font-mono tracking-widest">
              LIVE
            </div>
          </motion.div>
        </div>

        {/* #49: nav arrows under the whole section, manual only - no autoplay. */}
        {canSwap && (
          <div className="mt-12 flex items-center gap-4">
            <button
              type="button"
              aria-label="Previous AI Focus entry"
              onClick={() => go(-1)}
              className={ARROW_CLASS}
            >
              <ChevronLeft size={18} aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label="Next AI Focus entry"
              onClick={() => go(1)}
              className={ARROW_CLASS}
            >
              <ChevronRight size={18} aria-hidden="true" />
            </button>
            <p aria-live="polite" className="font-mono text-xs tracking-[0.3em] text-accent/60">
              {position} / {total}
            </p>
            <div
              className="h-px flex-1 bg-gradient-to-r from-accent/30 via-accent/10 to-transparent"
              aria-hidden="true"
            />
          </div>
        )}
      </div>
    </section>
  )
}
