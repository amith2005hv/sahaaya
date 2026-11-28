"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { PhotoMap, PhotoSlot } from "@/lib/photos";

const PhotoContext = createContext<PhotoMap>({});

export function PhotoProvider({ photos, children }: { photos: PhotoMap; children: ReactNode }) {
  return <PhotoContext.Provider value={photos}>{children}</PhotoContext.Provider>;
}

/** Shows the real photo for a slot if one was added to public/images, else the drawing. */
export function Photo({
  slot,
  fallback,
  className,
}: {
  slot: PhotoSlot;
  fallback: ReactNode;
  className?: string;
}) {
  const src = useContext(PhotoContext)[slot];
  if (!src) return <>{fallback}</>;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt="" loading="lazy" className={`object-cover ${className ?? ""}`} />
  );
}
