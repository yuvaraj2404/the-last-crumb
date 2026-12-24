import React from "react";
import { color, font } from "../theme";

const tones = {
  plain: { background: color.card, color: color.ink, border: `2px solid ${color.border}` },
  green: { background: color.green, color: "#FFFFFF", border: `2px solid ${color.green}` },
  warn: { background: color.warn, color: "#FFFFFF", border: `2px solid ${color.warn}` },
  glass: { background: "#E8F4F7", color: "#1F5666", border: "2px solid #A9D3DF" },
} as const;

/** A label in a rounded box, centred on (x, y). `show` runs from 0 to about 1. */
export const Tag: React.FC<{ x: number; y: number; show?: number; size?: number; tone?: keyof typeof tones; children: React.ReactNode }> = ({ x, y, show = 1, size = 34, tone = "plain", children }) =>
  show <= 0.01 ? null : (
    <g transform={`translate(${x} ${y}) scale(${0.7 + 0.3 * show})`} opacity={Math.min(1, show * 1.6)}>
      <foreignObject x={-500} y={-70} width={1000} height={140} style={{ overflow: "visible" }}>
        <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center" }}>
          <div style={{ ...tones[tone], fontFamily: font, fontWeight: 700, fontSize: size, lineHeight: 1, padding: `${size * 0.36}px ${size * 0.6}px ${size * 0.4}px`, borderRadius: size * 0.42, whiteSpace: "nowrap" }}>{children}</div>
        </div>
      </foreignObject>
    </g>
  );
