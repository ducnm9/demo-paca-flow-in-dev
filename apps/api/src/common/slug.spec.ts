import { describe, expect, it } from 'vitest';
import { slugify } from './slug';

describe('slugify', () => {
  it('lowercases, strips accents and joins words with dashes', () => {
    expect(slugify('Công Ty Ánh Dương')).toMatch(/^cong-ty-anh-duong-[0-9a-f]{6}$/);
  });

  it('collapses punctuation and trims dashes', () => {
    expect(slugify('  --Hello,   World!!  ')).toMatch(/^hello-world-[0-9a-f]{6}$/);
  });

  it('falls back to the random suffix alone when nothing is left', () => {
    expect(slugify('!!!')).toMatch(/^[0-9a-f]{6}$/);
  });

  it('adds a random suffix so equal names do not collide', () => {
    expect(slugify('Same Name')).not.toBe(slugify('Same Name'));
  });

  it('caps the readable part at 100 characters', () => {
    const slug = slugify('a'.repeat(300));
    expect(slug.length).toBeLessThanOrEqual(100 + 1 + 6);
  });
});
