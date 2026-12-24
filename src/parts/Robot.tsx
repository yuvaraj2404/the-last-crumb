import React from "react";
import { color } from "../theme";
import { clamp } from "../motion";

type Mood = "calm" | "dizzy" | "happy";

const Eyes: React.FC<{ mood: Mood; blink: number }> = ({ mood, blink }) => {
  const stroke = { stroke: "#8BF0A8", strokeWidth: 7, strokeLinecap: "round" as const, fill: "none" };
  if (mood === "dizzy")
    return (
      <g {...stroke}>
        {[38, 78].map((x) => (
          <path key={x} d={`M ${x - 9} -159 l 18 18 M ${x + 9} -159 l -18 18`} />
        ))}
      </g>
    );
  if (mood === "happy")
    return (
      <g {...stroke}>
        {[38, 78].map((x) => (
          <path key={x} d={`M ${x - 10} -145 q 10 -15 20 0`} />
        ))}
      </g>
    );
  const h = 26 * (1 - blink) + 4;
  return (
    <g fill="#8BF0A8">
      {[31, 71].map((x) => (
        <rect key={x} x={x} y={-150 - h / 2} width={14} height={h} rx={7} />
      ))}
    </g>
  );
};

/** A floor-cleaning robot from the side. It stands on y = 0 and faces right. */
export const RobotSide: React.FC<{ travel: number; mood?: Mood; blink?: number; glow?: number; spin?: number }> = ({ travel, mood = "calm", blink = 0, glow = 0, spin = 0 }) => (
  <g>
    <ellipse cx={0} cy={6} rx={150} ry={11} fill={color.deep} opacity={0.1} />
    <path d="M 58 -44 h 62 q 22 0 24 22 l 2 14 h -96 z" fill={color.deep} />
    <g stroke={color.green} strokeWidth={5} strokeLinecap="round">
      {Array.from({ length: 11 }, (_, i) => (
        <line key={i} x1={56 + i * 8.6} y1={-10} x2={56 + i * 8.6 + Math.sin(travel / 9 + i) * 3} y2={-1} />
      ))}
    </g>
    <path d="M -118 -58 V -150 Q -118 -206 -62 -206 H 58 Q 114 -206 114 -150 V -58 Q 114 -36 92 -36 H -96 Q -118 -36 -118 -58 Z" fill={color.card} stroke={color.deep} strokeWidth={7} />
    <path d="M -114.500 -84 H 110.500 V -58 Q 110.500 -39.500 92 -39.500 H -96 Q -114.500 -39.500 -114.500 -58 Z" fill={color.green} />
    <rect x={14} y={-184} width={88} height={68} rx={22} fill={color.deep} />
    <Eyes mood={mood} blink={clamp(blink)} />
    <g stroke={color.border} strokeWidth={6} strokeLinecap="round">
      <line x1={-84} y1={-160} x2={-34} y2={-160} />
      <line x1={-84} y1={-138} x2={-50} y2={-138} />
    </g>
    {[-64, 34].map((x) => (
      <g key={x} transform={`translate(${x} -27) rotate(${(travel / 27) * 57.3})`}>
        <circle r={27} fill={color.deep} />
        <circle r={11} fill={color.soft} />
        <rect x={-2.500} y={-22} width={5} height={11} rx={2.500} fill={color.soft} />
      </g>
    ))}
    <rect x={-34} y={-222} width={68} height={16} rx={6} fill={color.deep} />
    <rect x={-28} y={-250} width={56} height={30} rx={10} fill={color.deep} />
    <rect x={-22} y={-241} width={44} height={9} rx={4.500} fill="#2E4A3A" />
    <rect x={-22 + 17 * (1 + Math.sin(spin))} y={-241} width={10} height={9} rx={4.500} fill="#8BF0A8" />
    <circle cx={0} cy={-236} r={26 + 22 * glow} fill={color.green} opacity={0.25 * glow} />
  </g>
);
export const LIDAR_HEIGHT = 236;

/** The same robot from above, centred on its lidar, facing along +x. */
export const RobotTop: React.FC<{ spin?: number; ghost?: boolean }> = ({ spin = 0, ghost = false }) => (
  <g opacity={ghost ? 0.45 : 1}>
    <circle cx={44} cy={-40} r={15} fill={color.deep} />
    <circle cx={44} cy={40} r={15} fill={color.deep} />
    <rect x={-56} y={-46} width={112} height={92} rx={30} fill={color.card} stroke={color.deep} strokeWidth={6} />
    <path d="M 30 -43 Q 53 -43 53 -16 V 16 Q 53 43 30 43 Q 40 0 30 -43 Z" fill={color.green} />
    <circle r={19} fill={color.deep} />
    <line x1={0} y1={0} x2={Math.cos(spin) * 13} y2={Math.sin(spin) * 13} stroke="#8BF0A8" strokeWidth={6} strokeLinecap="round" />
  </g>
);
