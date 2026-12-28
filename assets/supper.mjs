// The made-up supper on the paper under the lamp. Whole cents, so nothing is rounded.
export const START = 16, FEWEST = 1, MOST = 60;
const PRICE = 1800, RENT = 9000, EACH = 700;
export const LINES = [['tickets', 'Tickets at $18'], ['costs', 'Costs'], ['left', 'Left over'], ['least', 'Tickets that cover the costs']];

/** What a number of guests means for the budget. */
export function budget(guests) {
  const tickets = guests * PRICE, costs = RENT + guests * EACH;
  return { guests, tickets, costs, left: tickets - costs, least: Math.ceil(RENT / (PRICE - EACH)) };
}
export const money = (cents) => `${cents < 0 ? '−' : ''}$${(Math.abs(cents) / 100).toFixed(cents % 100 ? 2 : 0)}`;
/** One figure of the budget in words. */
export const shown = (key, plan) => (key === 'least' ? String(plan.least) : money(plan[key]));
