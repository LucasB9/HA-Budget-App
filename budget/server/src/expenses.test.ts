import { describe, expect, it } from 'vitest';
import type { ApiError, ExpenseDto, ExpenseInput, MonthDto, TagSummaryRow } from '@budget/shared';
import { api, categoryByName, createTestEnv, expenseBody, seedExample, type TestEnv } from './test-helpers.js';

async function setup(now?: string): Promise<TestEnv> {
  const env = createTestEnv(now ? { now } : {});
  await seedExample(env);
  return env;
}

describe('creating expenses', () => {
  it('records an expense of the joint account, without payer or split', async () => {
    const env = await setup();
    const food = await categoryByName(env, 'Courses');
    // Fields sent by older clients (payer, split) are ignored.
    const res = await api<ExpenseDto>(env, 'POST', '/api/expenses', {
      ...expenseBody({ categoryId: food.id, amountCents: 10001 }),
      payerId: 'zzz',
      splitMode: 'custom',
    });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ amountCents: 10001, categoryId: food.id, status: 'confirmed' });
    expect(res.body).not.toHaveProperty('payerId');
    expect(res.body).not.toHaveProperty('shares');
  });

  it('stores tags case-insensitively and trims them', async () => {
    const env = await setup();
    const food = await categoryByName(env, 'Courses');
    await api(env, 'POST', '/api/expenses', expenseBody({ categoryId: food.id, tags: ['Vacances', ' cadeau '] }));
    const second = await api<ExpenseDto>(
      env,
      'POST',
      '/api/expenses',
      expenseBody({ categoryId: food.id, tags: ['vacances'] }),
    );
    expect(second.body.tags).toEqual(['Vacances']);
    const tags = (await api<{ name: string; count: number }[]>(env, 'GET', '/api/tags')).body;
    expect(tags).toEqual([
      { name: 'Vacances', count: 2 },
      { name: 'cadeau', count: 1 },
    ]);
  });

  it('creates the month of the expense when it does not exist yet', async () => {
    const env = await setup();
    const food = await categoryByName(env, 'Courses');
    expect((await api(env, 'GET', '/api/months/2026-08')).status).toBe(404);
    const res = await api(env, 'POST', '/api/expenses', expenseBody({ categoryId: food.id, date: '2026-08-10' }));
    expect(res.status).toBe(201);
    expect((await api<MonthDto>(env, 'GET', '/api/months/2026-08')).status).toBe(200);
  });

  const invalidCases: [string, Partial<ExpenseInput>, string][] = [
    ['a zero amount', { amountCents: 0 }, 'amountCents'],
    ['a negative amount', { amountCents: -5 }, 'amountCents'],
    ['a fractional amount', { amountCents: 10.5 }, 'amountCents'],
    ['a malformed date', { date: '2026-13-40' }, 'date'],
  ];
  it.each(invalidCases)('rejects %s', async (_label, overrides, field) => {
    const env = await setup();
    const food = await categoryByName(env, 'Courses');
    const res = await api<ApiError>(env, 'POST', '/api/expenses', expenseBody({ categoryId: food.id, ...overrides }));
    expect(res.status).toBe(400);
    expect(res.body.message).toContain(field);
  });

  it('rejects an unknown category or a sub-line of another category', async () => {
    const env = await setup();
    const food = await categoryByName(env, 'Courses');
    const pets = await categoryByName(env, 'Animaux');
    const vet = pets.subcategories[0];

    expect((await api<ApiError>(env, 'POST', '/api/expenses', expenseBody({ categoryId: 'nope' }))).body.error).toBe(
      'category_not_found',
    );
    const mismatch = await api<ApiError>(
      env,
      'POST',
      '/api/expenses',
      expenseBody({ categoryId: food.id, subcategoryId: vet?.id ?? null }),
    );
    expect(mismatch.body.error).toBe('subcategory_mismatch');
  });

  it('accepts an expense on a sub-line', async () => {
    const env = await setup();
    const pets = await categoryByName(env, 'Animaux');
    const res = await api<ExpenseDto>(
      env,
      'POST',
      '/api/expenses',
      expenseBody({ categoryId: pets.id, subcategoryId: pets.subcategories[1]?.id ?? null }),
    );
    expect(res.status).toBe(201);
    expect(res.body.subcategoryId).toBe(pets.subcategories[1]?.id);
  });
});

