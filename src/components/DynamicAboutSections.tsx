"use client";

import * as React from "react";
import DynamicSection from "@/components/dynamic-section";
import { CanvasEditorHandler } from "@/components/canvas-editor-handler";
import { hasContent } from "@/lib/content-utils";
import type { PageSection } from "@/lib/pages";

const ABOUT_DYNAMIC_KEYS = ["about_owner_1", "about_owner_2"];

function resolveContent(
  section: PageSection,
  isDraftMode: boolean
): Record<string, unknown> {
  if (isDraftMode) {
    return hasContent(section.draft_content)
      ? (section.draft_content as Record<string, unknown>)
      : hasContent(section.published_content)
        ? (section.published_content as Record<string, unknown>)
        : {};
  }
  return hasContent(section.published_content)
    ? (section.published_content as Record<string, unknown>)
    : hasContent(section.draft_content)
      ? (section.draft_content as Record<string, unknown>)
      : {};
}

interface DynamicAboutSectionsProps {
  initialSections: PageSection[];
  businessSlug: string;
  pageSlug: string;
  isDraftMode: boolean;
  previewToken?: string;
  showCanvasHandler: boolean;
}

export function DynamicAboutSections({
  initialSections,
  businessSlug,
  pageSlug,
  isDraftMode,
  previewToken,
  showCanvasHandler,
}: DynamicAboutSectionsProps) {
  const [sections, setSections] =
    React.useState<PageSection[]>(initialSections);

  React.useEffect(() => {
    let mounted = true;

    const checkForUpdates = async () => {
      if (!mounted) return;
      try {
        const params = new URLSearchParams({ businessSlug, pageSlug });
        if (previewToken) params.set("token", previewToken);
        const response = await fetch(
          `/api/page-sections?${params.toString()}`,
          {
            method: "GET",
            headers: { "Content-Type": "application/json" },
            cache: "no-store",
          }
        );

        if (!response.ok || !mounted) return;

        const { sections: fetchedSections } = await response.json();
        if (!mounted || !Array.isArray(fetchedSections)) return;

        const filtered = fetchedSections.filter((s: PageSection) =>
          ABOUT_DYNAMIC_KEYS.includes(s.key)
        );

        setSections((current) => {
          const changed = filtered.some((fetched: PageSection) => {
            const existing = current.find((p) => p.id === fetched.id);
            return !existing || fetched.updated_at !== existing.updated_at;
          });
          return changed || filtered.length !== current.length
            ? filtered
            : current;
        });
      } catch (error) {
        console.error("Error checking for about section updates:", error);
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
        const content = resolveContent(section, isDraftMode);
        return (
          <div
            key={section.id}
            data-section-key={section.key}
            data-section-id={section.id}
          >
            <DynamicSection component={section.component} content={content} />
          </div>
        );
      })}
      {showCanvasHandler && (
        <CanvasEditorHandler
          sections={sections.map((s) => ({ id: s.id, key: s.key }))}
        />
      )}
    </>
  );
}
