"use client";

import { useState, useEffect } from "react";
import Image from "next/image";
import { useTheme } from "@/contexts/ThemeContext";
import { cn } from "@/lib/utils";
import { StarIcon } from "@/components/icons";
import Link from "next/link";
import { supabase } from "@/lib/supabase-client";
import { resolveBusinessSlug } from "@/lib/business-utils";
import { useScrollReveal } from "@/lib/animations/hooks";
import content from "@/data/content.json";

const DEFAULT_CONTENT = `Join us every Thursday through Saturday for an evening that feeds both your appetite and your soul. Experience Toronto's best East End jazz as Johnny G's transforms into an intimate Cabbagetown jazz venue where talented local musicians set the perfect backdrop for an unforgettable dining experience.

Johnny G's is located in Toronto's vibrant East End, proud to be Cabbagetown's premier destination for live jazz and exceptional dining.`;

interface HomeEventsSectionProps {
  content?: {
    title?: string;
    content?: string;
    description?: string;
    subtitle?: string;
    upcomingEvents?: Array<{ image?: string; date?: string }>;
  };
}

export function HomeEventsSection({ content: cmsContent }: HomeEventsSectionProps = {}) {
  const { theme } = useTheme();
  const [events, setEvents] = useState<Array<{ date: string; image?: string }>>(
    cmsContent?.upcomingEvents?.map((e) => ({ date: e.date || "", image: e.image })) ?? content.events.upcomingEvents
  );
  const [businessId, setBusinessId] = useState<string | null>(null);
  const contentRef = useScrollReveal();

  const title = cmsContent?.title ?? content.events.title;
  const rawContent =
    cmsContent?.content ??
    (cmsContent?.description
      ? [cmsContent.description, cmsContent.subtitle].filter(Boolean).join("\n\n")
      : DEFAULT_CONTENT);
  const paragraphs = rawContent
    .split(/\n\n+/)
    .map((p) => p.trim())
    .filter(Boolean);

  useEffect(() => {
    const fetchBusinessId = async () => {
      const businessSlug = resolveBusinessSlug(
        undefined,
        process.env.NEXT_PUBLIC_ORG_SLUG || process.env.NEXT_PUBLIC_BUSINESS_SLUG,
        "johnny-gs-brunch"
      );
      const { data: businesses, error } = await supabase
        .from("businesses")
        .select("id")
        .eq("slug", businessSlug)
        .limit(1)
        .single();
      if (!error && businesses) setBusinessId(businesses.id);
    };
    fetchBusinessId();
  }, []);

  useEffect(() => {
    if (!businessId) return;

    const fetchEvents = async () => {
      try {
        const businessSlug = resolveBusinessSlug(
          undefined,
          process.env.NEXT_PUBLIC_ORG_SLUG || process.env.NEXT_PUBLIC_BUSINESS_SLUG,
          "johnny-gs-brunch"
        );
        const response = await fetch(
          `/api/events?businessSlug=${encodeURIComponent(businessSlug)}&type=weekly`
        );
        if (!response.ok) throw new Error("Failed to fetch events");
        const data = await response.json();
        const latestEvents = (data.events || []).slice(0, 2).map(
          (event: { date: string; image?: string }) => ({
            date: event.date,
            image: event.image,
          })
        );
        if (latestEvents.length > 0) setEvents(latestEvents);
      } catch (error) {
        console.error("Error fetching events:", error);
      }
    };

    fetchEvents();

    const channel = supabase
      .channel("home-events-changes")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "events",
          filter: `org_id=eq.${businessId}`,
        },
        async () => {
          const businessSlug = resolveBusinessSlug(
            undefined,
            process.env.NEXT_PUBLIC_ORG_SLUG || process.env.NEXT_PUBLIC_BUSINESS_SLUG,
            "johnny-gs-brunch"
          );
          try {
            const response = await fetch(
              `/api/events?businessSlug=${encodeURIComponent(businessSlug)}&type=weekly&format=uppercase`
            );
            if (response.ok) {
              const data = await response.json();
              const latestEvents = (data.events || []).slice(0, 2).map(
                (event: { date: string; image?: string }) => ({
                  date: event.date,
                  image: event.image,
                })
              );
              if (latestEvents.length > 0) setEvents(latestEvents);
            }
          } catch (err) {
            console.error("Error refetching events:", err);
          }
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [businessId]);

  const displayEvents =
    events && events.length > 0 ? events : (cmsContent?.upcomingEvents ?? content.events.upcomingEvents);

  return (
    <section
      className={cn(
        "relative",
        "w-full h-auto min-h-[668px]",
        "transition-colors duration-300",
        "bg-about-section"
      )}
    >
      {/* Background Image */}
      <div className="absolute inset-0 z-0 overflow-hidden">
        <div
          className={cn(
            "grid grid-cols-3 grid-rows-2 gap-0",
            "w-[calc(100%+6px)] h-[calc(100%+4px)]",
            "-ml-[3px] -mt-[2px]"
          )}
        >
          {[...Array(6)].map((_, i) => (
            <div
              key={i}
              className={cn(
                "bg-[url('/assets/imgs/bg.png')]",
                "bg-center bg-[length:calc(100%+2px)_calc(100%+2px)]",
                "-m-px"
              )}
            />
          ))}
        </div>
      </div>

      {/* Theme Overlay */}
      <div
        className={cn(
          "absolute inset-0 z-10",
          "transition-colors duration-300",
          theme === "day" ? "overlay-about-day" : "overlay-about-night"
        )}
      />

      {/* Content */}
      <div
        ref={contentRef}
        className={cn(
          "relative z-20",
          "h-full w-full",
          "px-4 md:px-8 py-8 md:py-12"
        )}
        data-animate="section"
      >
        <div
          className={cn(
            "flex flex-col md:flex-row",
            "h-full w-full max-w-[1200px]",
            "mx-auto gap-6 md:gap-12"
          )}
        >
          <div
            className={cn(
              "flex flex-col",
              "gap-4 md:gap-6",
              "w-full md:w-[60%]",
              "order-1"
            )}
          >
            <h2 className="section-heading" data-section-component-key="title">
              {title}
            </h2>

            <div data-section-component-key="content" className="flex flex-col gap-4">
              {paragraphs.map((paragraph, index) => (
                <p key={index} className="text-about">
                  {paragraph}
                </p>
              ))}
            </div>

            {displayEvents.length > 0 && (
              <div className="flex flex-col sm:flex-row gap-4 md:gap-6 mt-4">
                {displayEvents.slice(0, 2).map((event, index) => {
                  const dateTimeParts = (event.date || "").split("·").map((s) => s.trim());
                  const datePart = dateTimeParts[0] || event.date || "";
                  const timePart = dateTimeParts[1] || "";

                  return (
                    <div key={index} className="flex flex-col gap-3 flex-1">
                      <div className="relative w-full aspect-[284/324] overflow-hidden rounded-lg border-2 border-[#B29738]">
                        {event.image ? (
                          <Image
                            src={event.image}
                            alt={`Toronto jazz night at Johnny G's - ${event.date}`}
                            fill
                            className="object-cover"
                            unoptimized
                          />
                        ) : (
                          <div className="w-full h-full bg-muted flex items-center justify-center">
                            <span className="text-muted-foreground text-sm">No image</span>
                          </div>
                        )}
                      </div>
                      <div className="flex items-start gap-3">
                        <StarIcon className="flex-shrink-0 mt-1" />
                        <div className="flex flex-col">
                          <span className="text-about">{datePart}</span>
                          {timePart && <span className="text-about">{timePart}</span>}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="flex justify-start mt-4">
              <Link href="/events" className={cn("btn-reservation", "flex items-center gap-2")}>
                See All Events
                <Image
                  src="/right-arrow-vector.svg"
                  alt="Right arrow"
                  width={20}
                  height={20}
                  className={cn("btn-reservation-arrow", "w-5 h-5")}
                />
              </Link>
            </div>
          </div>

          <div
            className={cn(
              "hidden md:flex items-center justify-center",
              "md:w-[40%]",
              "order-2",
              "md:absolute md:right-0 md:bottom-0 md:top-[-80px] md:h-auto"
            )}
          >
            <div className="relative w-full h-full flex items-end md:items-stretch">
              <Image
                src="/assets/imgs/home-events.svg"
                alt="Live jazz nights at Johnny G's"
                width={700}
                height={700}
                className="w-full h-full object-contain object-bottom"
                unoptimized
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
