import React from "react";
import { evolvePath, getLength, getPointAtLength, getTangentAtLength } from "@remotion/paths";
import { color, font } from "../theme";
import { at, said } from "../script";
import { clamp, during, easeIn, easeInOut, easeOut, linear, mix, pop, ramp, ring } from "../motion";
import { cast, desk, echoes, freeFloor, GAP, GLASS_X, home, laneX, room, rounds, route } from "../room";
import { RobotTop } from "../parts/Robot";
import { Tag } from "../parts/Tag";

const SPIN = said(4).from;
const DRIVE = at(8, "robot");
const BUMP = DRIVE + 1.35;
const MARK = at(11, "mark");
const TEACH = at(12, "teach");
const CHECKLIST = said(13).from - 0.75;

type Frame = { x: number; y: number; s: number };
const between = (a: Frame, b: Frame, k: number): Frame => ({ x: mix(a.x, b.x, k), y: mix(a.y, b.y, k), s: mix(a.s, b.s, k) });

/** Three and a half turns, slow at first so that the first echoes can be seen one by one. */
const turned = (t: number) => 2 * Math.PI * 3.6 * clamp((t - SPIN) / 4.1) ** 1.35;

const Furniture: React.FC<{ map?: boolean }> = ({ map }) => (
  <g fill={map ? "none" : "#E4E6DC"} stroke={map ? "none" : color.deep} strokeWidth={5}>
    <rect {...desk} rx={10} />
    <circle cx={rounds[0].x} cy={rounds[0].y} r={rounds[0].r} fill={map ? "none" : color.deep} />
    <circle cx={rounds[1].x} cy={rounds[1].y} r={rounds[1].r} />
  </g>
);

const Card: React.FC<{ frame: Frame; title: string; children: React.ReactNode; opacity?: number }> = ({ frame: { x, y, s }, title, children, opacity = 1 }) => (
  <g opacity={opacity}>
    <rect x={x - 34} y={y - 84} width={room.width * s + 68} height={room.height * s + 118} rx={20} fill={color.card} stroke={color.border} strokeWidth={2} />
    <text x={x} y={y - 32} fontFamily={font} fontWeight={700} fontSize={34} letterSpacing={-0.4} fill={color.ink}>{title}</text>
    <g transform={`translate(${x} ${y}) scale(${s})`}>{children}</g>
  </g>
);

const Glass: React.FC<{ show: number; wobble?: number }> = ({ show, wobble = 0 }) =>
  show <= 0 ? null : (
    <g opacity={clamp(show * 2)}>
      <path d={`M ${GLASS_X} ${room.height / 2 - (room.height / 2) * show} Q ${GLASS_X + wobble} ${room.height / 2} ${GLASS_X} ${room.height / 2 + (room.height / 2) * show}`} fill="none" stroke={color.glass} strokeWidth={16} opacity={0.35} />
      {[-7, 7].map((d) => (
        <path key={d} d={`M ${GLASS_X + d} ${room.height / 2 - (room.height / 2) * show} Q ${GLASS_X + d + wobble} ${room.height / 2} ${GLASS_X + d} ${room.height / 2 + (room.height / 2) * show}`} fill="none" stroke={color.glass} strokeWidth={4} />
      ))}
    </g>
  );

const Echoes: React.FC<{ t: number; r: number; flash?: number }> = ({ t, r, flash = 0 }) => {
  const seen = turned(t);
  return (
    <g fill={color.green}>
      {echoes.map((p, i) => {
        const age = seen - p.angle;
        if (age <= 0) return null;
        const behind = p.x > GLASS_X ? flash : 0;
        return <circle key={i} cx={p.x} cy={p.y} r={r * (1 + 1.6 * Math.max(0, 1 - age * 2.2) + 0.9 * behind)} />;
      })}
    </g>
  );
};

