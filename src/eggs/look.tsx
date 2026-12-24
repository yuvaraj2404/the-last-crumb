import "@fontsource/barlow-condensed/latin-600.css";
import "@fontsource/barlow-condensed/latin-800.css";
import "@fontsource/barlow/latin-600.css";
import "@fontsource/barlow/latin-700.css";
import React from "react";
import { clamp } from "../motion";

export const c = { yolk: "#FFC531", yolkDeep: "#F2A20C", shell: "#FFF6E8", ink: "#1C2B33", red: "#E23A2E", teal: "#11494B", tealDeep: "#0C393B", pulp: "#93A79C", pulpDark: "#72887C", pulpLight: "#AFC0B6", white: "#FFFFFF", grey: "#6E7B80" } as const;
export const price = "'Barlow Condensed', sans-serif";
export const text = "Barlow, sans-serif";

type P = { x?: number; y?: number; s?: number; rot?: number; o?: number; sx?: number; sy?: number };
export const G: React.FC<React.PropsWithChildren<P>> = ({ x = 0, y = 0, s = 1, rot = 0, o = 1, sx = 1, sy = 1, children }) =>
  o <= 0.001 ? null : <g transform={`translate(${x} ${y}) rotate(${rot}) scale(${s * sx} ${s * sy})`} opacity={o}>{children}</g>;

const EGG = "M 0 -62 C 30 -62 48 -16 48 13 C 48 42 27 58 0 58 C -27 58 -48 42 -48 13 C -48 -16 -30 -62 0 -62 Z";
const TONES = { white: ["#FFFAF1", "#E6D8C2", "#FFFFFF"], brown: ["#E5A874", "#C78453", "#F4CBA0"] } as const;
export type Tone = keyof typeof TONES;

/** An egg, 96 wide and 120 tall, standing on its round end. */
export const Egg: React.FC<P & { tone?: Tone; ghost?: boolean; line?: string }> = ({ tone = "white", ghost, line = c.ink, ...p }) => {
  const [main, dark, light] = TONES[tone];
  return (
    <G {...p}>
      {ghost ? <path d={EGG} fill="none" stroke={line} strokeWidth={5} strokeDasharray="13 11" strokeLinecap="round" /> : (
        <>
          <path d={EGG} fill={dark} />
          <path d="M -5 -60 C 21 -60 37 -17 37 9 C 37 36 17 50 -7 51 C -30 51 -46 36 -46 11 C -46 -16 -30 -60 -5 -60 Z" fill={main} />
          <ellipse cx={-19} cy={-19} rx={9} ry={19} transform="rotate(20 -19 -19)" fill={light} />
        </>
      )}
    </G>
  );
};

export const CUP = 150;
/** Where egg number i stands: 0 to 5 in the back row, 6 to 11 in front. */
export const seat = (i: number) => ({ x: ((i % 6) - 2.5) * CUP, y: i < 6 ? -100 : 6 });
export const toneOf = (i: number): Tone => ([1, 4, 6, 9].includes(i) ? "brown" : "white");

/** An open carton seen from the front. `egg(i)` draws whatever sits in cup i. */
export const Carton: React.FC<P & { egg: (i: number) => React.ReactNode; label?: string }> = ({ egg, label = "ONE DOZEN", ...p }) => {
  const wall = (top: number, bottom: number, fill: string, inset: number) => {
    const dips = Array.from({ length: 6 }, () => `q ${CUP / 2} 62 ${CUP} 0`).join(" ");
    return <path d={`M ${-3 * CUP} ${top} ${dips} L ${3 * CUP - inset} ${bottom - 22} Q ${3 * CUP - inset - 4} ${bottom} ${3 * CUP - inset - 28} ${bottom} L ${-3 * CUP + inset + 28} ${bottom} Q ${-3 * CUP + inset + 4} ${bottom} ${-3 * CUP + inset} ${bottom - 22} Z`} fill={fill} />;
  };
  return (
    <G {...p}>
      <ellipse cx={0} cy={186} rx={470} ry={26} fill={c.ink} opacity={0.14} />
      <path d={`M ${-3 * CUP + 6} -70 L ${-3 * CUP + 34} -372 Q ${-3 * CUP + 38} -400 ${-3 * CUP + 70} -400 L ${3 * CUP - 70} -400 Q ${3 * CUP - 38} -400 ${3 * CUP - 34} -372 L ${3 * CUP - 6} -70 Z`} fill={c.pulpDark} />
      <path d={`M ${-3 * CUP + 44} -96 L ${-3 * CUP + 66} -352 Q ${-3 * CUP + 68} -368 ${-3 * CUP + 86} -368 L ${3 * CUP - 86} -368 Q ${3 * CUP - 68} -368 ${3 * CUP - 66} -352 L ${3 * CUP - 44} -96 Z`} fill={c.pulp} />
      <text x={0} y={-222} textAnchor="middle" fontFamily={price} fontWeight={800} fontSize={118} letterSpacing={6} fill={c.pulpDark}>{label}</text>
      <rect x={-3 * CUP + 4} y={-80} width={6 * CUP - 8} height={130} fill="#5D7267" />
      {[0, 1, 2, 3, 4, 5].map((i) => <React.Fragment key={i}>{egg(i)}</React.Fragment>)}
      {wall(-68, 90, c.pulpDark, 0)}
      {[6, 7, 8, 9, 10, 11].map((i) => <React.Fragment key={i}>{egg(i)}</React.Fragment>)}
      {wall(34, 184, c.pulpLight, 22)}
      {[1, 2, 3, 4, 5].map((k) => <path key={k} d={`M ${(k - 3) * CUP} 52 L ${(k - 3) * CUP * 0.97} 168`} stroke={c.pulp} strokeWidth={9} strokeLinecap="round" />)}
    </G>
  );
};

