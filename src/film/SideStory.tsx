import React from "react";
import { color, font, size } from "../theme";
import { at, said, sentences } from "../script";
import { clamp, during, easeIn, easeInOut, easeOut, linear, mix, pop, ramp, ring } from "../motion";
import { LIDAR_HEIGHT, RobotSide } from "../parts/Robot";
import { Tag } from "../parts/Tag";

const FLOOR = 800;
const PANE = 1250; // where the glass stands
const WALL = 1500; // where the solid wall stands
const START = 500; // the robot measures from here
const BUMP = 2.3;
const EYE = FLOOR - LIDAR_HEIGHT;

const fire = at(2, "fires");
const hit = fire + 1.15;
const heard = at(2, "echo") + 0.1;

const Lobby: React.FC = () => (
  <g>
    {[150, 560, 970].map((x) => (
      <g key={x}>
        <rect x={x} y={250} width={330} height={400} rx={14} fill="#FFFFFF" stroke="#E7E8E1" strokeWidth={4} />
        <path d={`M ${x + 2} 560 l 70 -60 l 60 30 l 90 -110 l 106 120 v 108 h -326 z`} fill="#F1F2EC" />
        <line x1={x + 165} y1={250} x2={x + 165} y2={650} stroke="#E7E8E1" strokeWidth={4} />
      </g>
    ))}
    <rect x={-400} y={FLOOR} width={3200} height={700} fill={color.floor} />
    <rect x={-400} y={FLOOR} width={3200} height={5} fill={color.line} />
    <g transform={`translate(92 ${FLOOR})`}>
      <path d="M -30 0 l -8 -70 h 76 l -8 70 z" fill="#DADCD1" />
      {[-52, -22, 8, 38].map((a) => (
        <path key={a} d="M 0 -66 q -24 -70 0 -132 q 24 62 0 132 z" fill="#C9D9CB" transform={`rotate(${a} 0 -66)`} />
      ))}
    </g>
  </g>
);

const Pane: React.FC<{ t: number }> = ({ t }) => {
  const up = ramp(t, 3.35, 4.15, easeIn) * 760;
  if (up > 750) return null;
  const bend = 20 * ring(t, BUMP, 5, 4.500);
  const seen = mix(0.3, 1, ramp(t, BUMP, BUMP + 0.1));
  const top = 170;
  const side = (x: number) => `M ${x} ${top} Q ${x + bend} ${(top + FLOOR) / 2} ${x} ${FLOOR}`;
  const shine = ramp(t, BUMP + 0.02, BUMP + 0.85, easeOut);
  return (
    <g transform={`translate(0 ${-up})`}>
      <clipPath id="pane">
        <path d={`M ${PANE} ${top} Q ${PANE + bend} ${(top + FLOOR) / 2} ${PANE} ${FLOOR} h 26 Q ${PANE + 26 + bend} ${(top + FLOOR) / 2} ${PANE + 26} ${top} z`} />
      </clipPath>
      <g opacity={seen}>
        <rect x={PANE - 30} y={top} width={90} height={FLOOR - top} fill={color.glass} opacity={0.32} clipPath="url(#pane)" />
        <path d={side(PANE)} stroke={color.glass} strokeWidth={5} fill="none" />
        <path d={side(PANE + 26)} stroke={color.glass} strokeWidth={5} fill="none" />
        <rect x={PANE - 40} y={mix(FLOOR + 40, top - 240, shine)} width={110} height={170} fill="#FFFFFF" opacity={0.95} clipPath="url(#pane)" transform={`skewY(0)`} />
      </g>
      <rect x={PANE - 20} y={FLOOR - 13} width={66} height={13} rx={3} fill={color.soft} />
    </g>
  );
};

/** The question, one word at a time. */
const Title: React.FC<{ t: number }> = ({ t }) => {
  const out = ramp(t, 3.300, 3.700, easeIn);
  if (out >= 1) return null;
  return (
    <foreignObject x={150} y={56} width={1500} height={200} style={{ overflow: "visible" }}>
      <div style={{ fontFamily: font, fontWeight: 800, fontSize: 82, letterSpacing: -2.6, color: color.ink, opacity: 1 - out, transform: `translateY(${-40 * out}px)`, whiteSpace: "nowrap" }}>
        {sentences[0].map((w, i) => {
          const k = pop(t, w.s - 0.08, 11);
          const glass = w.w === "glass";
          return (
            <span key={i} style={{ display: "inline-block", marginRight: 22, opacity: clamp(k * 1.5), transform: `translateY(${(1 - k) * 34}px)`, color: glass ? "#2B7F95" : undefined }}>
              {w.w}
            </span>
          );
        })}
      </div>
    </foreignObject>
  );
};

