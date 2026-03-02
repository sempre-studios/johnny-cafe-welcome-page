"use client";

import Image from "next/image";
import { useTheme } from "@/contexts/ThemeContext";
import { cn } from "@/lib/utils";
import { StarIcon } from "@/components/icons";

interface AboutOwnerSectionProps {
  content: Record<string, unknown>;
}

export function AboutOwnerSection({ content }: AboutOwnerSectionProps) {
  const { theme } = useTheme();

  const name = (content.name as string) || "";
  const role = (content.role as string) || "";
  const image = (content.image as string) || "";
  const rawDescription = content.description;
  const descriptionArray: string[] = Array.isArray(rawDescription)
    ? (rawDescription as string[])
    : typeof rawDescription === "string"
      ? rawDescription.split("\n\n").filter(Boolean)
      : [];

  return (
    <div className={cn("flex flex-col", "gap-6 md:gap-8", "w-full")}>
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-2">
          <p
            style={{
              fontFamily: "var(--font-good-times)",
              fontSize:
                "clamp(var(--font-size-3xl), 8vw, var(--font-size-6xl))",
              color:
                theme === "day"
                  ? "var(--theme-text-dark-green)"
                  : "var(--theme-text-light-cream)",
              lineHeight: "var(--line-height-normal)",
              fontWeight: "400",
              fontStyle: "normal",
              transition: "font-weight 0.3s ease",
            }}
            className="cursor-pointer"
          >
            {name}
          </p>
          <StarIcon
            className="w-6 h-6 md:w-8 md:h-8 flex-shrink-0"
            fill="#B29738"
          />
        </div>
        <p
          className={cn("text-sm md:text-base", "uppercase", "tracking-wider")}
          style={{
            fontFamily: "Arial, Helvetica, sans-serif",
            color:
              theme === "day"
                ? "var(--about-text)"
                : "var(--theme-text-light-cream)",
          }}
        >
          {role}
        </p>
      </div>

      <div
        className={cn(
          "flex flex-col md:flex-row",
          "gap-6 md:gap-8",
          "items-start"
        )}
      >
        <div
          data-section-component-key="image"
          className={cn(
            "relative",
            "w-full md:w-[400px]",
            "aspect-square md:aspect-auto",
            "md:h-[500px]",
            "flex-shrink-0",
            "overflow-hidden",
            "border-2 border-[#B29738]"
          )}
        >
          {image && (
            <Image
              src={image}
              alt={name}
              fill
              className="object-contain"
              unoptimized
            />
          )}
        </div>

        <div
          className={cn(
            "flex-1",
            "p-6 md:p-8",
            "border-2 border-[#B29738]",
            "h-[400px] md:h-[500px]",
            "overflow-y-auto"
          )}
        >
          <div className={cn("flex flex-col", "gap-4")}>
            {descriptionArray.map((paragraph, index) => (
              <p
                key={index}
                className={cn(
                  "text-base md:text-lg",
                  "font-normal",
                  "leading-relaxed",
                  "text-left"
                )}
                style={{
                  fontFamily: "Arial, Helvetica, sans-serif",
                  color: "var(--theme-text-body)",
                }}
              >
                {paragraph}
              </p>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