/** Supermarket numerals: small dollar sign, big dollars, raised cents. Digits keep their places while they roll. */
export const Price: React.FC<P & { value: number; size?: number; color?: string }> = ({ value, size = 300, color = c.ink, ...p }) => {
  const cents = Math.round(value * 100);
  const d = String(Math.floor(cents / 100)), m = String(cents % 100).padStart(2, "0");
  const w = size * 0.46;
  const total = size * 0.2 + w * d.length + w * 0.52 * 2 + size * 0.04;
  let x = -total / 2;
  const T = (ch: string, cx: number, y: number, fs: number) => <text key={`${cx}-${y}`} x={cx} y={y} textAnchor="middle" fontFamily={price} fontWeight={800} fontSize={fs} fill={color}>{ch}</text>;
  const out: React.ReactNode[] = [T("$", x + size * 0.1, -size * 0.27, size * 0.42)];
  x += size * 0.22;
  for (const ch of d) { out.push(T(ch, x + w / 2, 0, size)); x += w; }
  for (const [i, ch] of [...m].entries()) out.push(T(ch, x + w * 0.26 + i * w * 0.52 + size * 0.02, -size * 0.27, size * 0.52));
  return <G {...p}>{out}<rect x={x + size * 0.02} y={-size * 0.19} width={w * 1.04} height={size * 0.03} fill={color} opacity={0} /></G>;
};

/** A shelf tag: a red header with the month, the price below. */
export const Tag: React.FC<P & { head: string; value: number; hot?: boolean }> = ({ head, value, hot = true, ...p }) => (
  <G {...p}>
    <rect x={-222} y={-166} width={444} height={350} rx={26} fill={c.ink} opacity={0.13} transform="translate(10 14)" />
    <rect x={-222} y={-170} width={444} height={350} rx={26} fill={c.white} />
    <path d="M -222 -80 L -222 -144 Q -222 -170 -196 -170 L 196 -170 Q 222 -170 222 -144 L 222 -80 Z" fill={hot ? c.red : c.grey} />
    <text x={0} y={-104} textAnchor="middle" fontFamily={price} fontWeight={800} fontSize={66} letterSpacing={1} fill={c.white}>{head}</text>
    <Price value={value} size={262} y={140} />
  </G>
);

export const Hen: React.FC<P & { tone?: Tone; ghost?: boolean; look?: number }> = ({ tone = "white", ghost, look = 0, ...p }) => {
  const [main, dark] = tone === "white" ? ["#FFFDF7", "#E3D6C3"] : ["#D9905A", "#B36B3B"];
  const body = "M -50 8 C -66 -22 -60 -52 -46 -60 C -38 -40 -22 -28 0 -28 C 6 -46 10 -72 34 -72 C 53 -72 58 -54 55 -40 C 53 -8 46 38 2 40 C -28 41 -44 28 -50 8 Z";
  if (ghost) return <G {...p}><path d={body} fill="none" stroke={c.ink} strokeWidth={4.5} strokeDasharray="11 10" strokeLinecap="round" /></G>;
  return (
    <G {...p}>
      <path d="M -10 38 L -12 62 M 14 38 L 16 62 M -22 63 L -4 63 M 6 63 L 26 63" stroke={c.yolkDeep} strokeWidth={5.5} strokeLinecap="round" />
      <g transform={`rotate(${look} 30 -40)`}>
        <circle cx={24} cy={-76} r={8} fill={c.red} /><circle cx={35} cy={-81} r={9} fill={c.red} /><circle cx={46} cy={-76} r={7.5} fill={c.red} />
      </g>
      <path d={body} fill={main} />
      <path d="M 54 -56 L 72 -47 L 54 -40 Z" fill={c.yolkDeep} />
      <ellipse cx={55} cy={-30} rx={6} ry={10} fill={c.red} />
      <circle cx={41} cy={-52} r={4.2} fill={c.ink} />
      <path d="M -28 2 C -16 -18 16 -16 23 2 C 13 24 -14 24 -28 2 Z" fill={dark} />
    </G>
  );
};

