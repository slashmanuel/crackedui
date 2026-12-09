/** First visit: nothing saved yet and the welcome card not answered. Kept apart from welcome.tsx so the Dashboard can ask without loading the card. */
export const WELCOME_FLAG = "crackedui.welcome";
export const isFirstVisit = () => { try { return !localStorage.getItem(WELCOME_FLAG) && !localStorage.getItem("draft-theme"); } catch { return false; } };
