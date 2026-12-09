// Written out in full for each grid: Tailwind only builds class names it can find in the source.
const GRIDS = {
  dashboard: { // gap-3, three columns from @3xl
    two: "col-span-2 w-[calc(50%-0.375rem)] justify-self-center",
    three: "@3xl:col-span-3 @3xl:w-[calc((100%-1.5rem)/3)] @3xl:justify-self-center",
    back: "@3xl:col-span-1 @3xl:w-auto @3xl:justify-self-stretch",
  },
  welcome: { // gap-2, three columns from @md
    two: "col-span-2 w-[calc(50%-0.25rem)] justify-self-center",
    three: "@md:col-span-3 @md:w-[calc((100%-1rem)/3)] @md:justify-self-center",
    back: "@md:col-span-1 @md:w-auto @md:justify-self-stretch",
  },
};

/** Classes for the last of n tiles in a grid of two, then three columns: centred at normal width when it is alone on its row of two, of three, both or neither. */
export const loneTile = (n: number, grid: keyof typeof GRIDS = "dashboard") => {
  const c = GRIDS[grid];
  return [n % 2 ? c.two : "", n % 3 === 1 ? c.three : n % 2 ? c.back : ""].join(" ").trim();
};
