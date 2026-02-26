"use client";

import * as React from "react";
import DynamicSection from "@/components/dynamic-section";
import Testimonials from "@/components/Testimonials";
import ReserveOrOrder from "@/components/ReserveOrOrder";
import { CanvasEditorHandler } from "@/components/canvas-editor-handler";
import { hasContent } from "@/lib/content-utils";
import type { PageSection } from "@/lib/pages";

interface DynamicSectionsWithPollingProps {
  initialSections: PageSection[];
  businessSlug: string;
  pageSlug: string;
  isDraftMode: boolean;
  previewToken?: string;
  showCanvasHandler: boolean;
}

export function DynamicSectionsWithPolling({
  initialSections,
  businessSlug,
  pageSlug,
  isDraftMode,
  previewToken,
  showCanvasHandler,
}: DynamicSectionsWithPollingProps) {
  const [sections, setSections] = React.useState<PageSection[]>(initialSections);

  React.useEffect(() => {
    let mounted = true;

    const checkForUpdates = async () => {
      if (!mounted) return;
      try {
        const params = new URLSearchParams({
          businessSlug,
          pageSlug,
        });
        if (previewToken) params.set("token", previewToken);
        const response = await fetch(`/api/page-sections?${params.toString()}`, {
          method: "GET",
          headers: { "Content-Type": "application/json" },
          cache: "no-store",
        });

        if (!response.ok || !mounted) return;

        const { sections: fetchedSections } = await response.json();
        if (!mounted || !Array.isArray(fetchedSections)) return;

        const DYNAMIC_SECTION_KEYS = ["home_about", "home_menu", "home_events"];
        const editableFetched = fetchedSections.filter(
          (s: PageSection) => DYNAMIC_SECTION_KEYS.includes(s.key)
        );

        setSections((current) => {
          const hasNewSections = editableFetched.length !== current.length;
          const hasUpdatedSections = editableFetched.some((fetched: PageSection) => {
            const existing = current.find((p) => p.id === fetched.id);
            if (!existing) return true;
            return fetched.updated_at !== existing.updated_at;
          });

          if (hasNewSections || hasUpdatedSections) {
            return editableFetched;
          }
          return current;
        });
      } catch (error) {
        console.error("Error checking for section updates:", error);
      }
    };

    const timeoutId = setTimeout(() => {
      if (mounted) checkForUpdates();
    }, 1000);

    const intervalId = setInterval(() => {
      if (mounted) checkForUpdates();
    }, 5 * 60 * 1000);

    return () => {
      mounted = false;
      clearTimeout(timeoutId);
      clearInterval(intervalId);
    };
  }, [businessSlug, pageSlug, previewToken]);

  return (
    <>
      {sections.map((section) => {
        let content: Record<string, unknown>;
        if (isDraftMode) {
          content = hasContent(section.draft_content)
            ? (section.draft_content as Record<string, unknown>)
            : hasContent(section.published_content)
              ? (section.published_content as Record<string, unknown>)
              : {};
        } else {
          content = hasContent(section.published_content)
            ? (section.published_content as Record<string, unknown>)
            : hasContent(section.draft_content)
              ? (section.draft_content as Record<string, unknown>)
              : {};
        }

        return (
          <section
            key={section.id}
            data-section-key={section.key}
            data-section-id={section.id}
          >
            <DynamicSection component={section.component} content={content} />
          </section>
        );
      })}
      <Testimonials />
      <ReserveOrOrder />
      {showCanvasHandler && (
        <CanvasEditorHandler
          sections={sections.map((s) => ({ id: s.id, key: s.key }))}
        />
      )}
    </>
  );
}
