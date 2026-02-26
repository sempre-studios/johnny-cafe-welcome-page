import { cn } from "@/lib/utils";
import HomeHero from "@/components/HomeHero";
import HomeAbout from "@/components/HomeAbout";
import HomeMenu from "@/components/HomeMenu";
import HomeEvents from "@/components/HomeEvents";
import Testimonials from "@/components/Testimonials";
import ReserveOrOrder from "@/components/ReserveOrOrder";
import { DynamicSectionsWithPolling } from "@/components/DynamicSectionsWithPolling";
import { getPageBySlug, getPageSections } from "@/lib/pages";
import { validatePreviewToken } from "@/lib/preview";
import { getWeeklyEventsForBusiness, formatWeeklyEventDateUppercase } from "@/lib/events";
import { resolveBusinessSlug } from "@/lib/business-utils";

const DYNAMIC_SECTION_KEYS = ["home_about", "home_menu", "home_events"];

// Prevent caching so draft/published content always reflects latest from Supabase
export const dynamic = 'force-dynamic';

interface HomeProps {
  searchParams?: Promise<{ token?: string; page?: string; business?: string }>;
}

export default async function Home({ searchParams }: HomeProps = {}) {
  const params = searchParams ? await searchParams : {};
  const pageSlug = params.page || "home";
  const previewToken = params.token;
  const businessSlug = resolveBusinessSlug(
    params.business,
    process.env.NEXT_PUBLIC_ORG_SLUG || process.env.NEXT_PUBLIC_BUSINESS_SLUG,
    "johnny-gs-brunch"
  );

  // Try CMS path when we have page slug and business (e.g. from canvas iframe)
  const page = await getPageBySlug(businessSlug, pageSlug);

  if (!page) {
    // Fallback to static layout
    const dbEvents = await getWeeklyEventsForBusiness(businessSlug);
    const homeEvents = dbEvents
      .slice(0, 2)
      .map((event) => ({
        date:
          event.is_weekly && event.day_of_week !== undefined
            ? formatWeeklyEventDateUppercase(event.day_of_week, event.starts_at, event.ends_at)
            : "Date TBD",
        image: event.image_url,
      }));

    return (
      <main
        className={cn("min-h-screen", "transition-colors duration-300")}
        style={{ backgroundColor: "var(--theme-bg-primary)" }}
      >
        <HomeHero />
        <HomeAbout />
        <HomeMenu />
        <HomeEvents events={homeEvents} />
        <Testimonials />
        <ReserveOrOrder />
      </main>
    );
  }

  // Validate preview token
  let useDraft = false;
  if (previewToken) {
    const validation = await validatePreviewToken(previewToken, undefined, page.id);
    useDraft = validation.valid;
  }

  const { sections, useDraft: resolvedUseDraft } = await getPageSections(
    page.id,
    useDraft,
    previewToken
  );

  if (sections.length === 0) {
    // Fallback to static layout when no CMS sections
    const dbEvents = await getWeeklyEventsForBusiness(businessSlug);
    const homeEvents = dbEvents
      .slice(0, 2)
      .map((event) => ({
        date:
          event.is_weekly && event.day_of_week !== undefined
            ? formatWeeklyEventDateUppercase(event.day_of_week, event.starts_at, event.ends_at)
            : "Date TBD",
        image: event.image_url,
      }));

    return (
      <main
        className={cn("min-h-screen", "transition-colors duration-300")}
        style={{ backgroundColor: "var(--theme-bg-primary)" }}
      >
        <HomeHero />
        <HomeAbout />
        <HomeMenu />
        <HomeEvents events={homeEvents} />
        <Testimonials />
        <ReserveOrOrder />
      </main>
    );
  }

  const isDraftMode = resolvedUseDraft;
  const showCanvasHandler = !!previewToken;
  const editableSections = sections.filter((s) => DYNAMIC_SECTION_KEYS.includes(s.key));
  const heroSection = sections.find((s) => s.key === "home_hero") ?? null;

  return (
    <main
      className={cn("min-h-screen", "transition-colors duration-300")}
      style={{ backgroundColor: "var(--theme-bg-primary)" }}
    >
      <DynamicSectionsWithPolling
        initialSections={editableSections}
        initialHeroSection={heroSection}
        businessSlug={businessSlug}
        pageSlug={pageSlug}
        isDraftMode={isDraftMode}
        previewToken={previewToken}
        showCanvasHandler={showCanvasHandler}
      />
    </main>
  );
}
