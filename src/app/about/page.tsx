import { cn } from "@/lib/utils";
import AboutHeroSection from "@/components/about/AboutHeroSection";
import AboutContentSection from "@/components/about/AboutContentSection";
import { DynamicAboutSections } from "@/components/DynamicAboutSections";
import { getPageBySlug, getPageSections } from "@/lib/pages";
import { validatePreviewToken } from "@/lib/preview";
import { resolveBusinessSlug } from "@/lib/business-utils";
import type { Metadata } from "next";

export const dynamic = "force-dynamic";

const ABOUT_DYNAMIC_KEYS = ["about_owner_1", "about_owner_2"];

export const metadata: Metadata = {
  title: "About Johnny G's | Cabbagetown Restaurant & Jazz Venue Since 1975",
  description: "Discover the story behind Johnny G's, Toronto's beloved Cabbagetown restaurant and East End jazz venue. Established in 1975, now featuring live jazz nights, exceptional dining, and a commitment to community.",
  keywords: [
    "Johnny G's history",
    "Cabbagetown restaurant",
    "Toronto jazz venue",
    "East End jazz",
    "restaurant Toronto",
    "live music Toronto",
  ],
  openGraph: {
    title: "About Johnny G's | Cabbagetown Restaurant & Jazz Venue",
    description: "Discover the story behind Johnny G's, Toronto's beloved Cabbagetown restaurant and East End jazz venue since 1975.",
    url: "https://johnnygsrestaurant.ca/about",
  },
  alternates: {
    canonical: "/about",
  },
};

interface AboutProps {
  searchParams?: Promise<{ token?: string; page?: string; business?: string }>;
}

export default async function About({ searchParams }: AboutProps = {}) {
  const params = searchParams ? await searchParams : {};
  const pageSlug = params.page || "about";
  const previewToken = params.token;
  const businessSlug = resolveBusinessSlug(
    params.business,
    process.env.NEXT_PUBLIC_ORG_SLUG || process.env.NEXT_PUBLIC_BUSINESS_SLUG,
    "johnny-gs-brunch"
  );

  const page = await getPageBySlug(businessSlug, pageSlug);

  if (!page) {
    return (
      <main
        className={cn("min-h-screen", "transition-colors duration-300")}
        style={{ backgroundColor: "var(--theme-bg-primary)" }}
      >
        <AboutHeroSection />
        <AboutContentSection />
      </main>
    );
  }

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

  const ownerSections = sections.filter((s) =>
    ABOUT_DYNAMIC_KEYS.includes(s.key)
  );

  if (ownerSections.length === 0) {
    return (
      <main
        className={cn("min-h-screen", "transition-colors duration-300")}
        style={{ backgroundColor: "var(--theme-bg-primary)" }}
      >
        <AboutHeroSection />
        <AboutContentSection />
      </main>
    );
  }

  const isDraftMode = resolvedUseDraft;
  const showCanvasHandler = !!previewToken;

  return (
    <main
      className={cn("min-h-screen", "transition-colors duration-300")}
      style={{ backgroundColor: "var(--theme-bg-primary)" }}
    >
      <AboutHeroSection />
      <AboutContentSection ownerSections={ownerSections} isDraftMode={isDraftMode}>
        <DynamicAboutSections
          initialSections={ownerSections}
          businessSlug={businessSlug}
          pageSlug={pageSlug}
          isDraftMode={isDraftMode}
          previewToken={previewToken}
          showCanvasHandler={showCanvasHandler}
        />
      </AboutContentSection>
    </main>
  );
}
