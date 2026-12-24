import "@fontsource-variable/manrope";

/** One place for every colour, size and font, so a second film looks like the first. */
export const color = {
  paper: "#F7F7F5",
  floor: "#EDEEE8",
  line: "#D9DBD0",
  card: "#FFFFFF",
  border: "#DDDED4",
  unknown: "#E6E8DF",
  ink: "#141413",
  deep: "#0E2A1A",
  green: "#2AA34C",
  leaf: "#DDF2E3",
  mute: "#6E766C",
  soft: "#ABB2A6",
  glass: "#79BDD0",
  warn: "#DE5426",
} as const;

export const font = "'Manrope Variable', Manrope, Arial, sans-serif";
export const size = { width: 1920, height: 1080, fps: 30 } as const;
