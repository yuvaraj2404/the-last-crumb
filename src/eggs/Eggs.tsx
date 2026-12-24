import React from "react";
import { AbsoluteFill, Audio, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { clamp, during, easeIn, easeInOut, easeOut, linear, mix, pop, ramp, ring } from "../motion";
import { Arm, Carton, c, Egg, G, Hen, Label, Pan, Price, price, seat, Tag, text, Toast, toneOf } from "./look";
import { at, month, PEAK, PRICES, S } from "./data";

export const SECONDS = 67;
/** The upright version for phones uses the same scenes with other places. */
const Tall = React.createContext(false);
const useTall = () => React.useContext(Tall);
const box = (tall: boolean) => (tall ? "0 0 1080 1920" : "0 0 1920 1080");
const FULL = { width: "100%", height: "100%", position: "absolute" as const };
const EGG_IRIS = "M 0 -62 C 30 -62 48 -16 48 13 C 48 42 27 58 0 58 C -27 58 -48 42 -48 13 C -48 -16 -30 -62 0 -62 Z";
const LOST = 10; // the cup that stays empty

/** A scene that opens through the shape of an egg. */
const Scene: React.FC<React.PropsWithChildren<{ t: number; from: number; to: number; bg: string; cx?: number; cy?: number; id: string }>> = ({ t, from, to, bg, cx, cy, id, children }) => {
  const tall = useTall(), ox = cx ?? (tall ? 540 : 960), oy = cy ?? (tall ? 960 : 540);
  if (t < from || t >= to + 0.55) return null;
  const k = ramp(t, from, from + 0.55, easeInOut);
  return (
    <svg viewBox={box(tall)} style={FULL}>
      <defs><clipPath id={id}><path d={EGG_IRIS} transform={`translate(${ox} ${oy}) scale(${0.01 + 34 * k ** 1.6})`} /></clipPath></defs>
      <g clipPath={k < 1 ? `url(#${id})` : undefined}>
        <rect width={1920} height={1920} fill={bg} />
        {children}
      </g>
    </svg>
  );
};

/** 1: the carton, two price tags, and how much is really missing. */
const CartonScene: React.FC<{ t: number }> = ({ t }) => {
  const tall = useTall();
  const land = at(0, "six") + 0.12, second = at(1, "a"), out = at(2, "so") - 0.12;
  const half = at(3, "half"), third = at(4, "third"), one = at(5, "one"), zoom = at(6, "one");
  const value = mix(1.47, 6.23, ramp(t, 0.75, land, (k) => k ** 1.5));
  const leave = ramp(t, out, out + 0.4, easeIn);
  const up = ramp(t, out + 0.1, out + 0.8);
  const near = ramp(t, zoom - 0.25, zoom + 0.9);
  const gone = (i: number): [number, number] | null => {
    // when an egg jumps out, and when it comes back
    if ([3, 9].includes(i)) return [half, third];
    if ([4, 5, 11].includes(i)) return [half, one];
    return i === LOST ? [half, 999] : null;
  };
  const egg = (i: number) => {
    const p = seat(i), g = gone(i), d = (i % 6) * 0.03;
    const hello = 1 - ring(t, 0.05 + d, 2.2, 7) * 0.12;
    if (!g || t < g[0] + d) return <Egg x={p.x} y={p.y} sy={hello} tone={toneOf(i)} />;
    if (t < g[1] + d) {
      const k = clamp((t - g[0] - d) / 0.42);
      const ghost = i === LOST ? mix(0.75 * ramp(t, half + 0.25, half + 0.4), 1, ramp(t, one, one + 0.3, easeOut)) : during(t, g[0] + 0.25, g[1], 0.15) * 0.75;
      return (
        <>
          <Egg x={p.x} y={p.y} ghost o={ghost} />
          {k < 1 && <Egg x={p.x + 40 * k} y={p.y - 420 * k + 180 * k * k} rot={50 * k} s={1 - 0.25 * k} o={1 - ramp(k, 0.6, 1, linear)} tone={toneOf(i)} />}
        </>
      );
    }
    const k = pop(t, g[1] + d, 11);
    return <Egg x={p.x} y={p.y - 260 * (1 - clamp(k, 0, 1.12))} o={clamp(k * 3)} tone={toneOf(i)} />;
  };
  const cupX = seat(LOST).x * 1.12, s = mix(0.86, 1.12, up) * mix(1, 1.42, near);
  const mid = tall ? 540 : 960;
  const x = tall ? mix(540, 540 - cupX * 1.42 + 60, near) : mix(960, 960 - cupX * 1.42 - 205, near), y = tall ? mix(mix(1190, 1090, up), 1180, near) : mix(mix(770, 640, up), 560, near);
  const T = tall ? { a: 540, b: 802, c: 278, m: 540, y: 520, s: 1.0, w: 0.98 } : { a: 960, b: 1290, c: 630, m: 960, y: 225, s: 1, w: 1 };
  const drop = pop(t, 0.18, 8), drop2 = pop(t, second, 8), push = ramp(t, second - 0.25, second + 0.25);
  return (
    <>
      <Carton x={x} y={y} s={s} egg={egg} />
      <G y={(tall ? -900 : -520) * leave}>
        <Tag x={mix(T.a, T.b, push)} y={T.y - (tall ? 800 : 470) * (1 - drop)} rot={ring(t, 0.3, 1.4, 2.6) * 5} s={mix(tall ? 1.35 : 1, T.w, push) + 0.09 * Math.max(0, ring(t, land, 3, 7))} head="March 2025" value={value} />
        {drop2 > 0 && <Tag x={T.c} s={T.w} y={T.y - (tall ? 800 : 470) * (1 - drop2)} rot={-ring(t, second + 0.1, 1.4, 2.8) * 5} head="March 2024" value={2.992} hot={false} />}
        <G x={T.m} y={T.y + (tall ? 235 : 0)} s={pop(t, at(1, "dollars") + 0.2, 10)}><circle r={92} fill={c.ink} /><text y={34} textAnchor="middle" fontFamily={price} fontWeight={800} fontSize={104} fill={c.yolk}>2×</text></G>
      </G>
      {near > 0 && (
        <G x={tall ? 190 : 1165} y={tall ? 318 : 300} s={tall ? 1.12 : 1} o={ramp(t, zoom + 0.25, zoom + 0.55)}>
          <text fontFamily={price} fontWeight={800} fontSize={330} fill={c.red} x={0} y={120}>1</text>
          <text fontFamily={price} fontWeight={800} fontSize={112} fill={c.ink} x={165} y={18}>egg missing</text>
          <text fontFamily={price} fontWeight={800} fontSize={112} fill={c.ink} x={165} y={120}>in every 12</text>
        </G>
      )}
    </>
  );
};

/** 2: twelve hens lay twelve eggs, and then eleven do. */
const HenScene: React.FC<{ t: number }> = ({ t }) => {
  const tall = useTall(), rows = tall ? [430, 800] : [472];
  const lost = at(7, "killed"), cut = at(7, "cut"), eight = at(7, "eight");
  return (
    <>
      {rows.map((y) => (
        <G key={y} y={y - 472}>
          <rect x={0} y={472} width={1920} height={20} fill="#B4865A" /><rect x={0} y={492} width={1920} height={9} fill="#8F6540" />
          <rect x={0} y={640} width={1920} height={26} fill="#D9B27C" /><rect x={0} y={666} width={1920} height={9} fill="#B58B56" />
        </G>
      ))}
      {Array.from({ length: 12 }, (_, i) => {
        const x = tall ? 102 + (i % 6) * 175 : 135 + i * 150, dy = rows[tall && i > 5 ? 1 : 0] - 472, k = pop(t, 16.28 + i * 0.03, 10), mine = i === 7, off = mine ? ramp(t, lost, lost + 0.5) : 0, eggOff = mine ? ramp(t, cut, cut + 0.4) : 0;
        const bob = Math.sin(t * 5 + i * 1.9) > 0.86 ? 9 : 0;
        return (
          <React.Fragment key={i}>
            <G x={x} y={398 + dy + 160 * (1 - k) - (tall ? 8 : 0)} s={tall ? 1.3 : 1.16} o={clamp(k * 3)}>
              {off < 1 && <Hen tone={toneOf(i)} look={mine ? 0 : bob} o={1 - off} />}
              {off > 0 && <Hen ghost o={off} />}
            </G>
            <G x={x} y={597 + dy} s={0.72 * clamp(k)}>
              <Egg tone={toneOf(i)} o={1 - eggOff} />{eggOff > 0 && <Egg ghost o={eggOff} />}
            </G>
          </React.Fragment>
        );
      })}
      <G x={tall ? 540 : 960} y={tall ? 1240 : 905} s={(0.7 + 0.3 * pop(t, eight, 10)) * (tall ? 1.05 : 1)} o={clamp(pop(t, eight, 10) * 3)}>
        <text textAnchor={tall ? "middle" : "end"} x={tall ? 0 : -40} fontFamily={price} fontWeight={800} fontSize={250} fill={c.red}>−8.3%</text>
        <text textAnchor={tall ? "middle" : "start"} x={tall ? 0 : 10} y={tall ? 76 : -92} fontFamily={text} fontWeight={700} fontSize={50} fill={c.ink}>eggs laid in the US,</text>
        <text textAnchor={tall ? "middle" : "start"} x={tall ? 0 : 10} y={tall ? 138 : -30} fontFamily={text} fontWeight={700} fontSize={50} fill={c.ink}>compared with a year before</text>
      </G>
    </>
  );
};

/** 3: the question. Eleven eggs, and each one costs twice as much. */
const DoubleScene: React.FC<{ t: number }> = ({ t }) => {
  const tall = useTall();
  const twice = at(8, "double");
  return (
    <>
      <Label x={tall ? 540 : 960} y={tall ? 470 : 118} size={tall ? 96 : 62} font={price} weight={800}>Price of one egg</Label>
      <Carton x={tall ? 540 : 960} y={tall ? 1060 : 640} s={tall ? 1.13 : 1.2} label="" egg={(i) => {
        const p = seat(i);
        if (i === LOST) return <Egg x={p.x} y={p.y} ghost />;
        const flip = clamp((t - twice - (i % 6) * 0.035) / 0.34), after = flip >= 0.5;
        const k = pop(t, 21.15 + i * 0.03, 11);
        return (
          <>
            <Egg x={p.x} y={p.y} tone={toneOf(i)} />
            <G x={p.x} y={p.y + (i < 6 ? -12 : 4)} s={clamp(k, 0, 1.2) * (1 + 0.16 * Math.sin(Math.PI * flip))} sy={Math.max(0.05, Math.abs(Math.cos(Math.PI * flip)))}>
              <rect x={-43} y={-27} width={86} height={52} rx={12} fill={after ? c.red : c.white} stroke={after ? c.red : c.ink} strokeWidth={4} />
              <text y={16} textAnchor="middle" fontFamily={price} fontWeight={800} fontSize={47} fill={after ? c.white : c.ink}>{after ? "52¢" : "25¢"}</text>
            </G>
          </>
        );
      }} />
    </>
  );
};

const SKIN = ["#F3C39C", "#8E5836", "#E7AC80", "#6C4226", "#F8D5B9", "#C48152", "#9A613C", "#F0BE96", "#7B4B2C", "#E2A274", "#F5CBA8", "#B4744A"];
const SLEEVE: [string, string][] = [["#E23A2E", "#B92A20"], ["#F7E3C4", "#DCC29B"], ["#2F7FD0", "#2363A6"], ["#FFC531", "#D99D12"], ["#8A5FCB", "#6C45A8"], ["#F08AB0", "#CF6890"], ["#23A67A", "#188260"], ["#FF7E3D", "#D85F22"], ["#DDE7EA", "#B5C5CB"], ["#3F4FA8", "#2E3B85"], ["#C9E265", "#A5BF42"], ["#D9485F", "#B23248"]];
const QUITS = 7;

/** 4: the auction. */
const AuctionScene: React.FC<{ t: number }> = ({ t }) => {
  const tall = useTall();
  const climb = at(10, "price"), four = at(11, "four"), five = at(12, "five"), six = at(13, "six"), quit = at(13, "finally"), toast = at(13, "toast"), hand = toast + 0.45;
  const value = t < four ? mix(2.99, 4, ramp(t, climb, four - 0.5, easeOut)) : t < five ? mix(4, 5, ramp(t, five - 0.75, five - 0.1)) : mix(5, 6.23, ramp(t, six - 0.75, quit + 0.05, easeOut));
  const heat = clamp((value - 2.99) / 3.24), sold = t > quit + 0.05;
  const px = (i: number) => (tall ? (i < 6 ? 128 : 52) + (i % 6) * 180 : 135 + i * 150), shelf = tall ? { x: 540, y: 420, gap: 92, s: 0.72 } : { x: 960, y: 236, gap: 130, s: 0.96 };
  const order = tall ? [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] : Array.from({ length: 12 }, (_, i) => i);
  const palm = (i: number) => {
    const k = pop(t, 25.5 + ((i * 5) % 12) * 0.06, 7);
    const strain = Math.sin(t * (6 + (i % 4)) + i * 2.1) * (3 + 9 * heat) * (t > climb && !sold ? 1 : 0.25);
    let y = (tall ? (i < 6 ? 1120 : 1450) : 800) - (i % 3) * 26 - 58 * heat + strain + (tall ? 1000 : 560) * (1 - k);
    if (i === QUITS) y += (tall ? 720 : 620) * ramp(t, quit, quit + 0.35, easeIn) - (tall ? 690 : 520) * pop(t, toast - 0.22, 8);
    return y;
  };
  const buyers = Array.from({ length: 12 }, (_, i) => i).filter((i) => i !== QUITS);
  return (
    <>
      <rect x={shelf.x - shelf.gap * 5.46} y={shelf.y} width={shelf.gap * 10.92} height={20} rx={8} fill="#C99B62" /><rect x={shelf.x - shelf.gap * 5.46} y={shelf.y + 14} width={shelf.gap * 10.92} height={10} rx={5} fill="#9D7442" />
      {t > climb - 1 && (
        <G x={shelf.x} y={tall ? 790 : 520} s={pop(t, climb - 0.95, 9) * (tall ? 1.2 : 1) * (1 + 0.08 * Math.max(0, ring(t, quit + 0.05, 3, 6)))}>
          <Price value={value} size={310} color={sold ? c.yolk : c.white} />
        </G>
      )}
      <Label x={shelf.x - shelf.gap * 5.46} y={shelf.y + 82} anchor="start" size={48} color={c.white} o={during(t, at(9, "eleven"), climb - 1, 0.25)}>11 eggs</Label>
      <Label x={shelf.x} y={tall ? 800 : 520} size={48} color={c.white} o={during(t, at(9, "twelve"), climb - 1.1, 0.25)}>12 shoppers</Label>
      {order.map((i) => (
        <Arm key={i} x={px(i)} y={palm(i)} rot={Math.sin(t * 3 + i * 1.7) * 2.4 * (1 + heat)} skin={SKIN[i]} sleeve={SLEEVE[i][0]} cuff={SLEEVE[i][1]} flip={i % 2 === 1} s={0.98}>
          {i === QUITS && t > toast - 0.4 && <Toast y={-58} rot={-7} s={1.06} />}
        </Arm>
      ))}
      {buyers.map((who, n) => {
        const k0 = pop(t, at(9, "eleven") - 0.12 + n * 0.045, 9);
        const g = clamp((t - hand - n * 0.05) / 0.5), sx = shelf.x + (n - 5) * shelf.gap, sy = shelf.y - 60 * shelf.s - (tall ? 480 : 260) * (1 - clamp(k0, 0, 1.1));
        const e = easeInOut(g);
        return <Egg key={who} x={mix(sx, px(who), e)} y={mix(sy, palm(who) - 26, g * g) - 90 * Math.sin(Math.PI * g)} s={mix(shelf.s, 0.86, e)} rot={360 * e * (n % 2 ? 1 : -1)} o={clamp(k0 * 3)} tone={toneOf(n)} />;
      })}
    </>
  );
};

/** 5: the same story as a demand line. */
const LineScene: React.FC<{ t: number }> = ({ t }) => {
  const tall = useTall(), F = tall ? 1360 : 880; // the floor of the diagram
  const X = (e: number) => (tall ? 268 + (e - 9.6) * 226 : 640 + (e - 9.4) * 235), Y = (p: number) => F - p * (tall ? 126 : 98), L = X(tall ? 9.6 : 9.4), run = tall ? 700 : 830;
  const move = ramp(t, at(14, "how") + 0.05, at(14, "gone") + 0.05), e = mix(12, 11, move), p = mix(2.99, 6.23, move);
  const axes = ramp(t, 41.05, 41.7, easeOut), line = ramp(t, 41.3, 42.0, easeOut), dot = pop(t, 41.75, 10), one = ramp(t, at(14, "eggs"), at(14, "eggs") + 0.35, easeOut), rise = ramp(t, at(15, "how"), at(15, "make"));
  const A: [number, number] = [12.62, 0.98], B: [number, number] = [10.7, 7.2];
  return (
    <>
      <path d={`M ${L} ${F - (tall ? 960 : 760) * axes} L ${L} ${F} L ${L + run * axes} ${F}`} fill="none" stroke={c.ink} strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" />
      <Label x={L} y={tall ? 368 : 92} size={46} o={axes}>Price</Label><Label x={tall ? L + run : L + 858} y={tall ? F + 130 : 896} anchor={tall ? "end" : "start"} size={46} o={axes}>Eggs</Label>
      <path d={`M ${X(A[0])} ${Y(A[1])} L ${mix(X(A[0]), X(B[0]), line)} ${mix(Y(A[1]), Y(B[1]), line)}`} stroke={c.teal} strokeWidth={15} strokeLinecap="round" />
      <Label x={tall ? X(12.1) : X(A[0]) - 20} y={tall ? Y(2.99) - 24 : Y(A[1]) - 66} anchor="start" size={42} color={c.teal} o={ramp(t, 41.9, 42.2)}>Demand</Label>
      <G o={dot}>
        <path d={`M ${X(e)} ${Y(p)} L ${X(e)} ${F} M ${X(e)} ${Y(p)} L ${L} ${Y(p)}`} stroke={c.ink} strokeWidth={5} strokeDasharray="4 15" strokeLinecap="round" />
        <path d={`M ${X(12)} ${Y(2.99)} L ${L} ${Y(2.99)} M ${X(12)} ${Y(2.99)} L ${X(12)} ${F}`} stroke={c.ink} strokeWidth={5} strokeDasharray="4 15" strokeLinecap="round" opacity={0.35} />
        <Price value={2.99} size={104} x={L - 118} y={Y(2.99) + 36} color={c.grey} />
        {move > 0.02 && <Price value={p} size={104} x={L - 118} y={Y(p) + 36} color={c.red} />}
        <Label x={X(12)} y={F + 60} size={56} font={price} weight={800} color={c.grey}>12</Label>
        <Label x={X(11)} y={F + 60} size={56} font={price} weight={800} o={ramp(move, 0.7, 1)}>11</Label>
        <Egg x={X(e)} y={Y(p)} s={0.66} rot={-360 * move} tone="brown" />
      </G>
      {one > 0 && <G o={one}><rect x={mix(X(12), X(11), one)} y={F - 14} width={X(12) - mix(X(12), X(11), one)} height={28} rx={14} fill={c.yolkDeep} /><Label x={X(11.5)} y={F - 34} size={42}>1 egg</Label></G>}
      {rise > 0 && (
        <G>
          <rect x={L - 14} y={mix(Y(2.99), Y(6.23), rise)} width={28} height={Y(2.99) - mix(Y(2.99), Y(6.23), rise)} rx={14} fill={c.red} />
          <G x={tall ? X(11) + 8 : X(11) + 52} y={tall ? Y(6.23) - 30 : Y(6.23) - 6} s={tall ? 0.84 : 1} o={ramp(t, at(15, "one") - 0.1, at(15, "one") + 0.25)}>
            <Toast x={62} y={2} s={0.72} rot={8} />
            <Label x={128} y={-6} anchor="start" size={44}>The price where one</Label><Label x={128} y={46} anchor="start" size={44}>person goes without</Label>
          </G>
        </G>
      )}
    </>
  );
};

const known = PRICES.map((v, m) => [m, v] as const).filter((r): r is readonly [number, number] => r[1] !== null);
const priceAt = (m: number) => {
  const i = Math.max(1, known.findIndex(([k]) => k >= m)), [a, pa] = known[i - 1], [b, pb] = known[i];
  return mix(pa, pb, clamp((m - a) / (b - a)));
};
const WIDE = { x: 210, dx: 19.4, y: 850, dy: 96, pan: 1712, panY: 800, hen: 1392, henY: 734, henS: 1 }, HIGH = { x: 112, dx: 11.6, y: 1230, dy: 128, pan: 905, panY: 1396, hen: 850, henY: 1112, henS: 0.86 };
const place = (d: typeof WIDE) => ({ CX: (m: number) => d.x + m * d.dx, CY: (p: number) => d.y - p * d.dy });
/** How far the egg has rolled when it reaches month m. */
const rolled = (m: number, { CX, CY }: ReturnType<typeof place>) => { let d = 0; for (let k = 0.25; k <= m; k += 0.25) d += Math.hypot(CX(k) - CX(k - 0.25), CY(priceAt(k)) - CY(priceAt(k - 0.25))); return d; };

/** 6: the real prices, with an egg rolling along them. */
const ChartScene: React.FC<{ t: number }> = ({ t }) => {
  const tall = useTall(), D = tall ? HIGH : WIDE, at0 = place(D), { CX, CY } = at0;
  const last = PRICES.length - 1, extra = at(18, "extra"), bump = at(18, "shows") + 0.15, fall = at(18, "price"), end = fall + 1.55, splash = end + 0.42;
  const m = t < fall ? PEAK * ramp(t, 48.25, 49.95, easeInOut) : mix(PEAK, last, ramp(t, fall, end, (k) => k ** 1.7));
  const R = 37, slope = Math.atan2(CY(priceAt(Math.min(last, m + 0.3))) - CY(priceAt(Math.max(0, m - 0.3))), CX(Math.min(last, m + 0.3)) - CX(Math.max(0, m - 0.3)));
  const resting = t > 49.95 && t < fall, tip = resting ? Math.sin((t - 49.95) * 7) * 9 * Math.exp(-(t - 49.95) * 0.55) + ring(t, bump, 3, 3) * 16 : 0;
  const air = clamp((t - end) / (splash - end));
  const ex = CX(m) + (resting || t >= end ? 0 : Math.sin(slope) * R), ey = CY(priceAt(m)) - (resting || t >= end ? R : Math.cos(slope) * R);
  const drawn = known.filter(([k]) => k <= m), solid: string[] = [];
  let path = "";
  drawn.forEach(([k, v], i) => { const gap = i > 0 && k - drawn[i - 1][0] > 1; if (gap) solid.push(`M ${CX(drawn[i - 1][0])} ${CY(drawn[i - 1][1])} L ${CX(k)} ${CY(v)}`); path += `${i === 0 || gap ? "M" : "L"} ${CX(k)} ${CY(v)} `; });
  if (drawn.length) path += `L ${CX(m)} ${CY(priceAt(m))}`;
  const grow = ramp(t, at(17, "hens"), at(17, "months"), linear), henIn = pop(t, at(17, "new"), 9), bye = ramp(t, fall - 0.75, fall - 0.35, easeIn), lay = clamp((t - extra) / (bump - extra));
  const note = (k: number, p: number, a: string, when: number, dx: number, dy: number, anchor: "start" | "middle" | "end" = "middle") => {
    const o = pop(t, when, 10);
    return o > 0 ? <G x={CX(k) + dx} y={CY(p) + dy} s={0.8 + 0.2 * clamp(o, 0, 1.2)} o={clamp(o * 3)}><Price value={p} size={118} color={c.red} x={anchor === "start" ? 70 : 0} /><Label y={44} size={34} anchor={anchor}>{a}</Label></G> : null;
  };
  return (
    <>
      <Label x={tall ? 60 : 210} y={tall ? 276 : 104} anchor="start" size={tall ? 53 : 50}>A dozen eggs, average price in the US</Label>
      {[2, 4, 6].map((p) => <G key={p}><path d={`M ${D.x} ${CY(p)} L ${CX(last)} ${CY(p)}`} stroke={c.ink} strokeWidth={3} opacity={0.14} /><Label x={D.x - 22} y={CY(p) + 14} anchor="end" size={40} font={price} weight={600}>{`$${p}`}</Label></G>)}
      <path d={`M ${D.x} ${D.y} L ${CX(last)} ${D.y}`} stroke={c.ink} strokeWidth={6} strokeLinecap="round" />
      {[2021, 2022, 2023, 2024, 2025, 2026].map((y) => <G key={y}><path d={`M ${CX(month(y, 1))} ${D.y} v 16`} stroke={c.ink} strokeWidth={5} strokeLinecap="round" /><Label x={CX(month(y, 1)) + 6} y={D.y + 58} anchor="start" size={38} font={price} weight={600}>{String(y)}</Label></G>)}
      <path d={path} fill="none" stroke={c.yolkDeep} strokeWidth={13} strokeLinecap="round" strokeLinejoin="round" />
      {solid.map((d) => <path key={d} d={d} fill="none" stroke={c.yolkDeep} strokeWidth={8} strokeDasharray="2 16" strokeLinecap="round" />)}
      {note(PEAK, 6.227, "March 2025", 50.0, tall ? -200 : -190, 26)}
      {note(month(2026, 6), 2.141, "June 2026", fall + 1.35, tall ? 20 : 0, -92)}
      {henIn > 0 && bye < 1 && (
        <G x={D.hen + 620 * bye} y={D.henY} s={clamp(henIn, 0, 1.15) * D.henS}>
          <G s={mix(0.55, 1.75, grow)} y={mix(68, 0, grow)}>
            {grow < 1 && <G o={1 - ramp(grow, 0.45, 0.7)}><ellipse cx={0} cy={10} rx={42} ry={38} fill={c.yolk} /><circle cx={24} cy={-30} r={27} fill={c.yolk} /><path d="M 48 -36 L 64 -29 L 48 -22 Z" fill={c.yolkDeep} /><circle cx={33} cy={-35} r={4.5} fill={c.ink} /><path d="M -10 46 v 16 M 12 46 v 16" stroke={c.yolkDeep} strokeWidth={6} strokeLinecap="round" /></G>}
            <Hen tone="white" o={ramp(grow, 0.45, 0.7)} look={t > extra - 0.2 ? 8 : 0} />
          </G>
          <Label y={-168} size={44} o={ramp(t, at(17, "about") - 0.1, at(17, "about") + 0.2)}>about 5 months</Label>
        </G>
      )}
      {lay > 0 && t < fall + 0.5 && (
        <Egg tone="white" s={0.62} x={lay < 1 ? mix(D.hen - 52, CX(PEAK) + 74, easeInOut(lay)) : CX(PEAK) + 74 - 74 * ramp(t, fall, fall + 0.3)} y={lay < 1 ? mix(D.henY + 56, CY(6.227) - R - 8, lay) - 250 * Math.sin(Math.PI * lay) : CY(6.227) - R - 8 - 22 * Math.abs(Math.sin((t - bump) * 6)) * Math.exp(-(t - bump) * 2)} rot={-330 * lay} o={1 - ramp(t, fall + 0.2, fall + 0.5)} />
      )}
      <Pan x={D.pan} y={D.panY} s={0.92 * pop(t, fall - 0.3, 9)} fry={pop(t, splash, 9)} />
      {t < splash && <Egg s={0.62} tone="brown" x={mix(ex, D.pan, air)} y={mix(ey, D.panY - 20, air * air) - 120 * Math.sin(Math.PI * air)} rot={(rolled(m, at0) / R) * 57.3 + tip + 200 * air} />}
    </>
  );
};

/** 7: what to ask next time. */
const EndScene: React.FC<{ t: number }> = ({ t }) => {
  const tall = useTall(), mid = tall ? 540 : 960;
  const words = (i: number, from: string, y: number, color: string, o = 1, to = 99) => {
    const all = S[i], a = all.findIndex((x) => x.w.toLowerCase().replace(/[^a-z']/g, "") === from), list = all.slice(a, a + to);
    return (
      <text x={mid} y={y} textAnchor="middle" fontFamily={price} fontWeight={800} fontSize={!tall ? 138 : i === 19 ? 128 : 178} fill={color} opacity={o}>
        {list.map((x, k) => <tspan key={k} opacity={ramp(t, x.s - 0.08, x.s + 0.08)}>{(k === 0 && (from === "don't" || from === "ask") ? x.w[0].toUpperCase() + x.w.slice(1) : x.w) + (k < list.length - 1 ? " " : "")}</tspan>)}
      </text>
    );
  };
  const who = at(20, "who"), k = pop(t, who, 8), p = seat(LOST);
  return (
    <>
      {tall ? (
        <>{words(19, "don't", 340, c.ink, 1 - 0.55 * ramp(t, 62.2, 62.6), 4)}{words(19, "is", 466, c.ink, 1 - 0.55 * ramp(t, 62.2, 62.6))}{words(20, "ask", 690, c.red, 1, 3)}{words(20, "live", 856, c.red)}</>
      ) : (
        <>{words(19, "don't", 176, c.ink, 1 - 0.55 * ramp(t, 62.2, 62.6))}{words(20, "ask", 322, c.red)}</>
      )}
      <Carton x={mid} y={tall ? 1370 : 736} s={tall ? 1.04 : 0.9} label="" egg={(i) => (i === LOST ? (
        <>{k < 1.0 && <Egg x={p.x} y={p.y} ghost o={1 - ramp(t, who, who + 0.2)} />}{k > 0 && <Toast x={p.x} y={p.y - 22 - 300 * (1 - k)} s={0.94} rot={6 + 40 * (1 - clamp(k))} />}</>
      ) : <Egg x={seat(i).x} y={seat(i).y} tone={toneOf(i)} sy={1 - 0.06 * Math.max(0, ring(t, who + 0.25, 3, 6))} />)} />
      <G o={ramp(t, 64.3, 64.8)}>
        {tall && <><Label x={540} y={1640} size={36}>@velvetframe110</Label><Label x={540} y={1686} size={25} weight={600}>Prices: Bureau of Labor Statistics via FRED. Production: USDA, May 2025.</Label><Label x={540} y={1722} size={25} weight={600}>Sample film with a computer-generated voice.</Label></>}
        {!tall && <>
        <Label x={960} y={982} size={32}>Velvet Frames</Label>
        <Label x={960} y={1018} size={23} weight={600}>Prices: US average, Grade A large, per dozen, Bureau of Labor Statistics via FRED. No figure was published for October 2025.</Label>
        <Label x={960} y={1048} size={23} weight={600}>Production: USDA Economic Research Service, May 2025. Sample film with a computer-generated voice.</Label></>}
      </G>
    </>
  );
};

/** One short line at a time, on a dark plate, with the spoken word in yellow. */
const split = (most: number) => S.flatMap((s) => {
  const out: (typeof s)[] = [[]];
  s.forEach((w, i) => {
    out[out.length - 1].push(w);
    const now = out[out.length - 1], left = s.length - i - 1, long = now.map((x) => x.w).join(" ").length >= most;
    if ((s.length > 8 && w.w.endsWith(",") && now.length > 2 && left > 2) || (long && left > 1)) out.push([]);
  });
  return out;
});
const WIDE_LINES = split(999), TALL_LINES = split(21);
const Captions: React.FC<{ t: number }> = ({ t }) => {
  const tall = useTall(), LINES = tall ? TALL_LINES : WIDE_LINES;
  const i = LINES.findIndex((l, k) => t >= l[0].s - 0.1 && t < Math.min(l[l.length - 1].e + 0.5, (LINES[k + 1]?.[0].s ?? Infinity) - 0.1));
  if (i < 0 || t > 60.4) return null;
  const line = LINES[i];
  return (
    <div style={{ position: "absolute", left: 0, right: 0, bottom: tall ? 330 : 34, display: "flex", justifyContent: "center" }}>
      <div style={{ background: c.ink, borderRadius: 18, padding: "11px 30px 14px", fontFamily: text, fontWeight: 700, fontSize: tall ? 54 : 43, color: c.white, whiteSpace: "nowrap" }}>
        {line.map((w, k) => <span key={k} style={{ marginRight: k < line.length - 1 ? 12 : 0, color: t >= w.s - 0.04 && t < (line[k + 1]?.s ?? w.e + 0.2) - 0.04 ? c.yolk : c.white }}>{w.w}</span>)}
      </div>
    </div>
  );
};

export const Eggs: React.FC<{ sound?: boolean }> = ({ sound = true }) => {
  const { fps, width, height } = useVideoConfig();
  const t = useCurrentFrame() / fps, tall = height > width;
  return (
    <Tall.Provider value={tall}>
    <AbsoluteFill style={{ background: c.yolk }}>
      {t < 16.75 && <svg viewBox={box(tall)} style={FULL}><rect width={1920} height={1920} fill={c.yolk} /><CartonScene t={t} /></svg>}
      <Scene t={t} from={16.1} to={20.75} bg="#CBE7DF" id="hens" cx={tall ? 600 : 1110} cy={tall ? 1186 : 600}><HenScene t={t} /></Scene>
      <Scene t={t} from={20.75} to={25.15} bg={c.yolk} id="double" cx={tall ? 280 : 1185} cy={tall ? 1100 : 420}><DoubleScene t={t} /></Scene>
      <Scene t={t} from={25.15} to={40.8} bg={c.teal} id="auction"><AuctionScene t={t} /></Scene>
      <Scene t={t} from={40.8} to={47.95} bg={c.shell} id="line"><LineScene t={t} /></Scene>
      <Scene t={t} from={47.95} to={58.35} bg="#CBE7DF" id="chart" cx={tall ? 160 : 230} cy={tall ? 1130 : 700}><ChartScene t={t} /></Scene>
      <Scene t={t} from={58.3} to={99} bg={c.yolk} id="end" cx={tall ? 901 : 1708} cy={tall ? 1388 : 792}><EndScene t={t} /></Scene>
      <Captions t={t} />
      {sound ? <Audio src={staticFile("eggs.wav")} /> : null}
    </AbsoluteFill>
    </Tall.Provider>
  );
};
