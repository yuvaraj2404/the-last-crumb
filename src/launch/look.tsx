import "@fontsource-variable/bricolage-grotesque";
import "@fontsource-variable/inter";
import React from "react";
import { clamp, pop } from "../motion";

export const c = { night: "#1E1033", coral: "#FF6A3D", cream: "#FFF6E9", lilac: "#CDB8FF", mint: "#22B07D", mintSoft: "#D8F6E8", gold: "#FFC53D", goldDark: "#E09A12", grey: "#7A6F8A", line: "#EADFD2", card: "#FFFFFF" } as const;
export const display = "'Bricolage Grotesque Variable', 'Bricolage Grotesque', sans-serif";
export const ui = "'Inter Variable', Inter, sans-serif";

/** Words that land one after another. `at` is the time of each word. */
export const Say: React.FC<{ t: number; words: [string, number][]; size?: number; color?: string; align?: "center" | "left"; accent?: string; gone?: number }> = ({ t, words, size = 170, color = c.night, align = "center", accent, gone = 0 }) => (
  <div style={{ fontFamily: display, fontWeight: 800, fontSize: size, lineHeight: 0.98, letterSpacing: -size * 0.045, color, textAlign: align, opacity: 1 - gone, transform: `translateY(${-90 * gone}px)` }}>
    {words.map(([w, at], i) => {
      if (w === "|") return <br key={i} />;
      const k = pop(t, at, 11);
      const hot = w.startsWith("*");
      return (
        <span key={i} style={{ display: "inline-block", margin: `0 ${size * 0.115}px`, opacity: clamp(k * 2), transform: `translateY(${(1 - k) * size * 0.55}px) rotate(${(1 - clamp(k)) * 7}deg)`, color: hot ? accent ?? c.coral : undefined }}>
          {hot ? w.slice(1) : w}
        </span>
      );
    })}
  </div>
);

/** The coin of the brand: two pence, with a smile. `turn` spins it. */
export const Coin: React.FC<{ size: number; turn?: number }> = ({ size, turn = 0 }) => {
  const w = Math.cos(turn);
  const face = Math.abs(w);
  return (
    <svg width={size} height={size} viewBox="-60 -60 120 120" style={{ overflow: "visible", display: "block" }}>
      <ellipse cx={-7 * Math.sin(turn)} cy={3} rx={Math.max(6, 56 * face)} ry={56} fill={c.goldDark} />
      <g transform={`scale(${Math.max(0.06, face)} 1)`}>
        <circle r={55} fill={c.gold} />
        <circle r={43} fill="none" stroke={c.goldDark} strokeWidth={5} />
        <circle cx={-14} cy={-10} r={6} fill={c.night} />
        <circle cx={14} cy={-10} r={6} fill={c.night} />
        <path d="M -17 9 Q 0 27 17 9" fill="none" stroke={c.night} strokeWidth={7} strokeLinecap="round" />
      </g>
    </svg>
  );
};

export const Cursor: React.FC<{ x: number; y: number; press?: number }> = ({ x, y, press = 0 }) => (
  <svg width={70} height={70} viewBox="0 0 70 70" style={{ position: "absolute", left: x, top: y, transform: `scale(${1 - 0.16 * press})`, transformOrigin: "12px 8px", filter: "drop-shadow(0 8px 14px rgba(30,16,51,.35))" }}>
    <path d="M 12 8 L 12 52 L 24 41 L 32 60 L 41 56 L 33 38 L 49 37 Z" fill={c.night} stroke="#FFFFFF" strokeWidth={4} strokeLinejoin="round" />
  </svg>
);