describe('editing and listing expenses', () => {
  it('reassigns an expense to another category and recomputes the totals', async () => {
    const env = await setup();
    const food = await categoryByName(env, 'Courses');
    const fun = await categoryByName(env, 'Loisirs');
    const created = (await api<ExpenseDto>(env, 'POST', '/api/expenses', expenseBody({ categoryId: food.id, amountCents: 5000 }))).body;

    const dashBefore = (await api<{ groups: { categories: { name: string; spent: number }[] }[] }>(env, 'GET', '/api/months/2026-10/dashboard')).body;
    const spentOf = (d: typeof dashBefore, name: string): number | undefined =>
      d.groups.flatMap((g) => g.categories).find((c) => c.name === name)?.spent;
    expect(spentOf(dashBefore, 'Courses')).toBe(5000);

    const moved = await api<ExpenseDto>(env, 'PUT', `/api/expenses/${created.id}`, expenseBody({ categoryId: fun.id, amountCents: 5000 }));
    expect(moved.status).toBe(200);
    const dashAfter = (await api<typeof dashBefore>(env, 'GET', '/api/months/2026-10/dashboard')).body;
    expect(spentOf(dashAfter, 'Courses')).toBe(0);
    expect(spentOf(dashAfter, 'Loisirs')).toBe(5000);
  });

  it('confirms a pending fixed expense with its real amount', async () => {
    const env = await setup();
    const [pending] = (await api<ExpenseDto[]>(env, 'GET', '/api/expenses?status=pending&q=Loyer')).body;
    expect(pending?.amountCents).toBe(100000);
    const res = await api<ExpenseDto>(env, 'POST', `/api/expenses/${pending?.id}/confirm`, { amountCents: 100400 });
    expect(res.body.status).toBe('confirmed');
    expect(res.body.amountCents).toBe(100400);
  });

  it('confirming without an amount keeps the planned one', async () => {
    const env = await setup();
    const [pending] = (await api<ExpenseDto[]>(env, 'GET', '/api/expenses?status=pending')).body;
    const res = await api<ExpenseDto>(env, 'POST', `/api/expenses/${pending?.id}/confirm`, {});
    expect(res.body.status).toBe('confirmed');
    expect(res.body.amountCents).toBe(pending?.amountCents);
  });

  it('editing a pending expense confirms it', async () => {
    const env = await setup();
    const [pending] = (await api<ExpenseDto[]>(env, 'GET', '/api/expenses?status=pending')).body;
    const res = await api<ExpenseDto>(
      env,
      'PUT',
      `/api/expenses/${pending?.id}`,
      expenseBody({ categoryId: pending?.categoryId ?? '', amountCents: 1234, date: pending?.date ?? '2026-10-01' }),
    );
    expect(res.body.status).toBe('confirmed');
  });

  it('returns 404 when editing or deleting an unknown expense', async () => {
    const env = await setup();
    const food = await categoryByName(env, 'Courses');
    expect((await api(env, 'PUT', '/api/expenses/nope', expenseBody({ categoryId: food.id }))).status).toBe(404);
    expect((await api(env, 'DELETE', '/api/expenses/nope')).status).toBe(404);
  });

  it('filters by month, category, tag and free text', async () => {
    const env = await setup();
    const food = await categoryByName(env, 'Courses');
    const fun = await categoryByName(env, 'Loisirs');
    await api(env, 'POST', '/api/expenses', expenseBody({ categoryId: food.id, note: 'marché du samedi', tags: ['bio'] }));
    await api(env, 'POST', '/api/expenses', expenseBody({ categoryId: fun.id, note: 'cinéma', date: '2026-09-20' }));

    const ids = async (query: string): Promise<string[]> =>
      (await api<ExpenseDto[]>(env, 'GET', `/api/expenses?${query}`)).body.map((e) => e.note);

    expect(await ids(`categoryId=${food.id}`)).toEqual(['marché du samedi']);
    expect(await ids('tag=BIO')).toEqual(['marché du samedi']);
    expect(await ids('q=marché')).toEqual(['marché du samedi']);
    expect(await ids('q=loisirs')).toEqual(['cinéma']);
    expect(await ids('month=2026-09')).toEqual(['cinéma']);
  });

  it('treats search wildcards literally', async () => {
    const env = await setup();
    const food = await categoryByName(env, 'Courses');
    await api(env, 'POST', '/api/expenses', expenseBody({ categoryId: food.id, note: '100% bio' }));
    await api(env, 'POST', '/api/expenses', expenseBody({ categoryId: food.id, note: 'autre' }));
    const found = (await api<ExpenseDto[]>(env, 'GET', '/api/expenses?q=%25')).body;
    expect(found.map((e) => e.note)).toEqual(['100% bio']);
  });

  it('summarizes totals per tag across categories and months', async () => {
    const env = await setup();
    const food = await categoryByName(env, 'Courses');
    const fun = await categoryByName(env, 'Loisirs');
    await api(env, 'POST', '/api/expenses', expenseBody({ categoryId: food.id, amountCents: 3000, tags: ['vacances'] }));
    await api(env, 'POST', '/api/expenses', expenseBody({ categoryId: fun.id, amountCents: 5000, tags: ['vacances'], date: '2026-09-02' }));
    const [row] = (await api<TagSummaryRow[]>(env, 'GET', '/api/tags/summary')).body;
    expect(row).toMatchObject({ tag: 'vacances', totalCents: 8000, count: 2 });
    expect(row?.byMonth).toEqual({ '2026-10': 3000, '2026-09': 5000 });
    expect(row?.byCategory).toEqual({ [food.id]: 3000, [fun.id]: 5000 });
  });
});
