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

    expect(prisma.quizAttempt.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          userId: 'user-uuid-1',
          item: { sourceFlashcardId: '00000000-0000-4000-8000-000000000102' },
        }),
      }),
    );
    expect(res.log.quizAccuracy).toBe(0);
    expect(res.log.difficultyPenalty).toBeGreaterThan(0);
    expect(res.card.stability).toBeLessThan(3.173);
  });

  it('memperpendek pertumbuhan stability pada kartu REVIEW (elapsedDays >= 1) ketika sinyal perilaku lambat', async () => {
    const existingRow = {
      id: 'cs-review-1',
      userId: 'user-uuid-1',
      itemId: '00000000-0000-4000-8000-000000000102',
      state: 'REVIEW',
      difficulty: 5.0,
      stability: 4.0,
      due: new Date(Date.now() - 86_400_000),
      lastReview: new Date(Date.now() - 4 * 86_400_000),
      reps: 3,
      lapses: 0,
      hardCount: 0,
      version: 2,
    };
    vi.mocked(prisma.cardState.findUnique).mockResolvedValueOnce(existingRow as never);
    mockTx.cardState.updateMany.mockResolvedValueOnce({ count: 1 });
    mockTx.cardState.findUniqueOrThrow.mockImplementationOnce(async () => {
      const updCall = mockTx.cardState.updateMany.mock.calls[0]?.[0] as { data: Record<string, unknown> };
      return {
        ...existingRow,
        ...updCall.data,
      };
    });

    const slowRes = await reviewCard(
      { id: '00000000-0000-4000-8000-000000000002', developerId: 'dev-1', name: 'Test App', requestRetention: 0.9 },
      { externalUserId: 'siswa_01', itemId: '00000000-0000-4000-8000-000000000102', rating: 'GOOD', responseTimeMs: 20000 },
    );

    expect(slowRes.log.difficultyPenalty).toBeGreaterThan(0);
    expect(slowRes.card.stability).toBeGreaterThan(4.0);
    expect(slowRes.card.stability).toBeLessThan(12.5);
  });
});
