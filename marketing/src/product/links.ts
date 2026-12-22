/**
 * One receipt's screen. The id is a query parameter, not a path segment,
 * because ids are created in the browser and the GitHub Pages build can only
 * serve paths that exist at build time.
 */
export const receiptHref = (id: string) => `/app/receipt?id=${encodeURIComponent(id)}`;
