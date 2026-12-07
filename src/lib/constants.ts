import { NavItem } from '@/types'

export const NAV_ITEMS: NavItem[] = [
  { label: 'About', sectionId: 'about' },
  // #41: renamed with the section. The sectionId deliberately stays 'services' - it is the id
  // the section element carries, so changing it would leave this nav item scrolling to nothing.
  { label: 'Features', sectionId: 'services' },
  { label: 'AI Focus', sectionId: 'ai-focus' },
  { label: 'Case Studies', sectionId: 'case-studies' },
  { label: 'Insights', sectionId: 'blog' },
]

/**
 * #51: the brand is split so a surface that needs the parts (the hero's two heading
 * lines) does not keep a second copy of the name. SITE_NAME composes from them, so the
 * header logo, the footer brand line and the copyright cannot drift from the hero.
 */
export const BRAND_NAME = 'BlackSkye'
export const BRAND_SUFFIX = 'Solutions Ltd'
export const SITE_NAME = `${BRAND_NAME} ${BRAND_SUFFIX}`

export const SITE_TAGLINE = 'AI Strategy & Senior Leadership'

export const ROLES = [
  'Senior Leader',
  'Strategist',
  'Transformation Consultant',
  'Digital Pioneer',
  'Board Advisor',
]

export const STATS = [
  { value: 20, suffix: '+', label: 'Years Experience' },
  { value: 50, suffix: '+', label: 'Clients Served' },
  { value: 500, prefix: '£', suffix: 'M+', label: 'Value Delivered' },
]

export const AI_CAPABILITIES = [
  'GenAI Strategy',
  'LLM Implementation',
  'Dark Factory',
  'Data Architecture',
  'AI Ethics & Governance',
  'ML Ops',
  'Intelligent Automation',
  'Digital Transformation',
  'Executive AI Advisory',
]
