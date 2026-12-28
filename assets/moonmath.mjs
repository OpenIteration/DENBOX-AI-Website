// The arithmetic and the made-up files of the example on the page "Moonrise". Money is whole cents, never a fraction.
export const BRIEF = ['Moonrise Supper', 'Saturday at 7 PM on the rooftop', '16 guests at $18 each', 'Keep this line exactly — Come hungry. Stay for the stars.'];
export const COSTS = ['item,unit,usd', 'Dinner,guest,7', 'Roof rental,event,90'];
export const START = 16, PRICE = 1800, BRANCH_PRICE = 1500, DINNER = 700, ROOF = 9000, MOST = 500;
export const ROWS = [['revenue', 'Ticket revenue'], ['total', 'Total cost'], ['surplus', 'Projected surplus'], ['tickets', 'Minimum whole tickets to cover costs']];

/** A whole number of guests from 1 to MOST, or null. */
export const guestsFrom = (text) => { const t = String(text).trim(), n = Number(t); return /^\d{1,3}$/.test(t) && n >= 1 && n <= MOST ? n : null; };

/** "1 guest", "2 guests". */
export const people = (n) => `${n} guest${n === 1 ? '' : 's'}`;

/** tickets is null when a price does not cover the cost per guest: then no number of tickets covers the roof. */
export function figures(guests, price = PRICE) {
  const revenue = guests * price, total = ROOF + guests * DINNER, margin = price - DINNER, rest = margin > 0 ? ROOF % margin : 0;
  return { guests, price, revenue, total, surplus: revenue - total, tickets: margin > 0 ? (ROOF - rest) / margin + (rest ? 1 : 0) : null };
}

const split = (cents) => { const a = Math.abs(cents), c = a % 100; return [cents < 0 ? '-' : '', String((a - c) / 100), String(c).padStart(2, '0')]; };
export const money = (cents) => { const [sign, d, c] = split(cents); return `${sign}$${d.replace(/\B(?=(\d{3})+$)/g, ',')}${c === '00' ? '' : `.${c}`}`; };
export const shown = (key, f) => key === 'tickets' ? (f.tickets === null ? 'No break-even' : String(f.tickets)) : money(f[key]);

/** How one figure comes about, as sentences, and the lines of the two files it rests on. */
export function why(key, f) {
  const brief = `brief.txt, line 3: “${BRIEF[2]}”`, dinner = `costs.csv, row 2 under “${COSTS[0]}”: “${COSTS[1]}”`, roof = `costs.csv, row 3: “${COSTS[2]}”`;
  const price = f.price === PRICE ? null : `You set the price to ${money(f.price)} in this branch. The brief says ${money(PRICE)}.`;
  const guests = f.guests === START ? null : `You set the guests to ${f.guests}. The brief says ${START}.`;
  const revenue = `${people(f.guests)} × ${money(f.price)} = ${money(f.revenue)}`, total = `${money(ROOF)} for the roof + ${people(f.guests)} × ${money(DINNER)} for dinner = ${money(f.total)}`;
  const tickets = f.tickets === null ? `A ticket at ${money(f.price)} does not cover the ${money(DINNER)} dinner of its guest, so no number of tickets covers the ${money(ROOF)} roof.`
    : `${money(ROOF)} roof ÷ (${money(f.price)} ticket − ${money(DINNER)} dinner), rounded up to a whole ticket = ${f.tickets}`;
  const [steps, lines] = { revenue: [[revenue], [brief]], total: [[total], [brief, dinner, roof]], surplus: [[`${money(f.revenue)} revenue − ${money(f.total)} cost = ${money(f.surplus)}`, revenue, total], [brief, dinner, roof]], tickets: [[tickets], [brief, dinner, roof]] }[key];
  return { steps, lines, set: [guests, price].filter(Boolean) };
}

/** The sample budget as CSV. A cell of text that a spreadsheet would run as a formula gets an apostrophe. */
export function csv(f) {
  const cell = (v) => { const s = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v; return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const sum = (cents) => { const [sign, d, c] = split(cents); return `${sign}${d}.${c}`; };
  const line = (name, amount) => `${cell(name)},${amount}`;
  return [cell('Moonrise Supper, made-up sample from an example page'), 'Line,Amount (USD)', line('Guests', f.guests), line('Ticket price', sum(f.price)), line('Ticket revenue', sum(f.revenue)),
    line('Dinner', sum(f.guests * DINNER)), line('Roof rental', sum(ROOF)), line('Total cost', sum(f.total)), line('Projected surplus', sum(f.surplus)), line('Minimum whole tickets', f.tickets ?? 'No break-even')].join('\r\n') + '\r\n';
}