export const Toast: React.FC<P & { bite?: boolean }> = ({ bite, ...p }) => (
  <G {...p}>
    <path d="M -50 60 L -50 -6 C -78 -16 -74 -66 -30 -66 L 30 -66 C 74 -66 78 -16 50 -6 L 50 60 Q 50 70 40 70 L -40 70 Q -50 70 -50 60 Z" fill="#AD6528" />
    <path d="M -39 56 L -39 -14 C -62 -20 -60 -56 -28 -56 L 28 -56 C 60 -56 62 -20 39 -14 L 39 56 Q 39 60 35 60 L -35 60 Q -39 60 -39 56 Z" fill="#F2C681" />
    <rect x={-17} y={-22} width={34} height={29} rx={6} transform="rotate(-9)" fill="#FFE98F" />
    {bite && <><circle cx={62} cy={-52} r={25} fill={c.teal} /><circle cx={42} cy={-68} r={15} fill={c.teal} /></>}
  </G>
);

/** A raised arm. The hand's palm is at 0,0; the sleeve runs down out of the picture. */
export const Arm: React.FC<P & { skin: string; sleeve: string; cuff: string; flip?: boolean; children?: React.ReactNode }> = ({ skin, sleeve, cuff, flip, children, ...p }) => (
  <G {...p}>
    <G sx={flip ? -1 : 1}>
      <rect x={-23} y={10} width={46} height={110} fill={skin} />
      <rect x={-43} y={104} width={86} height={760} rx={22} fill={sleeve} />
      <rect x={-49} y={86} width={98} height={42} rx={16} fill={cuff} />
      {[[-31, -92, -9], [-10.5, -104, -3], [10.5, -100, 3], [30, -84, 10]].map(([fx, fy, r], i) => <rect key={i} x={fx - 9.5} y={fy} width={19} height={92} rx={9.5} fill={skin} transform={`rotate(${r} ${fx} 0)`} />)}
      <rect x={-41} y={-44} width={82} height={76} rx={30} fill={skin} />
      <rect x={-62} y={-52} width={20} height={66} rx={10} fill={skin} transform="rotate(-34 -46 6)" />
    </G>
    {children}
  </G>
);

export const Pan: React.FC<P & { fry?: number; yolk?: number }> = ({ fry = 0, yolk = 1, ...p }) => (
  <G {...p}>
    <rect x={150} y={-15} width={330} height={34} rx={17} fill="#2A2F33" />
    <ellipse cx={0} cy={12} rx={176} ry={66} fill="#1D2225" />
    <ellipse cx={0} cy={0} rx={176} ry={66} fill="#3A4146" />
    <ellipse cx={0} cy={2} rx={154} ry={54} fill="#23282B" />
    {fry > 0 && (
      <g transform={`scale(${clamp(fry)} ${clamp(fry)})`}>
        <path d="M -104 4 C -118 -22 -70 -40 -40 -36 C -10 -48 40 -46 62 -32 C 104 -28 118 0 92 16 C 74 38 28 32 0 38 C -40 44 -92 34 -104 4 Z" fill="#FFFDF6" />
        <ellipse cx={-4} cy={-8} rx={42 * yolk} ry={24 * yolk} fill={c.yolk} />
        <ellipse cx={-16} cy={-15} rx={11} ry={5} fill="#FFE7A0" />
      </g>
    )}
  </G>
);

export const Label: React.FC<P & { children: string; size?: number; color?: string; weight?: number; anchor?: "start" | "middle" | "end"; font?: string }> = ({ children, size = 40, color = c.ink, weight = 700, anchor = "middle", font = text, ...p }) => (
  <G {...p}><text textAnchor={anchor} fontFamily={font} fontWeight={weight} fontSize={size} fill={color}>{children}</text></G>
);
