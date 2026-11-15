import type { Cents } from './money.js';

export type PersonId = string;

/**
 * Splits `amountCents` proportionally to `weights`. Each share is floored, and the
 * leftover cents (always fewer than the number of people) go to `remainderId` so the
 * shares sum exactly to the amount.
 */
export function allocate(
  amountCents: Cents,
  weights: Readonly<Record<PersonId, number>>,
  personIds: readonly PersonId[],
  remainderId: PersonId,
): Record<PersonId, Cents> {
  if (!Number.isInteger(amountCents)) throw new Error('amountCents must be an integer');
  const total = personIds.reduce((sum, id) => sum + (weights[id] ?? 0), 0);
  if (total <= 0) throw new Error('weights must have a positive total');
  const shares: Record<PersonId, Cents> = {};
  let assigned = 0;
  for (const id of personIds) {
    const weight = weights[id] ?? 0;
    const share = Math.floor((amountCents * weight) / total);
    shares[id] = share;
    assigned += share;
  }
  const leftover = amountCents - assigned;
  if (leftover !== 0) {
    const target = personIds.includes(remainderId) ? remainderId : (personIds[0] as PersonId);
    shares[target] = (shares[target] ?? 0) + leftover;
  }
  return shares;
}

/** Share of the total carried by each person, as fractions summing to 1. */
export function ratioFromWeights(
  weights: Readonly<Record<PersonId, number>>,
  personIds: readonly PersonId[],
): Record<PersonId, number> {
  const total = personIds.reduce((sum, id) => sum + (weights[id] ?? 0), 0);
  if (total <= 0) return Object.fromEntries(personIds.map((id) => [id, 1 / personIds.length]));
  return Object.fromEntries(personIds.map((id) => [id, (weights[id] ?? 0) / total]));
}

/**
 * Picks the weights to freeze for a month: its own incomes when the total is positive,
 * otherwise the previous month's weights, otherwise an equal split.
 */
export function resolveMonthWeights(
  incomes: Readonly<Record<PersonId, Cents>>,
  personIds: readonly PersonId[],
  previousWeights?: Readonly<Record<PersonId, number>> | null,
): Record<PersonId, number> {
  const total = personIds.reduce((sum, id) => sum + Math.max(0, incomes[id] ?? 0), 0);
  if (total > 0) return Object.fromEntries(personIds.map((id) => [id, Math.max(0, incomes[id] ?? 0)]));
  const prevTotal = previousWeights
    ? personIds.reduce((sum, id) => sum + (previousWeights[id] ?? 0), 0)
    : 0;
  if (previousWeights && prevTotal > 0) {
    return Object.fromEntries(personIds.map((id) => [id, previousWeights[id] ?? 0]));
  }
  return Object.fromEntries(personIds.map((id) => [id, 1]));
}
