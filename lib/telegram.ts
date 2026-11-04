/**
 * Telegram alert for a new lead. Fire-and-forget: a Telegram outage must never
 * fail the quote form, and the email path still runs regardless.
 *
 * Env (Vercel): TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID (comma-separated for more
 * than one recipient).
 */
export type LeadForTelegram = { name: string; phone: string; city: string; service: string; details: string };

const escapeHtml = (v: string) => v.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c] as string));

export function leadMessage(l: LeadForTelegram, tel: string): string {
  const lines = [
    `🟡 <b>New quote request</b> — ${escapeHtml(l.service || "Junk removal")} in ${escapeHtml(l.city || "Broward County")}`,
    ``,
    `👤 ${escapeHtml(l.name)}`,
    `📞 <a href="tel:${tel}">${escapeHtml(l.phone)}</a>`,
    l.details ? `` : null,
    l.details ? `📝 ${escapeHtml(l.details.slice(0, 1500))}` : null,
    ``,
    `<i>sunshinedemolition.com · call back fast, leads go cold in minutes</i>`,
  ].filter((x) => x !== null);
  return lines.join("\n");
}

export async function sendTelegram(text: string): Promise<void> {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chats = (process.env.TELEGRAM_CHAT_ID || "").split(",").map((s) => s.trim()).filter(Boolean);
  if (!token || !chats.length) return;
  await Promise.all(
    chats.map(async (chat_id) => {
      try {
        const r = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ chat_id, text, parse_mode: "HTML", disable_web_page_preview: true }),
        });
        if (!r.ok) console.error("TELEGRAM_FAILED", r.status, (await r.text()).slice(0, 200));
      } catch (e) {
        console.error("TELEGRAM_FAILED", e);
      }
    }),
  );
}