/** Light pulses in a fan, there and back. They cross the glass and turn round at the wall. */
const Fan: React.FC<{ t: number }> = ({ t }) => {
  const rays = [-0.3, -0.2, -0.1, 0, 0.1, 0.2, 0.3].map((a) => ({ a, end: cast(home, a) }));
  const volleys: [number, number, number][] = [
    [at(5, "glass") - 0.2, at(5, "through") + 0.25, 0],
    [at(6, "echo") - 0.55, at(6, "echo") + 0.35, at(6, "behind") + 0.35],
  ];
  return (
    <g>
      {rays.map(({ a, end }) =>
        volleys.map(([go, there, home2], v) => {
          const out = ramp(t, go, there, linear);
          const back = home2 ? ramp(t, there + 0.05, home2, linear) : 0;
          const fade = 1 - ramp(t, (home2 || there) + 0.1, (home2 || there) + 0.5);
          if (out <= 0 || fade <= 0) return null;
          const k = back > 0 ? 1 - back : out;
          const x = mix(home.x, end.x, k);
          const y = mix(home.y, end.y, k);
          return (
            <g key={`${a}${v}`} opacity={fade}>
              <line x1={home.x} y1={home.y} x2={mix(home.x, end.x, out)} y2={mix(home.y, end.y, out)} stroke={color.green} strokeWidth={3} strokeDasharray="2 12" strokeLinecap="round" opacity={0.75} />
              {back <= 0 && out < 1 && <circle cx={x} cy={y} r={9} fill={color.green} />}
              {back > 0 && back < 1 && <circle cx={x} cy={y} r={9} fill={color.card} stroke={color.green} strokeWidth={5} />}
            </g>
          );
        }),
      )}
    </g>
  );
};

const Beam: React.FC<{ t: number }> = ({ t }) => {
  const k = during(t, SPIN, SPIN + 4.4, 0.35);
  if (k <= 0) return null;
  const now = turned(t);
  const wide = Math.min(0.9, now);
  const fan = Array.from({ length: 25 }, (_, i) => cast(home, now - wide * (1 - i / 24)));
  return (
    <g opacity={k}>
      {fan.slice(1).map((p, i) => (
        <polygon key={i} points={`${home.x},${home.y} ${fan[i].x},${fan[i].y} ${p.x},${p.y}`} fill={color.green} opacity={0.26 * ((i + 1) / 24) ** 2} />
      ))}
      <line x1={home.x} y1={home.y} x2={fan[24].x} y2={fan[24].y} stroke={color.green} strokeWidth={5} strokeLinecap="round" />
    </g>
  );
};

const Walls: React.FC = () => <rect x={-7} y={-7} width={room.width + 14} height={room.height + 14} rx={8} fill="none" stroke={color.deep} strokeWidth={14} />;

/** The marker a technician draws with. */
const Pen: React.FC<{ x: number; y: number; show: number }> = ({ x, y, show }) => (
  <g transform={`translate(${x} ${y}) rotate(38) scale(1.25)`} opacity={show}>
    <path d="M 0 0 L -13 -30 H 13 Z" fill={color.deep} />
    <rect x={-13} y={-112} width={26} height={84} rx={4} fill={color.green} />
    <rect x={-13} y={-126} width={26} height={18} rx={6} fill={color.deep} />
  </g>
);

const Check: React.FC<{ k: number; r?: number }> = ({ k, r = 34 }) => (
  <g transform={`scale(${k})`}>
    <circle r={r} fill={color.green} />
    <path d={`M ${-r * 0.42} ${r * 0.04} L ${-r * 0.1} ${r * 0.36} L ${r * 0.46} ${-r * 0.32}`} fill="none" stroke="#FFFFFF" strokeWidth={r * 0.22} strokeLinecap="round" strokeLinejoin="round" />
  </g>
);