const Pulse: React.FC<{ t: number }> = ({ t }) => {
  const x0 = START + 34;
  const out = ramp(t, fire, hit, linear);
  const back = ramp(t, hit, heard, linear);
  const flash = clamp(1 - (t - hit) / 0.7);
  return (
    <g>
      <defs>
        <linearGradient id="tail" x1="0" x2="1">
          <stop offset="0" stopColor={color.green} stopOpacity={0} />
          <stop offset="1" stopColor={color.green} />
        </linearGradient>
      </defs>
      {out > 0 && t < heard && <line x1={x0} y1={EYE} x2={mix(x0, WALL, out)} y2={EYE} stroke={color.green} strokeWidth={4} strokeDasharray="3 16" strokeLinecap="round" opacity={0.6} />}
      {out > 0 && out < 1 && (
        <g transform={`translate(${mix(x0, WALL, out)} ${EYE})`}>
          <rect x={-190 * Math.min(1, out * 4)} y={-9} width={190 * Math.min(1, out * 4)} height={18} rx={9} fill="url(#tail)" />
          <circle r={14} fill={color.green} />
        </g>
      )}
      {t > hit && flash > 0 && [0, 0.18].map((d) => <circle key={d} cx={WALL} cy={EYE} r={20 + 130 * easeOut(clamp((t - hit - d) / 0.7))} fill="none" stroke={color.green} strokeWidth={7 * flash} opacity={flash} />)}
      {back > 0 && back < 1 && (
        <g transform={`translate(${mix(WALL, x0, back)} ${EYE})`}>
          {[0, 26, 52].map((d, i) => (
            <path key={d} d={`M ${d + 12} -24 Q ${d - 14} 0 ${d + 12} 24`} fill="none" stroke={color.green} strokeWidth={8 - i * 1.500} strokeLinecap="round" opacity={1 - i * 0.28} />
          ))}
        </g>
      )}
    </g>
  );
};

const Clock: React.FC<{ t: number }> = ({ t }) => {
  const show = pop(t, said(2).from - 0.25, 8);
  if (show <= 0) return null;
  const ns = t < hit ? 10 * ramp(t, fire, hit, linear) : 10 + 10 * ramp(t, hit, heard, linear);
  return (
    <foreignObject x={0} y={78} width={size.width} height={190} style={{ overflow: "visible" }}>
      <div style={{ display: "flex", justifyContent: "center", transform: `translateY(${(1 - show) * -60}px)`, opacity: clamp(show * 1.4) }}>
        <div style={{ background: color.card, border: `2px solid ${color.border}`, borderRadius: 18, padding: "18px 40px 22px", fontFamily: font, textAlign: "center", width: 420 }}>
          <div style={{ fontSize: 28, fontWeight: 600, color: color.mute }}>Time until the echo</div>
          <div style={{ fontSize: 80, fontWeight: 800, letterSpacing: -2, color: t > heard ? color.green : color.ink, fontVariantNumeric: "tabular-nums", lineHeight: 1.1 }}>{ns.toFixed(1)} ns</div>
        </div>
      </div>
    </foreignObject>
  );
};

/** 20 ns x speed of light, halved, is 3 m. Each piece arrives with its word. */
const Sum: React.FC<{ t: number }> = ({ t }) => {
  const pieces: [string, number, boolean?][] = [
    ["20 ns", at(3, "twenty")],
    ["×", at(3, "second")],
    ["speed of light", at(3, "second")],
    ["÷ 2", at(3, "back")],
    ["=", at(3, "wall")],
    ["3 m", at(3, "three"), true],
  ];
  return (
    <foreignObject x={0} y={300} width={size.width} height={130} style={{ overflow: "visible" }}>
      <div style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: 22, fontFamily: font, fontWeight: 700, fontSize: 48, letterSpacing: -0.8 }}>
        {pieces.map(([text, when, result], i) => {
          const k = pop(t, when, 10);
          const bare = text === "×" || text === "=";
          return (
            <div key={i} style={{ opacity: clamp(k * 1.5), transform: `scale(${0.6 + 0.4 * k})`, color: result ? "#FFFFFF" : color.ink, background: bare ? "transparent" : result ? color.green : color.card, border: bare ? "none" : `2px solid ${result ? color.green : color.border}`, borderRadius: 14, padding: bare ? 0 : "8px 24px 11px" }}>
              {text}
            </div>
          );
        })}
      </div>
    </foreignObject>
  );
};

