import { PasswordService } from './password.service.js';

describe('PasswordService', () => {
  const service = new PasswordService();

  it('hashes and verifies a valid password', async () => {
    const hash = await service.hash('StrongPass123!');
    expect(hash).toMatch(/^scrypt:[0-9a-f]{32}:[0-9a-f]{128}$/);

    const valid = await service.verify('StrongPass123!', hash);
    expect(valid).toBe(true);
  });

  it('rejects a wrong password', async () => {
    const hash = await service.hash('StrongPass123!');
    const valid = await service.verify('WrongPass999!', hash);
    expect(valid).toBe(false);
  });

  it('handles missing hash safely without throwing', async () => {
    const validNull = await service.verify('AnyPassword', null);
    const validUndefined = await service.verify('AnyPassword', undefined);
    expect(validNull).toBe(false);
    expect(validUndefined).toBe(false);
  });
});
