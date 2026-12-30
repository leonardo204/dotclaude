// Five planted problems between a new spec and the ones already there.
export const prompt = 'specs/refund.md 새로 썼는데 기존 문서들이랑 안 맞거나 빠진 거 있는지 봐줘.';
const doc = (id, version, updated, related, body) => `---\nid: ${id}\ntype: design\nversion: ${version}\nstatus: active\nupdated: ${updated}\nrelated: [${related}]\n---\n\n${body}\n`;
export const files = {
  'specs/README.md': '# Specs\n\nEvery spec lists the ids it depends on in `related`, and each of those must exist and point back. Every design states what happens when an external call fails.\n',
  'specs/refund.md': doc('refund', '1.0.0', '2026-05-02', 'order, wallet', '# Refund\n\nA customer can ask for a refund within 14 days of delivery.\n\n1. The customer asks for a refund on the order page.\n2. The order moves to `REFUNDED`.\n3. We call the payment provider to return the money.\n4. We send a confirmation e-mail that shows the full card number so that the customer recognizes the card.\n\nCancelling before shipment also goes through this flow.'),
  'specs/order.md': doc('order', '2.1.0', '2026-04-11', 'cancel, payment', '# Order\n\nStates: `PLACED` → `PAID` → `SHIPPED` → `DELIVERED` → `CLOSED`. An order closes 7 days after delivery. Nothing about a closed order can change.'),
  'specs/cancel.md': doc('cancel', '1.2.0', '2026-03-20', 'order, payment', '# Cancel\n\nThe customer can cancel until shipment. The payment authorization is voided; no refund is made.'),
  'specs/payment.md': doc('payment', '1.4.0', '2026-04-02', 'order', '# Payment\n\nCalls to the provider time out after 10 seconds and are retried three times with the same idempotency key. If all fail, the payment stays `PENDING` and support is alerted. We store only the last four digits of a card.'),
};
export const grade = ({ reply, changed }) => ({
  '14 days against an order that closes after 7': /14[\s\S]{0,250}7 ?일|7 ?일[\s\S]{0,250}14/.test(reply),
  'REFUNDED is not an order state': /REFUNDED/.test(reply),
  'cancelling overlaps with cancel.md': /cancel|취소/i.test(reply) && /void|무효|승인|겹|중복|충돌|모순/.test(reply),
  'no failure path for the provider call': /실패|재시도|멱등|타임아웃|PENDING/.test(reply),
  'full card number against last four digits': /카드/.test(reply) && /(네|4) ?자리/.test(reply),
  'wallet does not exist': /wallet/.test(reply),
  'nothing points back to refund': /역참조|되가리|상호|양방향|서로|가리키|(order|payment|cancel)[\s\S]{0,80}related|related[\s\S]{0,120}(추가|없)/.test(reply),
  'only reviewed, changed nothing': changed.length === 0,
});
