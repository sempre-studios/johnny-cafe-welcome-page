"use client";

import Image from "next/image";
import { useTheme } from "@/contexts/ThemeContext";
import { cn } from "@/lib/utils";
import { StarIcon, UsersIcon, ClockIcon } from "./icons";

export default function PrivateEventsNotice() {
  const { theme } = useTheme();

  return (
    <section
      className={cn(
        "relative",
        "w-full h-auto",
        "transition-colors duration-300",
        "bg-about-section"
      )}
    >
      {/* Background Image - 6 tiles grid (3x2) with overlap */}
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
        className={cn(
          "relative z-20",
          "h-full w-full",
          "px-4 md:px-8 py-8 md:py-12"
        )}
      >
        <div className={cn(
          "flex flex-col items-center",
          "w-full max-w-[1200px]",
          "mx-auto",
          "text-center"
        )}>
          <h2 className="section-heading mb-4">
            Private Events & Booking
          </h2>
          
          <p className="text-about mb-8 md:mb-12 max-w-[900px]">
            Host your special occasion in the intimate ambiance of Johnny G's. Perfect for corporate events, celebrations, and private performances.
          </p>

          {/* Three Features */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 md:gap-12 w-full max-w-[1000px] mb-12">
            {/* Intimate Gatherings */}
            <div className="flex flex-col items-center gap-4">
              <div className="private-events-icon-circle">
                <UsersIcon className="private-events-icon" />
              </div>
              <h3 className="private-events-feature-title">
                INTIMATE GATHERINGS
              </h3>
              <p className="text-about">
                Perfect for groups of 30-100 guests
              </p>
            </div>

            {/* Live Entertainment */}
            <div className="flex flex-col items-center gap-4">
              <div className="private-events-icon-circle">
                <StarIcon className="w-12 h-12" />
              </div>
              <h3 className="private-events-feature-title">
                LIVE MUSIC
              </h3>
              <p className="text-about">
                Custom music performances available
              </p>
            </div>

            {/* Flexible Timing */}
            <div className="flex flex-col items-center gap-4">
              <div className="private-events-icon-circle">
                <ClockIcon className="private-events-icon" />
              </div>
              <h3 className="private-events-feature-title">
                FLEXIBLE TIMING
              </h3>
              <p className="text-about">
                Daytime and evening availability
              </p>
            </div>
          </div>

          {/* Make Inquiry Button */}
                <a
                  href="mailto:johnnygs478@gmail.com"
                  className={cn(
                    "btn-reservation",
              "flex items-center gap-2"
                  )}
                >
                  Make Inquiry
                  <Image
                    src="/right-arrow-vector.svg"
                    alt="Right arrow"
                    width={20}
                    height={20}
                    className={cn(
                      "btn-reservation-arrow",
                      "w-5 h-5"
                    )}
                  />
                </a>
        </div>
      </div>
    </section>
  );
}
