import { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { useInView } from 'react-intersection-observer'
import {
  Brain,
  BarChart3,
  Layers,
  Users,
  Zap,
  Shield,
  Globe,
  Target,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import Card from '@/components/ui/Card'
import Badge from '@/components/ui/Badge'
import { useWixServices } from '@/hooks/useWixServices'
import type { Service } from '@/types'

const ICON_MAP: Record<string, React.FC<React.SVGProps<SVGSVGElement>>> = {
  brain: Brain,
  'bar-chart': BarChart3,
  layers: Layers,
  users: Users,
  zap: Zap,
  shield: Shield,
  globe: Globe,
  target: Target,
}

const FALLBACK_SERVICES: Service[] = [
  { _id: '1', title: 'AI Strategy & Roadmap', description: 'Develop a board-ready AI strategy aligned to your business objectives and risk appetite.', icon: 'brain' },
  { _id: '2', title: 'Executive Advisory', description: 'Ongoing strategic counsel for C-suite leaders navigating AI adoption and digital transformation.', icon: 'target' },
  { _id: '3', title: 'GenAI Implementation', description: 'End-to-end LLM and generative AI delivery — from proof of concept to production at scale.', icon: 'zap' },
  { _id: '4', title: 'Data Architecture', description: 'Design resilient, AI-ready data platforms that turn information into competitive intelligence.', icon: 'layers' },
  { _id: '5', title: 'Change & Adoption', description: 'Lead large-scale organisational change programmes that embed AI into culture and workflow.', icon: 'users' },
  { _id: '6', title: 'AI Governance & Ethics', description: 'Build the frameworks, policies and controls that keep your AI programmes trustworthy and compliant.', icon: 'shield' },
]

/**
 * #44: the section shows the collection in two stages. The first six tiles are visible; the remainder
 * stay IN THE DOM (so search engines still index them) and are revealed by the Show More control.
 */
const INITIAL_VISIBLE = 6

/**
 * #44: this is the FETCH limit, not a display limit. It was 6, which is why nothing beyond six tiles
 * could ever be revealed - there was nothing else in hand to reveal. 100 matches the collection hook's
 * existing caller in `useWixService`.
 */
const FETCH_LIMIT = 100

const stagger = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.1 } },
}

const fadeUp = {
  hidden: { opacity: 0, y: 24 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.5, ease: 'easeOut' } },
}

export default function Services() {
  const { ref, inView } = useInView({ threshold: 0.1, triggerOnce: true })
  const { data: cmsServices } = useWixServices(FETCH_LIMIT)
  const services = cmsServices && cmsServices.length > 0 ? cmsServices : FALLBACK_SERVICES
  // #44: the control exists only while there is something left to reveal.
  const [showAll, setShowAll] = useState(false)
  const hasMore = services.length > INITIAL_VISIBLE
  // #44: the first tile that was hidden. When it is revealed it is moved into view, so the tiles that
  // have just appeared are where the eye already is rather than left below the fold.
  const firstRevealedRef = useRef<HTMLLIElement | null>(null)

  useEffect(() => {
    if (!showAll) return
    firstRevealedRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [showAll])

  return (
    <section
      id="services"
      ref={ref}
      className="section-padding bg-black/50 relative"
      aria-labelledby="services-heading"
    >
      <div className="absolute inset-0 bg-gradient-to-b from-black via-transparent to-black pointer-events-none" aria-hidden="true" />

      <div className="max-w-7xl mx-auto relative z-10">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={inView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.6 }}
          className="mb-16"
        >
          <Badge className="mb-4">Highlights</Badge>
          <h2 id="services-heading" className="font-display text-4xl sm:text-5xl font-bold text-white">
            SkyeForge <span className="text-accent">Features</span>
          </h2>
          <p className="text-muted mt-4 max-w-xl leading-relaxed">
            Key areas where SkyeForge adds value to software engineering in regulated environments
          </p>
        </motion.div>

        <motion.ul
          role="list"
          variants={stagger}
          initial="hidden"
          animate={inView ? 'visible' : 'hidden'}
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6"
        >
          {services.map((service, index) => {
            const IconComponent = ICON_MAP[service.icon] ?? Brain
            // #44: beyond the first stage the tile stays rendered but out of the page, so it remains
            // crawlable while being genuinely hidden from sight and from the accessibility tree.
            const beyondFirstStage = index >= INITIAL_VISIBLE
            // #41: the card already promises navigation - it renders "Learn more ->" on every entry.
            // The key is the record's `_id`: Wix always supplies it, the mapper already depends on it,
            // and unlike a `slug` field it needs no data entry. An earlier version keyed on `slug` and
            // every test passed while the browser showed inert cards, because the tests supplied a slug
            // the collection never had.
            const card = (
                  <Card className="h-full flex flex-col gap-4">
                  <div
                    className="w-10 h-10 rounded-sm bg-accent/10 border border-accent/20 flex items-center justify-center flex-shrink-0"
                    aria-hidden="true"
                  >
                    <IconComponent className="text-accent w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-display font-semibold text-white text-lg mb-2">
                      {service.title}
                    </h3>
                    <p className="text-muted text-sm leading-relaxed">
                      {service.description}
                    </p>
                  </div>
                  <div className="mt-auto pt-2 border-t border-white/[0.05]">
                    <span className="text-accent text-xs font-medium tracking-wide">
                      Learn more →
                    </span>
                  </div>
                </Card>
            )
            return (
              <motion.li
                key={service._id}
                ref={index === INITIAL_VISIBLE ? firstRevealedRef : undefined}
                variants={fadeUp}
                hidden={beyondFirstStage && !showAll}
              >
                <Link
                  to={`/features/${service._id}`}
                    className="block h-full rounded-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
                  >
                    {card}
                </Link>
              </motion.li>
            )
          })}
        </motion.ul>

        {/* #44: a control that reveals nothing is a dead control, so it is conditional on there being more. */}
        {hasMore && !showAll && (
          <div className="mt-10 flex justify-center">
            <button
              type="button"
              onClick={() => setShowAll(true)}
              className="px-6 py-3 rounded-sm border border-accent/30 text-accent text-sm font-medium tracking-wide transition-colors hover:bg-accent/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
            >
              Show More
            </button>
          </div>
        )}
      </div>
    </section>
  )
}
