"use client";

import React, { useState } from "react";
import Image from "next/image";
import { cn } from "@/lib/utils";

export interface DeveloperAvatarProps {
  username: string;
  name?: string | null;
  avatarUrl?: string | null;
  size: number;
  className?: string;
  sizes?: string;
}

function getInitials(name?: string | null, username?: string): string {
  const source = (name || username || "?").trim();
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

export function DeveloperAvatar({
  username,
  name,
  avatarUrl,
  size,
  className,
  sizes,
}: DeveloperAvatarProps) {
  const safeUsername = username || "developer";
  const resolvedSrc =
    avatarUrl?.trim() || `https://github.com/${encodeURIComponent(safeUsername)}.png`;
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  if (failedSrc === resolvedSrc) {
    return (
      <div
        role="img"
        aria-label={safeUsername}
        data-testid={`avatar-fallback-${safeUsername}`}
        className={cn(
          "flex items-center justify-center bg-gradient-to-br from-primary/30 to-indigo-500/20 text-xs font-bold text-white select-none",
          className,
        )}
      >
        {getInitials(name, safeUsername)}
      </div>
    );
  }

  return (
    <Image
      src={resolvedSrc}
      alt={safeUsername}
      width={size}
      height={size}
      sizes={sizes || `${size}px`}
      onError={() => setFailedSrc(resolvedSrc)}
      className={cn("object-cover", className)}
    />
  );
}
