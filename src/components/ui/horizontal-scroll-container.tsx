"use client";

import React from "react";
import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";

export interface HorizontalScrollContainerProps {
  children: React.ReactNode;
  ariaLabel: string;
  hintText?: string;
  className?: string;
  scrollClassName?: string;
}

export function HorizontalScrollContainer({
  children,
  ariaLabel,
  hintText = "Scroll horizontally to view full chart",
  className,
  scrollClassName,
}: HorizontalScrollContainerProps) {
  return (
    <div className={cn("relative w-full max-w-full", className)}>
      <div
        aria-hidden="true"
        data-testid="horizontal-scroll-hint"
        className="mb-1.5 flex items-center justify-end gap-1 text-[11px] font-medium text-muted-foreground sm:hidden"
      >
        <span>{hintText}</span>
        <ArrowRight className="h-3 w-3 shrink-0" />
      </div>
      <div className="relative w-full max-w-full overflow-hidden">
        <div
          role="region"
          aria-label={ariaLabel}
          tabIndex={0}
          className={cn(
            "w-full max-w-full overflow-x-auto overscroll-x-contain pb-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50",
            scrollClassName,
          )}
        >
          {children}
        </div>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 w-6 bg-gradient-to-l from-background/70 to-transparent sm:hidden"
        />
      </div>
    </div>
  );
}
