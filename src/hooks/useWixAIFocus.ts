import { useQuery } from '@tanstack/react-query'
import { wixClient } from '@/lib/wixClient'
import { getScaledToFillImageUrl } from '@wix/sdk/media'
import type { AIFocusItem } from '@/types'
import type { RichContent } from '@/lib/ricosRenderer'

/**
 * The wire shape of the `AIFocus` collection. The key names are the collection's own, read from the
 * Wix Data API — most notably the Tags field, whose key is `arraystring` and not `tags`, so a mapper
 * that reads `.tags` silently gets nothing.
 */
interface WixAIFocus {
  _id?: string | null
  title?: string | null
  subTitle?: string | null
  description?: string | null
  details?: RichContent | null
  quote?: string | null
  quoteBy?: string | null
  arraystring?: string[] | null
  image?: string | null
  imageAltText?: string | null
  _publishStatus?: string | null
}

const PUBLISHED = 'PUBLISHED'

/**
 * A visitor query already excludes drafts, so this is belt-and-braces: it hides an entry only when the
 * entry itself says it is something other than published. A record with no status field at all keeps
 * rendering — an absent field must not be read as "unpublished".
 */
function isPublished(item: WixAIFocus): boolean {
  return item._publishStatus == null || item._publishStatus === PUBLISHED
}

/**
 * #49: a Wix image field holds an INTERNAL reference (`wix:image://v1/...`), not a URL. Rendered as an
 * `<img src>` it is refused by the CSP — "img-src 'self' data: https:" — so the image silently never
 * loads. Converted the same way the rest of the site does it, through the media helper. Values that are
 * already loadable pass through untouched, and nothing stays nothing.
 */
function toLoadableImage(image?: string | null): string | undefined {
  if (!image) return undefined
  if (image.startsWith('https://') || image.startsWith('data:')) return image
  // The reference carries the original dimensions in its fragment (…#originWidth=1600&originHeight=900),
  // so the request can match the image's own ratio at 1600 wide rather than cropping it to a fixed box.
  const dims = /originWidth=(\d+)&originHeight=(\d+)/.exec(image)
  const width = 1600
  const height = dims ? Math.round(width * (Number(dims[2]) / Number(dims[1]))) : 900
  return getScaledToFillImageUrl(image, width, height, {})
}

function mapAIFocus(item: WixAIFocus): AIFocusItem {
  return {
    _id: item._id ?? crypto.randomUUID(),
    title: item.title ?? '',
    subTitle: item.subTitle ?? undefined,
    description: item.description ?? undefined,
    // The Ricos document is carried whole: the section renders it through `renderRichContent`.
    details: item.details ?? undefined,
    quote: item.quote ?? undefined,
    quoteBy: item.quoteBy ?? undefined,
    tags: item.arraystring ?? [],
    image: toLoadableImage(item.image),
    imageAlt: item.imageAltText ?? undefined,
  }
}

export function useWixAIFocus(limit = 100) {
  return useQuery<AIFocusItem[]>({
    queryKey: ['wix-ai-focus', limit],
    queryFn: async () => {
      const response = await wixClient.items
        .query('AIFocus')
        .limit(limit)
        .find()
        .catch(() => ({ items: [] }))
      const rawItems = (response as { items?: WixAIFocus[] }).items ?? []
      return rawItems.filter(isPublished).map(mapAIFocus)
    },
    staleTime: 1000 * 60 * 5,
  })
}
