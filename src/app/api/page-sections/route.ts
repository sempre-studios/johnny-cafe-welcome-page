import { NextRequest, NextResponse } from "next/server";
import { getPageBySlug, getPageSections } from "@/lib/pages";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const businessSlug =
      searchParams.get("businessSlug") ||
      process.env.NEXT_PUBLIC_ORG_SLUG ||
      process.env.NEXT_PUBLIC_BUSINESS_SLUG ||
      "johnny-gs-brunch";
    const pageSlug = searchParams.get("pageSlug") || "home";
    const token = searchParams.get("token") || undefined;

    const page = await getPageBySlug(businessSlug, pageSlug);
    if (!page) {
      return NextResponse.json(
        { sections: [], useDraft: false },
        {
          status: 200,
          headers: { "Cache-Control": "no-store, no-cache" },
        }
      );
    }

    const useDraft = !!token;
    const { sections, useDraft: resolvedUseDraft } = await getPageSections(
      page.id,
      useDraft,
      token
    );

    return NextResponse.json(
      { sections, useDraft: resolvedUseDraft },
      {
        headers: { "Cache-Control": "no-store, no-cache" },
      }
    );
  } catch (error) {
    console.error("Error in GET /api/page-sections:", error);
    return NextResponse.json(
      { sections: [], useDraft: false },
      {
        status: 200,
        headers: { "Cache-Control": "no-store, no-cache" },
      }
    );
  }
}
