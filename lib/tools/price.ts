// Phase 7.4: transparent pricing math. Amounts are floors, not market rates.
export type PriceInput = { monthly: number; costs: number; daysOff: number; billableHours: number };
export type PriceResult = { monthlyNeed: number; workDays: number; billableHours: number; hourlyFloor: number; projectFloor: number };
export function priceMyWork(input: PriceInput): PriceResult { const monthlyNeed = Math.max(0, input.monthly) + Math.max(0, input.costs); const workDays = Math.max(0, 22 - Math.min(22, Math.max(0, input.daysOff))); const billableHours = Math.max(0, input.billableHours); const hourlyFloor = billableHours > 0 ? monthlyNeed / billableHours : 0; return { monthlyNeed, workDays, billableHours, hourlyFloor, projectFloor: hourlyFloor * Math.max(1, workDays) }; }
