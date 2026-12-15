import { randomUUID } from 'node:crypto';

/** URL-safe slug from a name, with a short random suffix for uniqueness. */
export function slugify(name: string): string {
  const base = name
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 100);
  const suffix = randomUUID().slice(0, 6);
  return base ? `${base}-${suffix}` : suffix;
}
