import { combinedLines, dish, price, taxFor, type Member, type Share } from './model';

// cumulative tax keeps a member's line credits equal to the tax on their subtotal.
function itemShare(member: Member): Share {
  let subtotal = 0;
  const lines = member.lines.map((line) => {
    const cost = dish(line.itemId).price * line.quantity;
    const tax = taxFor(subtotal + cost) - taxFor(subtotal);
    subtotal += cost;
    return { ...line, amount: cost + tax };
  });
  return { name: member.name, lines, total: subtotal + taxFor(subtotal), delivery: 0, refunded: 0 };
}

// guest approvals never depend on who else joins. the host covers delivery, tax on
// delivery and any cent difference between per-person and order-wide tax rounding.
export function splitShares(members: Member[]) {
  const shares = members.map(itemShare);
  const host = shares[members.findIndex((member) => member.host)];
  const { total } = price(combinedLines(members));
  host.delivery = total - shares.reduce((sum, share) => sum + share.total, 0);
  host.total += host.delivery;
  return shares;
}
