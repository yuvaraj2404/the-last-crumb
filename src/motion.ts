/** Small time helpers. Every one takes the time in seconds, so scenes read like a script. */
export const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
export const mix = (a: number, b: number, k: number) => a + (b - a) * k;

export const easeOut = (k: number) => 1 - (1 - k) ** 3;
export const easeIn = (k: number) => k ** 3;
export const easeInOut = (k: number) => (k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2);
export const linear = (k: number) => k;

/** 0 before `from`, 1 after `to`, eased in between. */
export const ramp = (t: number, from: number, to: number, ease = easeInOut) => ease(clamp((t - from) / (to - from)));

/** On between two moments, with soft edges. */
export const during = (t: number, from: number, to: number, fade = 0.25) =>
  Math.min(ramp(t, from, from + fade, easeOut), 1 - ramp(t, to - fade, to, easeInOut));

/** A lively arrival: overshoots a little and settles. */
export const pop = (t: number, at: number, speed = 9) => {
  const x = t - at;
  return x <= 0 ? 0 : 1 - Math.exp(-speed * x) * Math.cos(speed * 1.25 * x);
};

/** A knock that rings out: 1 at `at`, swinging around 0 afterwards. */
export const ring = (t: number, at: number, swings = 4, fade = 5) => {
  const x = t - at;
  return x < 0 ? 0 : Math.exp(-fade * x) * Math.cos(2 * Math.PI * swings * x);
};
