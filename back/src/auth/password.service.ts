import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { Injectable } from '@nestjs/common';

const scryptAsync = promisify(scrypt);
const KEY_LENGTH = 64;

@Injectable()
export class PasswordService {
  private readonly dummyHashPromise: Promise<string>;

  constructor() {
    this.dummyHashPromise = this.hash('lastcall-timing-safe-dummy-password');
  }

  async hash(plainPassword: string): Promise<string> {
    const salt = randomBytes(16).toString('hex');
    const derived = (await scryptAsync(plainPassword, salt, KEY_LENGTH)) as Buffer;
    return `scrypt:${salt}:${derived.toString('hex')}`;
  }

  async verify(plainPassword: string, storedHash?: string | null): Promise<boolean> {
    const hashToCompare = storedHash || (await this.dummyHashPromise);
    const parts = hashToCompare.split(':');
    if (parts.length !== 3 || parts[0] !== 'scrypt') {
      await this.verifyAgainstDummy(plainPassword);
      return false;
    }

    const [, salt, expectedHex] = parts;
    const derived = (await scryptAsync(plainPassword, salt, KEY_LENGTH)) as Buffer;
    const expected = Buffer.from(expectedHex, 'hex');

    if (derived.length !== expected.length) {
      return false;
    }

    const matches = timingSafeEqual(derived, expected);
    return Boolean(storedHash) && matches;
  }

  private async verifyAgainstDummy(plainPassword: string): Promise<void> {
    const dummy = await this.dummyHashPromise;
    const [, salt] = dummy.split(':');
    await scryptAsync(plainPassword, salt, KEY_LENGTH);
  }
}
