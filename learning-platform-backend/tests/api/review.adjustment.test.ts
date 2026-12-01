import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockTx = {
  cardState: {
    create: vi.fn(),
    updateMany: vi.fn(),
    findUniqueOrThrow: vi.fn(),
  },
  reviewLog: {
    create: vi.fn(),
  },
};

vi.mock('../../src/config/prisma', () => ({
  prisma: {
    app: {
      findUnique: vi.fn(async () => ({ fsrsParams: null })),
    },
    learningItem: {
      findFirst: vi.fn(async () => ({
        id: '00000000-0000-4000-8000-000000000102',
        appId: '00000000-0000-4000-8000-000000000002',
        deckId: '00000000-0000-4000-8000-000000000003',
        type: 'FLASHCARD',
        isActive: true,
      })),
    },
    cardState: {
      findUnique: vi.fn(async () => null),
    },
    reviewLog: {
      findUnique: vi.fn(async () => null),
    },
    quizAttempt: {
      findMany: vi.fn(async () => [
        { isCorrect: false },
        { isCorrect: false },
        { isCorrect: false },
      ]),
    },
    $transaction: vi.fn(async (fn: (tx: typeof mockTx) => Promise<unknown>) => fn(mockTx)),
  },
}));

vi.mock('../../src/modules/progress/progress.service', () => ({
  ensureUser: vi.fn(async () => ({ id: 'user-uuid-1' })),
  touchProgress: vi.fn(async () => undefined),
}));

import { prisma } from '../../src/config/prisma';
import { reviewCard } from '../../src/modules/evaluation/evaluation.service';

describe('Dynamic FSRS Adjustment pada reviewCard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockTx.cardState.create.mockImplementation(async ({ data }: { data: Record<string, unknown> }) => ({
      id: 'cs-1',
      ...data,
    }));
    mockTx.reviewLog.create.mockImplementation(async ({ data }: { data: Record<string, unknown> }) => ({
      id: 'rl-1',
      ...data,
    }));
  });

  it('menghitung difficultyPenalty > 0 dari responseTimeMs lambat dan akurasi kuis rendah (deriveQuizAccuracy)', async () => {
    const res = await reviewCard(
      {
        id: '00000000-0000-4000-8000-000000000002',
        developerId: 'dev-1',
        name: 'Test App',
        requestRetention: 0.9,
      },
      {
        externalUserId: 'siswa_01',
        itemId: '00000000-0000-4000-8000-000000000102',
        rating: 'GOOD',
        responseTimeMs: 18000,
      },
    );

    expect(prisma.quizAttempt.findMany).toHaveBeenCalledTimes(1);
    expect(res.log.quizAccuracy).toBe(0);
    expect(res.log.difficultyPenalty).toBeGreaterThan(0);
    expect(res.card.stability).toBeLessThan(3.173);
  });
});
