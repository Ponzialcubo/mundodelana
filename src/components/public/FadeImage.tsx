"use client";

import { useState } from "react";
import Image, { type ImageProps } from "next/image";

/**
 * next/image over a soft shimmer until the photo has loaded. The photo is never
 * hidden waiting for JavaScript: it paints as soon as it arrives.
 */
export function FadeImage({ className = "", ...props }: ImageProps) {
  const [loaded, setLoaded] = useState(false);
  return (
    <>
      {!loaded && <span aria-hidden="true" className="shimmer absolute inset-0" />}
      <Image quality={60} {...props} alt={props.alt} fetchPriority={props.priority ? "high" : undefined} onLoad={() => setLoaded(true)} className={className} />
    </>
  );
}
