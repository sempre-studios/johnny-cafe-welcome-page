"use client";

import { useTheme } from "@/contexts/ThemeContext";
import { StarIcon, CalendarIcon, LocationIcon, PhoneIcon } from "@/components/icons";
import Image from "next/image";
import { cn } from "@/lib/utils";
import { useState, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { resolveBusinessSlug } from "@/lib/business-utils";
import { selectSectionContent } from "@/lib/content-utils";
import type { PageSection } from "@/lib/pages";
import content from "@/data/content.json";

export default function ContactPage() {
  const { theme } = useTheme();
  const searchParams = useSearchParams();
  const [schedule, setSchedule] = useState<Record<string, string>>(
    content.banner as Record<string, string>
  );

  useEffect(() => {
    const token = searchParams?.get("token");
    const business = searchParams?.get("business") || undefined;
    const businessSlug = resolveBusinessSlug(
      business,
      process.env.NEXT_PUBLIC_ORG_SLUG || process.env.NEXT_PUBLIC_BUSINESS_SLUG,
      "johnny-gs-brunch"
    );

    fetch(
      `/api/page-sections?businessSlug=${encodeURIComponent(businessSlug)}&pageSlug=home${
        token ? `&token=${encodeURIComponent(token)}` : ""
      }`,
      { cache: "no-store" }
    )
      .then((res) => res.json())
      .then(({ sections }) => {
        const found: PageSection | undefined = sections?.find(
          (s: PageSection) => s.key === "nav_banner"
        );
        if (found) {
          const cms = selectSectionContent(found, !!token) as Record<string, unknown>;
          const overrides: Record<string, string> = {};
          for (const [key, value] of Object.entries(cms)) {
            if (typeof value === "string") {
              overrides[key] = value;
            }
          }
          setSchedule((prev) => ({ ...prev, ...overrides }));
        }
      })
      .catch((err) => console.error("Error fetching nav_banner:", err));
  }, [searchParams]);

  return (
    <main className="relative min-h-screen bg-theme-primary transition-colors duration-300">
      <div className="absolute inset-0 z-0 overflow-hidden">
        <div
          className={cn(
            "grid grid-cols-2 md:grid-cols-3 grid-rows-2 gap-0",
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
          theme === "day" ? "overlay-day" : "overlay-night"
        )}
      />

      <div className="relative z-20 flex flex-col md:flex-row w-full">
        {/* Left Side - Contact Information */}
        <div className="w-full md:w-1/2 px-4 md:px-8 py-12 md:py-20">
          <div className="max-w-[600px] mx-auto md:ml-auto md:mr-8 flex flex-col gap-8">
            {/* Header with Star Below */}
            <div className="flex flex-col gap-4">
              <h1 className="section-heading">
                Dine in today!
              </h1>
              <StarIcon
                className="w-12 h-12 flex-shrink-0"
                fill="var(--theme-accent)"
              />
            </div>

            {/* Opening Hours */}
            <div className="flex flex-col gap-4">
              <div className="flex items-start gap-3">
                <CalendarIcon className="w-6 h-6 flex-shrink-0 mt-1" />
                <div className="flex flex-col gap-2">
                  <h2 className="footer-days transition-colors duration-300">
                    {schedule.brunchDays}
                  </h2>
                  <div className="flex flex-col gap-1 transition-colors duration-300">
                    <div className="flex items-center gap-2">
                      <span className="footer-contact">
                        BRUNCH
                      </span>
                      <span className="footer-meal-time">
                        {schedule.brunch}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="footer-contact">
                        DINNER
                      </span>
                      <span className="footer-meal-time">
                        {schedule.dinnerDays}: {schedule.dinner}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="footer-contact">
                        LIVE JAZZ
                      </span>
                      <span className="footer-meal-time">
                        {schedule.jazzDays}: {schedule.jazz}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Address */}
            <div className="flex items-start gap-3">
              <LocationIcon className="w-6 h-6 flex-shrink-0 mt-1" />
              <a
                href="https://www.google.com/maps/search/?api=1&query=478+Parliament+St,+Toronto,+ON+M5A+2L3"
                target="_blank"
                rel="noopener noreferrer"
                className="footer-contact transition-colors duration-300 hover:opacity-70"
              >
                478 PARLIAMENT ST, TORONTO, ON M5A 2L3
              </a>
            </div>

            {/* Phone */}
            <div className="flex items-start gap-3">
              <PhoneIcon className="w-6 h-6 flex-shrink-0 mt-1" />
              <a
                href="tel:+16473683877"
                className="footer-contact transition-colors duration-300 hover:opacity-70"
              >
                647-368-3877
              </a>
            </div>

            {/* Reservations Button */}
            <div className="mt-4">
              <a
                href="/reservations"
                className={cn(
                  "btn-reservation",
                  "inline-flex items-center gap-2"
                )}
              >
                RESERVATIONS
                <Image
                  src="/right-arrow-vector.svg"
                  alt="Right arrow"
                  width={20}
                  height={20}
                  className="btn-reservation-arrow w-5 h-5"
                />
              </a>
            </div>
          </div>
        </div>

        <div className="w-full md:w-1/2 h-[400px] md:h-screen md:sticky md:top-0">
          <div className="w-full h-full overflow-hidden relative">
            <Image
              src="/map-vector.svg"
              alt="Restaurant location map"
              fill
              className="object-contain"
              priority
              sizes="(max-width: 768px) 100vw, 50vw"
            />
          </div>
        </div>
      </div>
    </main>
  );
}
