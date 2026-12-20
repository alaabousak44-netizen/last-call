import { isValidImageSource } from './is-image-source.validator.js';

describe('isValidImageSource', () => {
  it('accepts valid http and https image URLs', () => {
    expect(
      isValidImageSource('https://images.unsplash.com/photo-1555507036-ab1f4038808a?w=1200'),
    ).toBe(true);
    expect(isValidImageSource('http://localhost:3000/uploads/croissant.jpg')).toBe(true);
  });

  it('accepts uploaded base64 data:image URIs', () => {
    const tinyPng =
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
    expect(isValidImageSource(tinyPng)).toBe(true);
  });

  it('rejects javascript URIs, unsupported protocols, and arbitrary text', () => {
    expect(isValidImageSource('javascript:alert(1)')).toBe(false);
    expect(isValidImageSource('ftp://example.com/a.jpg')).toBe(false);
    expect(isValidImageSource('not-an-image')).toBe(false);
    expect(isValidImageSource('data:text/html;base64,PHNjcmlwdD4=')).toBe(false);
    expect(isValidImageSource('')).toBe(false);
  });
});
