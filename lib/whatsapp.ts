/**
 * WhatsApp alert for a new lead, via CallMeBot's free personal-notification API
 * (https://www.callmebot.com/blog/free-api-whatsapp-messages/).
 *
 * Each recipient activates their own phone once: add +34 644 87 82 92 as a
 * contact, WhatsApp it "I allow callmebot to send me messages", and it replies
 * with an API key. CallMeBot can only message the number that activated it,
 * so every person who wants alerts gets their own key.
 *
 * Env (Vercel): WHATSAPP_CALLMEBOT = comma-separated "phone:apikey" pairs,
 * e.g. "+19548719578:1234567,+13055550123:7654321".
 *
 * Fire-and-forget: a WhatsApp outage must never fail the form; email still runs.
 */

type Recipient = { phone: string; apikey: string };

function recipients(): Recipient[] {
  return (process.env.WHATSAPP_CALLMEBOT || "")
    .split(",")
    .map((pair) => pair.trim())
    .filter(Boolean)
    .map((pair) => {
      const i = pair.lastIndexOf(":");
      return { phone: pair.slice(0, i).replace(/[^\d+]/g, ""), apikey: pair.slice(i + 1).trim() };
    })
    .filter((r) => r.phone && r.apikey);
}

export const whatsappConfigured = () => recipients().length > 0;

/** US numbers to the digits WhatsApp's wa.me links want (country code, no plus). */
const waDigits = (phone: string) => {
  const d = phone.replace(/\D/g, "");
  return d.length === 10 ? `1${d}` : d;
};

export function leadWhatsApp(l: { name: string; phone: string; city: string; service: string; details: string; company?: string; size?: string }): string {
  const d = waDigits(l.phone);
  return [
    l.company ? `🏢 *New COMMERCIAL quote request*` : `🟡 *New quote request*`,
    `${l.service || "Junk removal"} in ${l.city || "Broward County"}`,
    ``,
    l.company ? `🏢 ${l.company}${l.size ? ` (${l.size})` : ""}` : null,
    `👤 ${l.name}`,
    `📞 ${l.phone}`,
    d ? `💬 WhatsApp them: https://wa.me/${d}` : null,
    l.details ? `` : null,
    l.details ? `📝 ${l.details.slice(0, 1200)}` : null,
    ``,
    `_sunshinedemolition.com · call back fast_`,
  ]
    .filter((x) => x !== null)
    .join("\n");
}

export function contactWhatsApp(c: { name: string; email: string; phone: string; subject: string; message: string }): string {
  const d = c.phone ? waDigits(c.phone) : "";
  return [
    `✉️ *New website message*`,
    c.subject ? `${c.subject}` : null,
    ``,
    `👤 ${c.name}`,
    c.phone ? `📞 ${c.phone}` : null,
    d ? `💬 WhatsApp them: https://wa.me/${d}` : null,
    c.email ? `📧 ${c.email}` : null,
    ``,
    `📝 ${c.message.slice(0, 1200)}`,
    ``,
    `_sunshinedemolition.com contact form_`,
  ]
    .filter((x) => x !== null)
    .join("\n");
}

export async function sendWhatsApp(text: string): Promise<void> {
  await Promise.all(
    recipients().map(async ({ phone, apikey }) => {
      const url =
        "https://api.callmebot.com/whatsapp.php?phone=" + encodeURIComponent(phone) +
        "&text=" + encodeURIComponent(text) +
        "&apikey=" + encodeURIComponent(apikey);
      try {
        const r = await fetch(url, { signal: AbortSignal.timeout(8000) });
        const body = (await r.text()).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
        // CallMeBot answers 200 with an HTML page; errors are described in the body.
        if (!r.ok || /error|invalid|not activated|apikey is wrong/i.test(body)) {
          console.error("WHATSAPP_FAILED", phone.slice(-4), r.status, body.slice(0, 200));
        } else {
          console.log("WHATSAPP_SENT", phone.slice(-4), body.slice(0, 120));
        }
      } catch (e) {
        console.error("WHATSAPP_FAILED", phone.slice(-4), e);
      }
    }),
  );
}