const Arrow: React.FC<{ from: number; to: number; y: number; k: number; label: string }> = ({ from, to, y, k, label }) => {
  if (k <= 0) return null;
  const tip = mix(from, to, easeInOut(clamp(k)));
  const dir = Math.sign(to - from);
  return (
    <g>
      <line x1={from} y1={y} x2={tip - dir * 10} y2={y} stroke={color.green} strokeWidth={6} strokeLinecap="round" />
      <path d={`M ${tip - dir * 24} ${y - 16} L ${tip} ${y} L ${tip - dir * 24} ${y + 16}`} fill="none" stroke={color.green} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" />
      <Tag x={(from + to) / 2} y={y} size={30} show={clamp(k * 1.6 - 0.4)}>{label}</Tag>
    </g>
  );
};

export const SideStory: React.FC<{ t: number }> = ({ t }) => {
  const leave = ramp(t, 15.5, 16.1);
  if (leave >= 1) return null;
  const crash = PANE - 146;
  const x = t < BUMP ? mix(-260, crash, (t + 0.45) / (BUMP + 0.45)) : mix(crash - 52 * (1 - Math.exp(-7 * (t - BUMP))), START, ramp(t, 3.4, 4.5));
  const knock = ring(t, BUMP, 3.2, 6);
  const mood = t > BUMP && t < 3.35 ? "dizzy" : "calm";
  const blink = during(t, 4.95, 5.15, 0.08) + during(t, 9.9, 10.1, 0.08) + during(t, 13.4, 13.6, 0.08);

  const near = ramp(t, 3.8, 4.7) * (1 - ramp(t, 6.0, 6.8));
  const zoom = mix(1, 1.55, near) * mix(1, 0.52, leave);
  const cx = mix(mix(960, 640, near), START, leave);
  const cy = mix(mix(540, 610, near), EYE, leave);
  const wall = mix(2300, WALL, ramp(t, 5.9, 6.8, easeOut));
  const measured = pop(t, at(3, "three"), 9);

  return (
    <g opacity={1 - leave}>
      <g transform={`translate(${mix(960, 560, leave)} 540) scale(${zoom}) translate(${-cx} ${-cy})`}>
        <Lobby />
        <g transform={`translate(${wall} 0)`}>
          <rect x={0} y={120} width={900} height={FLOOR - 120} fill="#E1E3D9" />
          <rect x={0} y={120} width={12} height={FLOOR - 120} fill={color.deep} />
        </g>
        <Pane t={t} />
        <g transform={`translate(${x} ${FLOOR}) scale(${1 - 0.13 * Math.max(0, knock)} ${1 + 0.09 * knock})`}>
          <RobotSide travel={x} mood={mood} blink={blink} glow={t > 3.5 ? 0.5 + 0.5 * Math.sin(t * 7) * during(t, 4.2, 6.4) + ring(t, fire, 0, 5) : 0} spin={t * 9} />
        </g>
        {t > BUMP && t < 3.35 && [0, 1, 2].map((i) => (
          <path key={i} d="M 0 -13 L 4 -4 L 13 0 L 4 4 L 0 13 L -4 4 L -13 0 L -4 -4 Z" fill={color.warn} transform={`translate(${x + Math.cos(t * 6 + i * 2.1) * 88} ${FLOOR - 285 + Math.sin(t * 6 + i * 2.1) * 20})`} opacity={during(t, BUMP + 0.1, 3.35, 0.15)} />
        ))}
        <Tag x={START} y={EYE - 92} size={40} show={pop(t, at(1, "lidar") - 0.05) * (1 - ramp(t, 6.0, 6.3))} tone="green">Lidar</Tag>
        <Pulse t={t} />
        <Arrow from={START + 40} to={WALL - 14} y={EYE - 66} k={ramp(t, at(3, "out"), at(3, "out") + 0.4, linear)} label="out" />
        <Arrow from={WALL - 14} to={START + 40} y={EYE - 14} k={ramp(t, at(3, "back"), at(3, "back") + 0.4, linear)} label="back" />
        {measured > 0 && (
          <g opacity={clamp(measured)}>
            <line x1={START} y1={FLOOR + 62} x2={mix(START, WALL, clamp(measured))} y2={FLOOR + 62} stroke={color.deep} strokeWidth={5} />
            {[START, WALL].map((e) => <line key={e} x1={e} y1={FLOOR + 44} x2={e} y2={FLOOR + 80} stroke={color.deep} strokeWidth={5} strokeLinecap="round" />)}
            <Tag x={(START + WALL) / 2} y={FLOOR + 62} size={36} show={measured}>3 m (10 ft)</Tag>
          </g>
        )}
      </g>
      <Title t={t} />
      <g opacity={1 - leave}>
        <Clock t={t} />
        <Sum t={t} />
      </g>
    </g>
  );
};
