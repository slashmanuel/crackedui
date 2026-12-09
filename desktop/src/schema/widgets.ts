import "../zod-setup"; // first, so zod is set up before this file makes its schemas
import { z } from "zod";
import { shown } from "./text";

/*
 * Widgets, theme format 3: data only, like the rest of a theme. Each widget is one of the kinds the app draws itself, in
 * one of three looks, with its own colours, font and corners. Nothing here can hold code, a web address or a file path.
 * Personal things stay out of the file: the weather widget's city is kept on this computer (src/weather.ts), never here.
 * theme.ts builds the component from this with its own colour, corner and font rules, so the two can't disagree; this
 * file imports nothing from theme.ts, so there is no import loop.
 */
/** Each kind's name, as people see it ("media" is shown as Music). */
export const WIDGET_NAME = { clock: "Clock", weather: "Weather", calendar: "Calendar", countdown: "Countdown", note: "Note", battery: "Battery", media: "Music" } as const;
export const WidgetKind = z.enum(["weather", "calendar", "countdown", "note", "battery", "media"]);
export type WidgetKind = z.infer<typeof WidgetKind>;
/** The three templates every widget comes in. */
export const WidgetLook = z.enum(["small", "detailed", "bold"]);
export type WidgetLook = z.infer<typeof WidgetLook>;

const NO_HIDDEN = "no hidden or right-to-left control characters";
const words = (max: number) => z.string().max(max).regex(/^[^\u0000-\u001f]*$/, "no control characters").refine(shown, NO_HIDDEN);
/** A short name: shared widget files use it for their name and author too. */
export const title = z.string().min(1).max(40).regex(/^[^\u0000-\u001f ]([^\u0000-\u001f]*[^\u0000-\u001f ])?$/, "1 to 40 characters, no control characters, no space at either end").refine(shown, NO_HIDDEN);
/** A day that exists: 2027-02-31 fits the pattern but is on no calendar. */
const real = (s: string) => { const [y, m, d] = s.split("-").map(Number), t = new Date(Date.UTC(y, m - 1, d)); return t.getUTCMonth() === m - 1 && t.getUTCDate() === d; };
const day = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/, "a date like 2027-06-30").refine(real, "a date that exists on the calendar");

export const WidgetProps = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("weather"), look: WidgetLook, units: z.enum(["c", "f"]) }),
  z.strictObject({ kind: z.literal("calendar"), look: WidgetLook, weekStart: z.enum(["monday", "sunday"]) }),
  z.strictObject({ kind: z.literal("countdown"), look: WidgetLook, label: title, date: day }),
  z.strictObject({ kind: z.literal("note"), look: WidgetLook, text: words(200) }),
  z.strictObject({ kind: z.literal("battery"), look: WidgetLook }),
  z.strictObject({ kind: z.literal("media"), look: WidgetLook }),
]);
export type WidgetProps = z.infer<typeof WidgetProps>;

/** The widget component, built by theme.ts with the same value rules every other part uses. */
export function widgetComponent<B extends z.ZodRawShape, C extends z.ZodType, R extends z.ZodType, F extends z.ZodType>(base: B, colour: C, radius: R, font: F) {
  return z.strictObject({
    ...base,
    type: z.literal("widget"),
    style: z.strictObject({ background: colour, text: colour, accent: colour, radius, font }),
    props: WidgetProps,
  });
}
/** Which token group each widget style field may link to. */
export const WIDGET_STYLE_GROUP = { background: "color", text: "color", accent: "color", radius: "radius", font: "typography" } as const;
export const MAX_WIDGETS = 8;