export const PlanStory: React.FC<{ t: number }> = ({ t }) => {
  if (t < 15.7) return null;
  const arrive = ramp(t, 15.95, 16.6, easeOut);
  const split = ramp(t, 20.75, 21.6);
  const alone = ramp(t, 33.6, 34.45);
  const list = ramp(t, CHECKLIST, CHECKLIST + 0.8);

  const whole: Frame = { x: 336, y: 158, s: 1.04 };
  const left: Frame = { x: 66, y: 254, s: 0.7 };
  const right: Frame = { x: 1014, y: 254, s: 0.7 };
  const roomFrame = between(whole, left, split);
  const mapFrame = between(between({ ...right, x: 2100 }, right, split), whole, alone);
  const listed = between(mapFrame, { x: 94, y: 210, s: 0.82 }, list);

  // The robot drives on, and meets the glass.
  const go = ramp(t, DRIVE, BUMP, easeIn);
  const crash = GLASS_X - 8 - 56;
  const knock = ring(t, BUMP, 3.5, 6);
  const wrongX = t < BUMP ? mix(home.x, crash, go) : crash - 26 * (1 - Math.exp(-8 * (t - BUMP)));
  const sorry = t > BUMP;

  // The lesson: mark the glass, then follow the taught route.
  const marked = ramp(t, MARK - 0.05, MARK + 0.75);
  const missing = pop(t, at(11, "glass"), 9) * (1 - ramp(t, MARK - 0.15, MARK + 0.15));
  const scan = ramp(t, said(10).from - 0.1, said(10).to + 0.65, easeInOut);
  const taught = ramp(t, TEACH - 0.1, TEACH + 1.5);
  const length = getLength(route);
  const driven = ramp(t, TEACH + 0.7, 49.9, easeInOut);
  const p = getPointAtLength(route, length * driven) ?? home;
  const d = getTangentAtLength(route, Math.max(0.5, Math.min(length - 0.5, length * driven))) ?? { x: 1, y: 0 };
  const heading = (Math.atan2(d.y, d.x) * 180) / Math.PI;
  const gap = pop(t, at(12, "one") - 0.05, 9);
  const fix = t >= 33.9;
  const rows: [string, number][] = [
    ["Check the map", said(13).from],
    ["Keep the gap", said(14).from],
    ["Test on site", said(15).from],
  ];

  return (
    <g opacity={arrive}>
      <g transform={`translate(960 498) scale(${mix(1.35, 1, arrive)}) translate(-960 -498)`}>
        {alone < 1 && (
          <Card frame={{ ...roomFrame, x: roomFrame.x - 1000 * alone }} title={split > 0.5 ? "The lobby" : "The lobby from above"} opacity={1 - alone}>
            <rect width={room.width} height={room.height} fill="#FBFBF9" />
            <Furniture />
            <Beam t={t} />
            <Echoes t={t} r={split > 0.02 ? 6 : 5.500} flash={during(t, at(6, "comes") - 0.1, at(6, "behind") + 0.6, 0.3)} />
            <Fan t={t} />
            <Glass show={ramp(t, at(5, "clear") - 0.1, at(5, "clear") + 0.5, easeOut)} wobble={34 * ring(t, BUMP, 5, 5)} />
            <Walls />
            <g transform={`translate(${wrongX} ${home.y}) scale(${1 - 0.12 * Math.max(0, knock)} 1)`}>
              <RobotTop spin={turned(t)} />
            </g>
            {sorry && [-0.9, -0.3, 0.3, 0.9].map((a) => {
              const k = clamp((t - BUMP) / 0.45);
              return <line key={a} x1={GLASS_X - 22 - Math.cos(a) * 60 * easeOut(k)} y1={home.y + Math.sin(a) * 130 * easeOut(k)} x2={GLASS_X - 22 - Math.cos(a) * 88 * easeOut(k)} y2={home.y + Math.sin(a) * 178 * easeOut(k)} stroke={color.warn} strokeWidth={10} strokeLinecap="round" opacity={1 - ramp(t, BUMP + 0.5, BUMP + 0.9)} />;
            })}
            <Tag x={GLASS_X} y={58} size={42} tone="glass" show={pop(t, at(5, "glass"), 9)}>Glass wall</Tag>
          </Card>
        )}

        {split > 0 && (
          <Card frame={listed} title="The robot's map">
            <rect width={room.width} height={room.height} rx={6} fill={color.unknown} />
            <clipPath id="known">
              <rect x={0} y={0} width={mix(room.width, GLASS_X, marked)} height={room.height} />
            </clipPath>
            <polygon points={freeFloor} fill="#FFFFFF" clipPath={marked > 0 ? "url(#known)" : undefined} />
            {taught > 0 && <path d={route} fill="none" stroke={color.leaf} strokeWidth={92} strokeLinecap="round" strokeLinejoin="round" {...evolvePath(driven, route)} />}
            <Echoes t={t} r={6} flash={during(t, at(6, "comes") - 0.1, at(6, "behind") + 0.6, 0.3)} />
            <g opacity={during(t, said(7).from, said(8).from + 0.15)}>
              <rect x={GLASS_X - 190} y={150} width={380} height={340} rx={24} fill={color.leaf} opacity={0.9} />
              <Tag x={GLASS_X} y={320} size={46} show={pop(t, at(7, "open") - 0.05, 9)} tone="green">Open floor?</Tag>
            </g>
            <line x1={GLASS_X} y1={10} x2={GLASS_X} y2={room.height - 10} stroke={color.warn} strokeWidth={10} strokeDasharray="4 26" strokeLinecap="round" opacity={clamp(ramp(t, at(7, "where"), at(7, "where") + 0.3) * (1 - alone) + missing)} />
            {go > 0 && !fix && <line x1={home.x} y1={home.y} x2={mix(home.x, 1090, ramp(t, DRIVE - 0.4, DRIVE + 0.5))} y2={home.y} stroke={color.green} strokeWidth={9} strokeDasharray="2 22" strokeLinecap="round" />}
            {scan > 0 && scan < 1 && (
              <g transform={`translate(${room.width * scan} 0)`}>
                <rect x={-170} y={0} width={170} height={room.height} fill={color.green} opacity={0.12} />
                <line x1={0} y1={0} x2={0} y2={room.height} stroke={color.green} strokeWidth={8} />
              </g>
            )}
            {marked > 0 && <line x1={GLASS_X} y1={0} x2={GLASS_X} y2={room.height * marked} stroke={color.green} strokeWidth={18} strokeLinecap="round" />}
            {taught > 0 && <path d={route} fill="none" stroke={color.green} strokeWidth={8} strokeLinecap="round" strokeDasharray="2 20" opacity={0.95} mask="url(#taught)" />}
            {taught > 0 && taught < 1 && (
              <mask id="taught" maskUnits="userSpaceOnUse" x={-50} y={-50} width={1300} height={740}>
                <path d={route} fill="none" stroke="#FFFFFF" strokeWidth={40} {...evolvePath(taught, route)} />
              </mask>
            )}
            <g transform={fix ? `translate(${p.x} ${p.y}) rotate(${driven > 0 ? heading : 0})` : `translate(${wrongX} ${home.y}) scale(${1 - 0.12 * Math.max(0, knock)} 1)`}>
              <RobotTop spin={t * 9} />
            </g>
            <Tag x={GLASS_X} y={room.height / 2} size={44} show={missing} tone="warn">The glass is missing</Tag>
            {gap > 0 && (
              <g opacity={clamp(gap)}>
                <rect x={laneX + 46} y={0} width={GAP - 9} height={room.height} fill={color.warn} opacity={0.16} />
                <line x1={laneX + 52} y1={330} x2={GLASS_X - 15} y2={330} stroke={color.deep} strokeWidth={7} />
                {[laneX + 50, GLASS_X - 13].map((x) => <line key={x} x1={x} y1={308} x2={x} y2={352} stroke={color.deep} strokeWidth={7} strokeLinecap="round" />)}
                <Tag x={GLASS_X + 165} y={330} size={50} show={gap}>
                  <div style={{ textAlign: "center" }}>
                    1 to 2 ft<div style={{ fontSize: 32, fontWeight: 600, color: color.mute, marginTop: 10 }}>30 to 60 cm</div>
                  </div>
                </Tag>
              </g>
            )}
            <Tag x={GLASS_X + 145} y={64} size={40} show={pop(t, MARK + 0.6, 9)} tone="green">Glass wall</Tag>
            <Pen x={GLASS_X} y={room.height * marked} show={during(t, MARK - 0.35, MARK + 1.15, 0.2)} />
          </Card>
        )}

        {rows.map(([text, when], i) => {
          const k = pop(t, when - 0.1, 9);
          if (k <= 0) return null;
          return (
            <g key={text} transform={`translate(${1190 + (1 - clamp(k)) * 60} ${300 + i * 150})`} opacity={clamp(k * 1.5)}>
              <Check k={k} r={38} />
              <text x={70} y={19} fontFamily={font} fontWeight={800} fontSize={58} letterSpacing={-1.500} fill={color.ink}>{text}</text>
            </g>
          );
        })}
      </g>
    </g>
  );
};
export const gapInMeters = GAP / 140;
