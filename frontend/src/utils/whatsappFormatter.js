/**
 * Builds a clean WhatsApp-ready summary for the Round Leader to paste
 * into the friends group chat or send to the restaurant.
 */
export function buildWhatsAppSummary({ session, consolidatedList, orders, summary }) {
  const lines = [];
  const restTitle = session?.restaurant_name || 'Breakfast Order';

  lines.push(`🍳 *${restTitle}* (${session?.session_date || 'Today'})`);
  if (session?.restaurant_phone) {
    lines.push(`📞 ${session.restaurant_phone}`);
  }
  if (session?.leader_name) {
    lines.push(`👑 Round Lead: ${session.leader_name}`);
  }
  lines.push('');

  if (consolidatedList && consolidatedList.length > 0) {
    lines.push('*📦 Consolidated Order List:*');
    for (const item of consolidatedList) {
      lines.push(`• ${item.total_quantity}× ${item.item_name}`);
    }
    lines.push('');
  }

  const notes = (orders || []).filter((o) => o.comment && o.comment.trim());
  if (notes.length > 0) {
    lines.push('*📝 Notes:*');
    for (const o of notes) {
      lines.push(`• ${o.member_name}: ${o.comment.trim()}`);
    }
    lines.push('');
  }

  if (orders && orders.length > 0) {
    lines.push('*💸 Member Bills:*');
    for (const o of orders) {
      const total = o.final_total ?? o.total_price;
      const paidMark = o.is_paid ? ' ✅' : '';
      lines.push(`• ${o.member_name}: ${total} EGP${paidMark}`);
    }
    lines.push('');
  }

  lines.push(`*Total: ${summary?.total_group_expenses || 0} EGP* (Food: ${summary?.total_food_expenses || 0} + Delivery: ${summary?.delivery_fee || 0} EGP)`);

  if (session?.leader_payment_info) {
    lines.push(`💳 Pay ${session.leader_name}: ${session.leader_payment_info}`);
  }

  return lines.join('\n');
}
