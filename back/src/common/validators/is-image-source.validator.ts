import { registerDecorator, type ValidationOptions } from 'class-validator';

const DATA_IMAGE_REGEX =
  /^data:image\/(jpeg|jpg|png|webp|gif|avif);base64,[A-Za-z0-9+/]+={0,2}$/;

const MAX_URL_LENGTH = 2048;
const MAX_DATA_URI_LENGTH = 2_500_000;

export function isValidImageSource(value: unknown): boolean {
  if (typeof value !== 'string') {
    return false;
  }

  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return false;
  }

  if (trimmed.startsWith('data:image/')) {
    return trimmed.length <= MAX_DATA_URI_LENGTH && DATA_IMAGE_REGEX.test(trimmed);
  }

  if (trimmed.length > MAX_URL_LENGTH) {
    return false;
  }

  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function IsImageSource(validationOptions?: ValidationOptions) {
  return function register(object: object, propertyName: string): void {
    registerDecorator({
      name: 'isImageSource',
      target: object.constructor,
      propertyName,
      options: {
        message: 'Image must be a valid http/https URL or uploaded base64 image (PNG, JPG, WebP, GIF, AVIF)',
        ...validationOptions,
      },
      validator: {
        validate(value: unknown): boolean {
          return isValidImageSource(value);
        },
      },
    });
  };
}
