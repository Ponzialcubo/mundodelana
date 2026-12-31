/** Sizes the shop asks for: cards and the product gallery on phones (see scripts/warm-images.sh). */
const SIZES = [[384, 60], [640, 60], [640, 70], [828, 70]];

/** Prepares the light versions of a photo just uploaded, so its first visitor does not wait. Never throws. */
export async function warmImage(url: string) {
  for (const [w, q] of SIZES) {
    await fetch(`http://127.0.0.1:${process.env.PORT || 3000}/_next/image?url=${encodeURIComponent(url)}&w=${w}&q=${q}`, { headers: { Accept: "image/webp" } })
      .then((r) => r.arrayBuffer())
      .catch(() => null);
  }
}
