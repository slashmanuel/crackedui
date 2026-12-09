/*
 * Characters that are invisible or flip the reading direction. Text with them can show something other than what it holds,
 * so names, labels and notes in a theme or a shared widget refuse them. Kept apart so theme.ts and widgets.ts can both use it.
 */
export const HIDDEN = /[\u007f-\u009f\u00ad\u034f\u061c\u115f-\u1160\u17b4-\u17b5\u180e\u200b-\u200f\u2028-\u202e\u2060-\u206f\u2800\u3164\ufeff\uffa0\ufff9-\ufffb]|[\u{e0000}-\u{e007f}]/u;
export const shown = (s: string) => !HIDDEN.test(s);
