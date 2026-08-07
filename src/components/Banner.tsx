"use client";

import { useState, useEffect } from "react";
import { useTheme } from "@/contexts/ThemeContext";
import { useBannerAnimation } from "@/lib/animations/useBannerAnimation";
import { useSearchParams } from "next/navigation";
import { cn } from "@/lib/utils";
import { resolveBusinessSlug } from "@/lib/business-utils";
import { selectSectionContent } from "@/lib/content-utils";
import type { PageSection } from "@/lib/pages";
import content from "@/data/content.json";

interface BannerProps {
  bannerData?: Record<string, unknown>;
}

export default function Banner({ bannerData }: BannerProps) {
  const { theme } = useTheme();
  const [isDesktop, setIsDesktop] = useState(false);
  const [isMounted, setIsMounted] = useState(false);
  const [liveData, setLiveData] = useState<Record<string, unknown> | undefined>(bannerData);
  const searchParams = useSearchParams();
  const containerRef = useBannerAnimation(isDesktop);

  useEffect(() => {
    setLiveData(bannerData);
  }, [bannerData]);

  useEffect(() => {
    const token = searchParams?.get("token");
    if (!token) return;

    const business = searchParams?.get("business") || undefined;
    const businessSlug = resolveBusinessSlug(
      business,
      process.env.NEXT_PUBLIC_ORG_SLUG || process.env.NEXT_PUBLIC_BUSINESS_SLUG,
      "johnny-gs-brunch"
    );

    fetch(
      `/api/page-sections?businessSlug=${encodeURIComponent(businessSlug)}&pageSlug=home&token=${encodeURIComponent(token)}`,
      { cache: "no-store" }
    )
      .then((res) => res.json())
      .then(({ sections }) => {
        const found: PageSection | undefined = sections?.find(
          (s: PageSection) => s.key === "nav_banner"
        );
        if (found) {
          setLiveData(selectSectionContent(found, true));
        }
      })
      .catch((err) => console.error("Error fetching nav_banner:", err));
  }, [searchParams]);

  useEffect(() => {
    setIsMounted(true);
    const checkScreenSize = () => {
      setIsDesktop(window.innerWidth >= 1024);
    };

    checkScreenSize();

    window.addEventListener("resize", checkScreenSize);
    return () => window.removeEventListener("resize", checkScreenSize);
  }, []);

  const fallback = content.banner;
  const current = liveData || {};
  const brunch =
    typeof current.brunch === "string" ? current.brunch : fallback.brunch;
  const dinner =
    typeof current.dinner === "string" ? current.dinner : fallback.dinner;
  const jazz =
    typeof current.jazz === "string" ? current.jazz : fallback.jazz;

  if (!isMounted) {
    return (
      <div 
        className={cn(
          "w-full py-2 px-4 flex items-center justify-center transition-colors duration-300 border-b border-white/10",
          theme === "day" ? "bg-nav-day" : "bg-nav-night"
        )}
        style={{ minHeight: "36px" }}
      />
    );
  }

  return (
    <div 
      className={cn(
        "w-full py-2 px-4 flex items-center justify-center transition-colors duration-300 border-b border-white/10",
        theme === "day" ? "bg-nav-day" : "bg-nav-night"
      )}
    >
      <div 
        ref={isDesktop ? containerRef : null}
        className="hidden lg:flex items-center justify-center gap-4 text-center"
        data-animate="nav-banner"
      >
        <span className="flex items-baseline gap-2">
          <span className="footer-meal-label" style={{ fontSize: '24px' }}>
            Brunch
          </span>
          <span aria-hidden className="opacity-80" style={{ fontSize: '24px', lineHeight: 1 }}>
            ·
          </span>
          <span className="footer-meal-time">
            {brunch}
          </span>
        </span>
        <span className="banner-separator">
          |
        </span>
        <span className="flex items-baseline gap-2">
          <span className="footer-meal-label" style={{ fontSize: '24px' }}>
            Dinner
          </span>
          <span aria-hidden className="opacity-80" style={{ fontSize: '24px', lineHeight: 1 }}>
            ·
          </span>
          <span className="footer-meal-time">
            {dinner}
          </span>
        </span>
        <span className="banner-separator">
          |
        </span>
        <span className="flex items-baseline gap-2">
          <span className="footer-meal-label" style={{ fontSize: '24px' }}>
            Live Jazz
          </span>
          <span aria-hidden className="opacity-80" style={{ fontSize: '24px', lineHeight: 1 }}>
            ·
          </span>
          <span className="footer-meal-time">
            {jazz}
          </span>
        </span>
      </div>

      <div
        ref={!isDesktop ? containerRef : null}
        className="lg:hidden relative w-full text-center min-h-[28px]"
        data-animate="nav-banner"
      >
        <div
          data-banner-section
          className="absolute inset-0 flex items-center justify-center gap-2"
        >
          <span className="footer-meal-label" style={{ fontSize: '20px' }}>
            Brunch
          </span>
          <span aria-hidden className="opacity-80" style={{ fontSize: '20px', lineHeight: 1 }}>
            ·
          </span>
          <span className="footer-meal-time" style={{ fontSize: '12px' }}>
            {brunch}
          </span>
        </div>
        <div
          data-banner-section
          className="absolute inset-0 flex items-center justify-center gap-2"
        >
          <span className="footer-meal-label" style={{ fontSize: '20px' }}>
            Dinner
          </span>
          <span aria-hidden className="opacity-80" style={{ fontSize: '20px', lineHeight: 1 }}>
            ·
          </span>
          <span className="footer-meal-time" style={{ fontSize: '12px' }}>
            {dinner}
          </span>
        </div>
        <div
          data-banner-section
          className="absolute inset-0 flex items-center justify-center gap-2"
        >
          <span className="footer-meal-label" style={{ fontSize: '20px' }}>
            Live Jazz
          </span>
          <span aria-hidden className="opacity-80" style={{ fontSize: '20px', lineHeight: 1 }}>
            ·
          </span>
          <span className="footer-meal-time" style={{ fontSize: '12px' }}>
            {jazz}
          </span>
        </div>
      </div>
    </div>
  );
}

