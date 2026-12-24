import React from "react";
import { color, font } from "../theme";
import { sentences, Word } from "../script";
import { clamp } from "../motion";

/** Long sentences break at their commas, so a caption is always one short line. */
const lines: Word[][] = sentences.slice(1).flatMap((s) => {
  const out: Word[][] = [[]];
  s.forEach((w, i) => {
    out[out.length - 1].push(w);
    if (s.length > 7 && w.w.endsWith(",") && i < s.length - 1) out.push([]);
  });
  return out;
});

export const Captions: React.FC<{ t: number }> = ({ t }) => {
  const i = lines.findIndex((l, k) => t >= l[0].s - 0.12 && t < Math.min(l[l.length - 1].e + 0.55, (lines[k + 1]?.[0].s ?? Infinity) - 0.12));
  if (i < 0) return null;
  const line = lines[i];
  return (
    <div style={{ position: "absolute", left: 0, right: 0, bottom: 74, textAlign: "center", fontFamily: font, fontWeight: 700, fontSize: 50, letterSpacing: -0.6, opacity: clamp((t - line[0].s + 0.12) / 0.12) }}>
      {line.map((w, k) => {
        const now = t >= w.s - 0.04 && t < (line[k + 1]?.s ?? w.e + 0.2) - 0.04;
        return (
          <span key={k} style={{ color: t >= w.s - 0.04 ? color.ink : "#A3AA9F", display: "inline-block", margin: "0 7px", borderBottom: `6px solid ${now ? color.green : "transparent"}`, paddingBottom: 4 }}>
            {w.w}
          </span>
        );
      })}
    </div>
  );
};
