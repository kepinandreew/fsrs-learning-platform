import bcrypt from 'bcryptjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockUsers: Array<{
  id: string;
  appId: string;
  externalId: string;
  email: string | null;
  displayName: string | null;
  passwordHash: string | null;
}> = [];

vi.mock('../../src/config/prisma', () => ({
  prisma: {
    user: {
      findMany: vi.fn(async ({ where }: { where: { OR: Array<{ email?: string; externalId?: string }> } }) => {
        const target = where.OR[0]?.email ?? where.OR[1]?.externalId;
        return mockUsers.filter((u) => u.email === target || u.externalId === target);
      }),
      updateMany: vi.fn(async ({ where, data }: { where: { id: { in: string[] } }; data: { email: string; passwordHash: string } }) => {
        mockUsers.forEach((u) => {
          if (where.id.in.includes(u.id)) {
            u.email = data.email;
            u.passwordHash = data.passwordHash;
          }
        });
        return { count: where.id.in.length };
      }),
      upsert: vi.fn(async ({ create }: { create: (typeof mockUsers)[number] }) => {
        const row = { ...create, id: 'u-cross' };
        mockUsers.push(row);
        return row;
      }),
    },
  },
}));

import { resetPlayerPassword } from '../../src/modules/auth/auth.service';

describe('Player Password Reset Service', () => {
  beforeEach(async () => {
    mockUsers.length = 0;
    mockUsers.push({
      id: 'u-1',
      appId: 'app-1',
      externalId: 'budi@sekolah.id',
      email: 'budi@sekolah.id',
      displayName: 'Budi Santoso',
      passwordHash: await bcrypt.hash('lama123', 4),
    });
  });

  it('mereset kata sandi siswa bila email dan nama lengkap cocok (case-insensitive)', async () => {
    const res = await resetPlayerPassword('app-1', {
      email: 'BUDI@sekolah.id',
      name: 'budi santoso',
      newPassword: 'baru456',
    });
    expect(res.email).toBe('budi@sekolah.id');
    expect(await bcrypt.compare('baru456', mockUsers[0].passwordHash!)).toBe(true);
  });

  it('menolak reset kata sandi bila nama lengkap tidak cocok dengan data pendaftaran', async () => {
    await expect(
      resetPlayerPassword('app-1', {
        email: 'budi@sekolah.id',
        name: 'Andi Wijaya',
        newPassword: 'baru456',
      }),
    ).rejects.toThrow(/tidak sesuai/i);
  });
});
