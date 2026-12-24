import React from "react";
import { AbsoluteFill, Audio, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { color, font, size } from "../theme";
import { easeOut, mix, pop, ramp } from "../motion";
import { RobotSide } from "../parts/Robot";
import { Captions } from "../parts/Captions";
import { SideStory } from "./SideStory";
import { PlanStory } from "./PlanStory";

export const SECONDS = 54.5;
const END = 50.5;

/** The same robot, now with a map that knows about the glass: it stops in time. */
const EndCard: React.FC<{ t: number }> = ({ t }) => {
  const k = ramp(t, END, END + 0.45, easeOut);
  if (k <= 0) return null;
  const x = mix(-260, 860, ramp(t, END + 0.1, END + 1.7, easeOut));
  const proud = t > END + 1.75;
  const hop = proud ? Math.abs(Math.sin((t - END - 1.75) * 7)) * 16 * Math.exp(-2.2 * (t - END - 1.75)) : 0;
  const tick = pop(t, END + 1.8, 9);
  return (
    <AbsoluteFill style={{ background: color.paper, opacity: ramp(t, END, END + 0.2) }}>
      <svg viewBox={`0 0 ${size.width} ${size.height}`} width={size.width} height={size.height}>
        <rect y={760} width={size.width} height={320} fill={color.floor} />
        <rect y={760} width={size.width} height={5} fill={color.line} />
        <rect x={1240} y={420} width={26} height={340} fill={color.glass} opacity={0.32} />
        {[1240, 1266].map((v) => <line key={v} x1={v} y1={420} x2={v} y2={760} stroke={color.glass} strokeWidth={5} />)}
        <rect x={1220} y={747} width={66} height={13} rx={3} fill={color.soft} />
        <g transform={`translate(${x} ${760 - hop})`}>
          <RobotSide travel={x} mood={proud ? "happy" : "calm"} spin={t * 9} glow={0.35} />
        </g>
        <g transform={`translate(1253 356) scale(${tick})`}>
          <circle r={36} fill={color.green} />
          <path d="M -15 1 L -4 13 L 16 -11" fill="none" stroke="#FFFFFF" strokeWidth={8} strokeLinecap="round" strokeLinejoin="round" />
        </g>
      </svg>
      <div style={{ position: "absolute", top: 96, left: 0, right: 0, textAlign: "center", fontFamily: font, color: color.ink, transform: `translateY(${(1 - k) * 30}px)` }}>
        <div style={{ fontSize: 80, fontWeight: 800, letterSpacing: -2.4 }}>Velvet Frames</div>
        <div style={{ fontSize: 36, fontWeight: 600, color: color.mute, marginTop: 8 }}>Short explainers, built in code</div>
      </div>
      <div style={{ position: "absolute", bottom: 70, left: 0, right: 0, textAlign: "center", fontFamily: font, fontSize: 28, fontWeight: 500, color: color.mute }}>
        Sample film. Facts from the Service Robot Co. blog, “Glass Wall Office Lobbies”.
      </div>
    </AbsoluteFill>
  );
};

export const GlassWalls: React.FC<{ sound?: boolean }> = ({ sound = true }) => {
  const t = useCurrentFrame() / useVideoConfig().fps;
  return (
    <AbsoluteFill style={{ background: color.paper }}>
      <svg viewBox={`0 0 ${size.width} ${size.height}`} width={size.width} height={size.height}>
        <SideStory t={t} />
        <PlanStory t={t} />
      </svg>
      <Captions t={t} />
      <EndCard t={t} />
      {sound && <Audio src={staticFile("glass-walls.mp3")} />}
    </AbsoluteFill>
  );
};
