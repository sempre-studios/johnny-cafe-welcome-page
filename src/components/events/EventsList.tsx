"use client";

import { useState, useEffect, useRef } from "react";
import { cn } from "@/lib/utils";
import { useTheme } from "@/contexts/ThemeContext";
import EventItem, { EventItemData } from "./EventItem";
import LazyGalleryImage from "./LazyGalleryImage";

type EventTab = 'weekly' | 'upcoming' | 'past' | 'gallery';

export type GalleryImage = {
  id: string;
  url: string;
  name?: string;
};

// Number of past events to show initially and load per "See More" click
const PAST_EVENTS_PAGE_SIZE = 3;
// Number of gallery images to show initially and per "See More" click
const GALLERY_PAGE_SIZE = 6;

interface EventsListProps {
  activeTab: EventTab;
  onTabChange: (tab: EventTab) => void;
  events: EventItemData[];
  galleryImages?: GalleryImage[];
  emptyMessage?: string;
  loading?: boolean;
  galleryLoading?: boolean;
  onBandClick?: (bandId: string) => void;
  /**
   * Controls whether the Upcoming Events tab is shown.
   * When false, the tab is hidden entirely.
   */
  showUpcomingTab?: boolean;
}

function EventsList({
  activeTab,
  onTabChange,
  events,
  galleryImages = [],
  emptyMessage = "No events at this time. Check back soon!",
  loading = false,
  galleryLoading = false,
  onBandClick,
  showUpcomingTab = false,
}: EventsListProps) {
  const { theme } = useTheme();
  
  // Ref for scrolling to the top of events section
  const eventsContainerRef = useRef<HTMLDivElement>(null);
  
  // State for lazy loading past events
  const [visiblePastEventsCount, setVisiblePastEventsCount] = useState(PAST_EVENTS_PAGE_SIZE);
  
  // Track the previous visible count to determine which events are newly loaded
  const [previousVisibleCount, setPreviousVisibleCount] = useState(PAST_EVENTS_PAGE_SIZE);
  
  // State for lazy loading gallery images (6 at a time)
  const [visibleGalleryCount, setVisibleGalleryCount] = useState(GALLERY_PAGE_SIZE);
  
  // Reset visible count when switching tabs or when events change
  useEffect(() => {
    if (activeTab === 'past') {
      setVisiblePastEventsCount(PAST_EVENTS_PAGE_SIZE);
      setPreviousVisibleCount(PAST_EVENTS_PAGE_SIZE);
    }
  }, [activeTab, events.length]);
  
  // Reset gallery visible count when switching to gallery tab or when images change
  useEffect(() => {
    if (activeTab === 'gallery') {
      setVisibleGalleryCount(GALLERY_PAGE_SIZE);
    }
  }, [activeTab, galleryImages.length]);
  
  // Calculate visible events based on tab
  const visibleEvents = activeTab === 'past' 
    ? events.slice(0, visiblePastEventsCount)
    : events;
  
  // Check if there are more events to load
  const hasMorePastEvents = activeTab === 'past' && visiblePastEventsCount < events.length;
  
  // Check if we're showing more than the initial batch
  const showSeeLess = activeTab === 'past' && visiblePastEventsCount >= events.length && events.length > PAST_EVENTS_PAGE_SIZE;
  
  // Handle "See More" click
  const handleSeeMore = () => {
    setPreviousVisibleCount(visiblePastEventsCount);
    setVisiblePastEventsCount(prev => Math.min(prev + PAST_EVENTS_PAGE_SIZE, events.length));
  };
  
  // Handle "See Less" click - reset to initial 3 and scroll to top of page
  const handleSeeLess = () => {
    // Collapse events first
    setVisiblePastEventsCount(PAST_EVENTS_PAGE_SIZE);
    setPreviousVisibleCount(PAST_EVENTS_PAGE_SIZE);
    
    // Scroll to top of the page (where the events section starts)
    setTimeout(() => {
      window.scrollTo({
        top: 0,
        behavior: 'smooth'
      });
    }, 50);
  };
  
  // Check if an event at a given index is newly loaded (for animation)
  const isNewlyLoaded = (index: number) => {
    return activeTab === 'past' && index >= previousVisibleCount;
  };
  
  // Gallery: visible images (6 at a time)
  const visibleGalleryImages = galleryImages.slice(0, visibleGalleryCount);
  const hasMoreGalleryImages = visibleGalleryCount < galleryImages.length;
  const showGallerySeeLess = visibleGalleryCount >= galleryImages.length && galleryImages.length > GALLERY_PAGE_SIZE;
  
  const handleGallerySeeMore = () => {
    setVisibleGalleryCount(prev => Math.min(prev + GALLERY_PAGE_SIZE, galleryImages.length));
  };
  
  const handleGallerySeeLess = () => {
    setVisibleGalleryCount(GALLERY_PAGE_SIZE);
    setTimeout(() => window.scrollTo({ top: 0, behavior: 'smooth' }), 50);
  };
  return (
    <div
      ref={eventsContainerRef}
      className={cn(
        "relative z-20",
        "flex flex-col",
        "w-full max-w-[1200px] gap-6 md:gap-12",
        "mx-auto",
        "px-4 md:px-8",
        "py-6 md:py-12"
      )}
    >
      {/* Header Section */}
      <div className="flex flex-col gap-3 md:gap-6">
        {/* Tabs */}
        <div className="flex justify-between items-center">
          <div className="flex gap-8 md:gap-24">
            <p
              onClick={() => onTabChange('weekly')}
              className={cn(
                "events-tab cursor-pointer",
                activeTab === 'weekly' && "events-tab-active"
              )}
            >
              Weekly Events
            </p>
            {showUpcomingTab && (
              <p
                onClick={() => onTabChange('upcoming')}
                className={cn(
                  "events-tab cursor-pointer",
                  activeTab === 'upcoming' && "events-tab-active"
                )}
              >
                Upcoming Events
              </p>
            )}
            <p
              onClick={() => onTabChange('past')}
              className={cn(
                "events-tab cursor-pointer",
                activeTab === 'past' && "events-tab-active"
              )}
            >
              Past Events
            </p>
          </div>
          <p
            onClick={() => onTabChange('gallery')}
            className={cn(
              "events-tab cursor-pointer pl-4 md:pl-0",
              activeTab === 'gallery' && "events-tab-active"
            )}
          >
            Gallery
          </p>
        </div>

        {/* Divider */}
        <div className="flex justify-center">
          <div className="max-w-7xl w-full h-[1px] bg-theme-accent" />
        </div>
      </div>

      {/* Content based on active tab */}
      {activeTab === 'gallery' ? (
        /* Gallery Grid */
        <div className="flex justify-center">
          {galleryLoading ? (
            <div className="text-center py-12">
              <p className="transition-colors duration-300 text-theme-primary">
                Loading gallery images...
              </p>
            </div>
          ) : galleryImages.length === 0 ? (
            <div className="text-center py-12">
              <p className="transition-colors duration-300 text-theme-primary">
                No gallery images available.
              </p>
            </div>
          ) : (
            <div className="flex flex-col items-center w-full max-w-7xl">
              <div className="grid grid-cols-3 gap-4 md:gap-6 w-full">
                {visibleGalleryImages.map((image, index) => (
                  <div
                    key={image.id}
                    className="relative w-full aspect-square overflow-hidden border-2 border-[#B29738] transition-colors duration-300"
                  >
                    <LazyGalleryImage
                      src={image.url}
                      alt={image.name || `Gallery image ${image.id}`}
                      priority={index < 6}
                    />
                  </div>
                ))}
              </div>
              {galleryImages.length > GALLERY_PAGE_SIZE && (
                <div className="flex justify-center w-full pt-8">
                  {hasMoreGalleryImages ? (
                    <button
                      onClick={handleGallerySeeMore}
                      className={cn(
                        "px-8 py-3",
                        "text-sm md:text-base font-medium uppercase tracking-wider",
                        "border-2 border-[#B29738]",
                        "transition-all duration-300",
                        "hover:bg-[#B29738]/20",
                        "text-theme-primary"
                      )}
                    >
                      See More
                    </button>
                  ) : showGallerySeeLess ? (
                    <button
                      onClick={handleGallerySeeLess}
                      className={cn(
                        "px-8 py-3",
                        "text-sm md:text-base font-medium uppercase tracking-wider",
                        "border-2 border-[#B29738]",
                        "transition-all duration-300",
                        "hover:bg-[#B29738]/20",
                        "text-theme-primary"
                      )}
                    >
                      See Less
                    </button>
                  ) : null}
                </div>
              )}
            </div>
          )}
        </div>
      ) : (
        /* Events List */
        <div className="flex flex-col gap-6 md:gap-12 items-center">
          {loading ? (
            <div className="text-center py-12">
              <p className="transition-colors duration-300 text-theme-primary">
                Loading events...
              </p>
            </div>
          ) : events.length === 0 ? (
            <div className="text-center py-12">
              <p className="transition-colors duration-300 text-theme-primary">
                {emptyMessage}
              </p>
            </div>
          ) : (
            <>
              {visibleEvents.map((event, index) => (
                <div 
                  key={index} 
                  className={cn(
                    "flex flex-col gap-6 md:gap-12 max-w-[1200px] w-full",
                    // Add fade-in animation for newly loaded events
                    isNewlyLoaded(index) && "animate-fade-in-up"
                  )}
                  style={{
                    // Stagger the animation delay for each newly loaded event
                    animationDelay: isNewlyLoaded(index) 
                      ? `${(index - previousVisibleCount) * 150}ms` 
                      : undefined
                  }}
                >
                  <EventItem event={event} onBandClick={onBandClick} />

                  {/* Divider between events and after last event */}
                  <div className="flex justify-center">
                    <div className="max-w-7xl w-full h-[1px] bg-theme-accent" />
                  </div>
                </div>
              ))}
              
              {/* See More / See Less buttons for past events */}
              {activeTab === 'past' && events.length > PAST_EVENTS_PAGE_SIZE && (
                <div className="flex justify-center pt-4">
                  {hasMorePastEvents ? (
                    <button
                      onClick={handleSeeMore}
                      className={cn(
                        "px-8 py-3",
                        "text-sm md:text-base font-medium uppercase tracking-wider",
                        "border-2 border-[#B29738]",
                        "transition-all duration-300",
                        "hover:bg-[#B29738]/20",
                        "text-theme-primary"
                      )}
                    >
                      See More
                    </button>
                  ) : showSeeLess ? (
                    <button
                      onClick={handleSeeLess}
                      className={cn(
                        "px-8 py-3",
                        "text-sm md:text-base font-medium uppercase tracking-wider",
                        "border-2 border-[#B29738]",
                        "transition-all duration-300",
                        "hover:bg-[#B29738]/20",
                        "text-theme-primary"
                      )}
                    >
                      See Less
                    </button>
                  ) : null}
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}

export default EventsList;
