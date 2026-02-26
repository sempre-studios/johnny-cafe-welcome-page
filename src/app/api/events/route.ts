import { NextRequest, NextResponse } from 'next/server'
import { 
  getLiveEventsForBusiness, 
  getPastEventInstancesForBusiness, 
  getWeeklyEventsForBusiness,
  formatEventDateWithTime,
  formatWeeklyEventDate,
  formatWeeklyEventDateUppercase,
  formatInstanceDate,
  getEventGalleryImagesForBusiness,
  getGalleryImageCountForBusiness
} from '@/lib/events'
import { resolveBusinessSlug } from '@/lib/business-utils'

export async function GET(request: NextRequest) {
  try {
    // Get business slug and event type from query params
    const { searchParams } = new URL(request.url)
    const businessSlugParam = searchParams.get('businessSlug')
    const type = searchParams.get('type') || 'live' // 'weekly', 'live', 'past', or 'gallery'
    const format = searchParams.get('format') // 'uppercase' for uppercase date format
    
    const businessSlug = resolveBusinessSlug(
      businessSlugParam || undefined,
      process.env.NEXT_PUBLIC_ORG_SLUG || process.env.NEXT_PUBLIC_BUSINESS_SLUG,
      'johnny-gs-brunch'
    )
    
    // Handle gallery images request
    if (type === 'gallery') {
      const countOnly = searchParams.get('countOnly') === 'true'
      
      if (countOnly) {
        // Lightweight check for cache validation - returns only count
        const count = await getGalleryImageCountForBusiness(businessSlug)
        const response = NextResponse.json({ count })
        response.headers.set('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=120')
        return response
      }
      
      const galleryImages = await getEventGalleryImagesForBusiness(businessSlug)
      const response = NextResponse.json({ 
        galleryImages, 
        totalCount: galleryImages.length 
      })
      // Cache when no new images - 5 min; revalidate to check for updates
      response.headers.set('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=600')
      return response
    }
    
    // Handle past events - fetch all past instances
    if (type === 'past') {
      const pastInstances = await getPastEventInstancesForBusiness(businessSlug)
      
      // Map instances to EventItemData format
      const events = pastInstances.map(instance => {
        const dateStr = formatInstanceDate(instance.instanceDate, instance.startsAt, instance.endsAt)
        
        return {
          date: dateStr,
          name: instance.title,
          description: instance.description,
          image: instance.imageUrl,
          bands: instance.bands?.map(band => ({ id: band.id, name: band.name })),
        }
      })
      
      const response = NextResponse.json({ events })
      response.headers.set('Cache-Control', 'no-cache, no-store, must-revalidate')
      response.headers.set('Pragma', 'no-cache')
      response.headers.set('Expires', '0')
      return response
    }
    
    // Fetch events from database based on type (weekly or live)
    let dbEvents
    if (type === 'weekly') {
      dbEvents = await getWeeklyEventsForBusiness(businessSlug)
    } else {
      // 'live' - upcoming one-time events
      dbEvents = await getLiveEventsForBusiness(businessSlug)
    }
    
    // Map database events to EventItemData format with proper date formatting
    const events = dbEvents.map(event => {
      let dateStr: string
      
      if (event.is_weekly && event.day_of_week !== undefined) {
        // Weekly events: use appropriate format based on format parameter
        if (format === 'uppercase') {
          dateStr = formatWeeklyEventDateUppercase(event.day_of_week, event.starts_at, event.ends_at)
        } else {
          dateStr = formatWeeklyEventDate(event.day_of_week, event.starts_at, event.ends_at)
        }
      } else if (event.starts_at) {
        // One-time events: format with date AND time
        dateStr = formatEventDateWithTime(event.starts_at, event.ends_at)
      } else {
        // Fallback
        dateStr = 'Date TBD'
      }
      
      return {
        date: dateStr,
        name: event.title,
        description: event.description || event.short_description || '',
        image: event.image_url,
        bands: event.bands?.map(band => ({ id: band.id, name: band.name })),
      }
    })

    const response = NextResponse.json({ events })
    // Add no-cache headers to ensure fresh data on every request
    response.headers.set('Cache-Control', 'no-cache, no-store, must-revalidate')
    response.headers.set('Pragma', 'no-cache')
    response.headers.set('Expires', '0')
    return response
  } catch (error) {
    console.error('Error fetching events:', error)
    return NextResponse.json(
      { error: 'Failed to fetch events' },
      { status: 500 }
    )
  }
}

