import { connected, useCommunity } from "./community";

/*
 * Qloudy Premium. Everything the app does on this computer stays free and needs no account. Making new things with AI
 * (pictures, icons, whole themes) is premium: first an account (community.ts, sign-in by emailed code), then a subscription.
 * The server decides who has premium (supabase/migrations, table premium); the app only reads it, so nobody can unlock it
 * by editing the page.
 */

/** guest: no account, or no server to have one on. free: signed in. premium: signed in and subscribed. */
export type Standing = "guest" | "free" | "premium";
export const standingOf = (me: ReturnType<typeof useCommunity.getState>["me"]): Standing => (!me ? "guest" : me.premium ? "premium" : "free");
export const useStanding = () => useCommunity((s) => standingOf(s.me));

// shortcut: no payment provider chosen yet (Shimul and Manuel decide; it's paid infrastructure). When one is: this turns true,
// the Subscribe step gets a button that opens its checkout, and the server's webhook writes the premium row the app reads.
export const PAYMENTS_READY = false;
// shortcut: no AI server yet. When there is one, premium asks go to it (an Edge Function that checks the premium row first),
// and premiumAnswer's last line is replaced by the request itself.
export const MAKING_READY = false;

const NOUN = String.raw`(?:images?|pictures?|photos?|wallpapers?|backgrounds?|icons?|art|artwork|illustrations?|logos?|themes?|cursors?)\b`;
const WORDS = String.raw`(?:\s+\w+){0,5}?\s+`; // "draw me a set of pastel icons"
const SURE = new RegExp(String.raw`\b(?:generat(?:e|es|ed|ing)|draw|create|invent)\b${WORDS}${NOUN}|\bai[ -](?:made\s+|generated\s+)?${NOUN}`);
const MAYBE = new RegExp(String.raw`\b(?:make|design|paint|render)\b${WORDS}${NOUN}`);
/**
 * Whether a message asks to make something new, which only premium does. "sure": "generate a forest wallpaper", "draw me an icon".
 * "maybe": "make a wallpaper" asks for one, but "paint my wallpaper blue" and "make the icons bigger" are edits, so the helper
 * tries first and offers premium only when it found nothing to change.
 */
export function wantsMaking(text: string): "sure" | "maybe" | null {
  const t = text.toLowerCase();
  return SURE.test(t) ? "sure" : MAYBE.test(t) ? "maybe" : null;
}

/** What Qloudy says when someone asks for a premium thing, for where they stand. It never suggests you can pay today. */
export function premiumAnswer(s: Standing = standingOf(useCommunity.getState().me)): string {
  const what = "Making new pictures, icons and themes with AI will be Qloudy Premium";
  if (s === "premium") return "You have Qloudy Premium. Making pictures, icons and themes opens as soon as the AI server is switched on.";
  if (!connected() || !PAYMENTS_READY) return `${what}, and it isn't open yet.${s === "free" ? " You're already signed in, so you're ready for it." : connected() ? " A free account now gets you ready for it." : ""} Everything else here works without an account.`;
  return s === "guest" ? `${what}. It takes a free account, then a subscription.` : `${what}. You're signed in, so a subscription is the last step.`;
}
