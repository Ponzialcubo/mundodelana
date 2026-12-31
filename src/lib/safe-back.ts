/** Where to go after signing in: only pages of this site. */
export function safeBack(to: unknown): string {
  if (typeof to !== "string" || !/^\/(?![/\\])[\w\-/?=&#%.]*$/.test(to)) return "/cuenta";
  return to;
}
