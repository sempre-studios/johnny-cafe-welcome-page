import { HomeAboutSection } from './sections/HomeAboutSection'
import { HomeMenuSection } from './sections/HomeMenuSection'
import { HomeEventsSection } from './sections/HomeEventsSection'
import { AboutOwnerSection } from './sections/AboutOwnerSection'
import { normalizeContent } from '@/lib/normalize-content'
import { prepareSectionContent } from '@/lib/content-utils'

interface DynamicSectionProps {
  component: string
  content: Record<string, unknown>
}

export default function DynamicSection({ component, content }: DynamicSectionProps) {
  const normalized = normalizeContent(content) as Record<string, unknown>
  const prepared = prepareSectionContent(component, normalized)

  if (component === 'HomeHeroSection') {
    return null
  }

  switch (component) {
    case 'HomeAboutSection':
      return <HomeAboutSection content={prepared} />
    case 'HomeMenuSection':
      return <HomeMenuSection content={prepared} />
    case 'HomeEventsSection':
      return <HomeEventsSection content={prepared} />
    case 'AboutOwnerSection':
      return <AboutOwnerSection content={prepared} />
    default:
      return (
        <div className="p-4 border rounded-lg">
          <p className="text-muted-foreground">Component {component} not found</p>
        </div>
      )
  }
}
