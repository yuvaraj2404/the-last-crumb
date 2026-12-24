import React from "react";
import { AbsoluteFill, Audio, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { clamp, easeIn, easeInOut, easeOut, linear, mix, pop, ramp } from "../motion";
import { c, Coin, Cursor, display, Say, ui } from "./look";

export const SECONDS = 26;

const Invoice: React.FC<{ stamp?: number }> = ({ stamp = 0 }) => (
  <div style={{ width: 620, background: c.card, borderRadius: 30, padding: "46px 50px 50px", boxShadow: "0 50px 120px rgba(30,16,51,.28)", fontFamily: ui, color: c.night, position: "relative" }}>
    <div style={{ display: "flex", justifyContent: "space-between", fontSize: 28, fontWeight: 600, color: c.grey }}><span>Invoice 042</span><span>Nov 2</span></div>
    <div style={{ fontFamily: display, fontWeight: 800, fontSize: 104, letterSpacing: -5, margin: "22px 0 6px" }}>$2,400</div>
    <div style={{ fontSize: 31, fontWeight: 500, color: c.grey }}>New menu design for Mabel's Café</div>
    {[0.92, 0.7, 0.8].map((w, i) => <div key={i} style={{ height: 14, width: `${w * 100}%`, borderRadius: 7, background: "#F1EAF6", marginTop: i ? 16 : 40 }} />)}
    {stamp > 0 && <div style={{ position: "absolute", right: 40, bottom: 40, transform: `rotate(-9deg) scale(${2 - clamp(stamp)})`, opacity: clamp(stamp * 2), border: `8px solid ${c.mint}`, color: c.mint, fontFamily: display, fontWeight: 800, fontSize: 60, borderRadius: 18, padding: "2px 24px 8px" }}>PAID</div>}
  </div>
);

/** 0 to 4 s: the work, the invoice, off it goes. */
const Work: React.FC<{ t: number }> = ({ t }) => {
  if (t > 4.3) return null;
  const slap = pop(t, 1.45, 10);
  const fold = ramp(t, 2.75, 3.15, easeIn);
  const fly = ramp(t, 3.1, 3.95, easeIn);
  return (
    <AbsoluteFill style={{ background: c.cream }}>
      <div style={{ position: "absolute", top: mix(400, 118, ramp(t, 1.35, 1.75, easeInOut)), left: 0, right: 0 }}>
        {t < 2.05 ? <Say t={t} size={200} words={[["You", 0.02], ["did", 0.27], ["the", 0.52], ["*work.", 0.77]]} gone={ramp(t, 1.85, 2.02, easeIn)} /> : <Say t={t} size={170} words={[["You", 2.02], ["sent", 2.14], ["the", 2.26], ["*invoice.", 2.38]]} gone={ramp(t, 3.75, 4, easeIn)} />}
      </div>
      {t > 1.4 && fold < 1 && (
        <div style={{ position: "absolute", left: 650, top: 390, transform: `translateY(${(1 - slap) * 800}px) rotate(${mix(-14, -5, clamp(slap)) + fold * 24}deg) scale(${mix(1, 0.12, fold)})`, opacity: 1 - fold ** 6 }}><Invoice /></div>
      )}
      {fold > 0.7 && (
        <svg style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }} width={1920} height={1080}>
          <path d="M 960 660 C 1120 760 1300 560 2100 120" fill="none" stroke={c.coral} strokeWidth={7} strokeLinecap="round" strokeDasharray="2 26" strokeOpacity={0.7} pathLength={undefined} style={{ clipPath: `inset(0 ${1920 - mix(960, 1920, fly)}px 0 0)` }} />
          <g transform={`translate(${mix(960, 2120, fly)} ${660 + Math.sin(fly * Math.PI * 0.62) * 90 - fly * 620}) rotate(${mix(8, -34, fly)}) scale(${mix(1.5, 1.15, fly)})`}>
            <path d="M -70 -10 L 84 -56 L 18 62 L -6 20 Z" fill={c.coral} />
            <path d="M 84 -56 L -6 20 L -22 58 L -30 4 Z" fill="#D94A20" />
          </g>
        </svg>
      )}
    </AbsoluteFill>
  );
};

/** 4 to 7.6 s: days go by, each beat a longer jump. */
const flips: [number, number][] = [[4, 1], [4.5, 7], [5, 14], [5.5, 30], [5.75, 45], [6, 60]];
const Waiting: React.FC<{ t: number }> = ({ t }) => {
  if (t < 3.9 || t > 7.75) return null;
  const i = flips.reduce((n, [at], k) => (t >= at ? k : n), 0);
  const [at, day] = flips[i];
  const flip = ramp(t, at, at + 0.2, easeOut);
  const dark = ramp(t, 4, 6.2, linear);
  const sun = ((t - 4) * 1.15) % 1;
  const isMoon = Math.floor((t - 4) * 1.15) % 2 === 1;
  return (
    <AbsoluteFill style={{ background: `color-mix(in srgb, ${c.night} ${dark * 100}%, ${c.lilac})`, opacity: ramp(t, 3.9, 4.05) }}>
      {t < 6.1 && <div style={{ position: "absolute", left: mix(-120, 1920, sun), top: 800 - Math.sin(sun * Math.PI) * 420, width: 130, height: 130, borderRadius: 65, background: isMoon ? "#F2ECFF" : c.gold, opacity: 0.9 }} />}
      <div style={{ position: "absolute", top: 120, left: 0, right: 0 }}><Say t={t} size={120} color="#FFFFFF" words={[["And", 4.02], ["then", 4.2]]} gone={ramp(t, 5.9, 6.1, easeIn)} /></div>
      <div style={{ position: "absolute", left: 700, top: 330, width: 520, height: 520, perspective: 1600, transform: `translateY(${-120 * ramp(t, 6.05, 6.5)}px) scale(${mix(1, 0.72, ramp(t, 6.05, 6.5))})` }}>
        <div style={{ position: "absolute", inset: 0, background: c.card, borderRadius: 60, boxShadow: "0 50px 120px rgba(0,0,0,.4)", overflow: "hidden", textAlign: "center", transform: `rotateX(${(1 - flip) * 70}deg)`, transformOrigin: "50% 0%" }}>
          <div style={{ background: c.coral, color: "#FFFFFF", fontFamily: ui, fontWeight: 700, fontSize: 48, padding: "26px 0 30px" }}>Day</div>
          <div style={{ fontFamily: display, fontWeight: 800, fontSize: 310, lineHeight: 1.12, letterSpacing: -16, color: c.night }}>{day}</div>
        </div>
      </div>
      <div style={{ position: "absolute", top: 800, left: 0, right: 0 }}><Say t={t} size={150} color="#FFFFFF" accent={c.lilac} words={[["*nothing.", 6.5]]} /></div>
    </AbsoluteFill>
  );
};

/** 7.5 to 10.5 s: the email nobody wants to write. */
const first = "Hi Mabel, just following up on my last follow-up";
const second = "Hi Mabel, so sorry to bother you again";
const Email: React.FC<{ t: number }> = ({ t }) => {
  if (t < 7.4 || t > 10.7) return null;
  const u = t - 7.6;
  const text = u < 1.15 ? first.slice(0, Math.floor(clamp(u / 0.95) * first.length)) : u < 1.55 ? first.slice(0, Math.floor(mix(first.length, 10, clamp((u - 1.15) / 0.35)))) : second.slice(0, Math.floor(10 + clamp((u - 1.55) / 0.6) * (second.length - 10)));
  const come = pop(t, 7.45, 8);
  const toss = ramp(t, 10.1, 10.5, easeIn);
  return (
    <AbsoluteFill style={{ background: c.night, opacity: ramp(t, 7.4, 7.55) }}>
      <div style={{ position: "absolute", top: 120, left: 0, right: 0 }}><Say t={t} size={128} color="#FFFFFF" words={[["Nobody", 7.75], ["likes", 7.9], ["writing", 8.05], ["*this.", 8.25]]} gone={toss} /></div>
      <div style={{ position: "absolute", left: 360, top: 390, width: 1200, height: 520, background: c.card, borderRadius: 36, boxShadow: "0 60px 140px rgba(0,0,0,.5)", fontFamily: ui, color: c.night, overflow: "hidden", transform: `translateY(${(1 - come) * 700 + toss * 900}px) rotate(${toss * 16}deg)` }}>
        <div style={{ height: 84, background: "#F6F1FB", display: "flex", alignItems: "center", gap: 14, padding: "0 34px" }}>{["#FF6A3D", "#FFC53D", "#22B07D"].map((x) => <div key={x} style={{ width: 22, height: 22, borderRadius: 11, background: x }} />)}<div style={{ marginLeft: 18, fontSize: 28, fontWeight: 600, color: c.grey }}>Re: Re: Re: Invoice 042</div></div>
        <div style={{ padding: "44px 54px", fontSize: 50, fontWeight: 500, lineHeight: 1.4, letterSpacing: -1 }}>{text}<span style={{ display: "inline-block", width: 5, height: 56, background: c.coral, verticalAlign: -12, marginLeft: 5, opacity: Math.floor(t * 4) % 2 ? 1 : 0.25 }} /></div>
        <div style={{ position: "absolute", left: 54, bottom: 44, background: "#E9E1F3", color: "#A294B8", borderRadius: 18, fontWeight: 700, fontSize: 32, padding: "18px 42px 20px" }}>Send</div>
      </div>
    </AbsoluteFill>
  );
};

/** 10.5 to 13 s: the name. */
const Name: React.FC<{ t: number }> = ({ t }) => {
  if (t < 10.4 || t > 13.4) return null;
  const wipe = ramp(t, 10.42, 10.8, easeInOut);
  const land = pop(t, 10.62, 8);
  const aside = ramp(t, 11, 11.4);
  return (
    <AbsoluteFill style={{ background: c.coral, clipPath: `circle(${wipe * 125}% at 50% 60%)` }}>
      <div style={{ position: "absolute", left: mix(810, 330, aside), top: mix(390, 352, aside) - (1 - land) * 700, transform: `scale(${mix(1, 0.86, aside)})` }}><Coin size={300} turn={(1 - ramp(t, 10.62, 11.7, easeOut)) * 14} /></div>
      <div style={{ position: "absolute", left: 640, top: 378, fontFamily: display, fontWeight: 800, fontSize: 250, letterSpacing: -14, lineHeight: 1, color: c.cream, whiteSpace: "nowrap" }}>
        {"Tuppence".split("").map((l, i) => { const k = pop(t, 11.06 + i * 0.045, 11); return <span key={i} style={{ display: "inline-block", opacity: clamp(k * 2), transform: `translateX(${(1 - k) * -90}px)` }}>{l}</span>; })}
      </div>
      <div style={{ position: "absolute", top: 700, left: 0, right: 0 }}><Say t={t} size={84} color={c.night} accent={c.night} words={[["Get", 11.75], ["paid.", 11.9], ["Stay", 12.25], ["nice.", 12.4]]} /></div>
    </AbsoluteFill>
  );
};

type Row = { who: string; what: string; sum: number; late: string };
const rows: Row[] = [
  { who: "Mabel's Café", what: "New menu design", sum: 2400, late: "20 days late" },
  { who: "Paper Goat", what: "Website photos", sum: 1850, late: "12 days late" },
  { who: "Harbor Yoga", what: "Class booking page", sum: 980, late: "9 days late" },
  { who: "Little Atlas", what: "Map illustrations", sum: 1950, late: "4 days late" },
];
const tones = [
  { day: "Day 3", name: "Friendly", text: "Hi Mabel! Hope the new menu is a hit. Tiny reminder: invoice 042 is still open.", tint: "#FFF1D6", dot: c.gold },
  { day: "Day 10", name: "Clear", text: "Hi Mabel, invoice 042 is now 10 days late. Could you settle it this week?", tint: "#FFE3D8", dot: c.coral },
  { day: "Day 20", name: "Firm", text: "Hello Mabel. Invoice 042 is 20 days late. Please pay $2,400 by Friday.", tint: "#E7DCFF", dot: "#7A4FE0" },
];

/** 13 to 22.6 s: the product. One continuous camera over one screen. */
const Product: React.FC<{ t: number }> = ({ t }) => {
  if (t < 12.95 || t > 23) return null;
  const wipe = ramp(t, 13, 13.4, easeInOut);
  const rise = pop(t, 13.15, 6);
  const toMessages = ramp(t, 15.3, 16.1);
  const back = ramp(t, 19.1, 19.8);
  const near = toMessages * (1 - back);
  const flat = ramp(t, 13.4, 15) * 0.55 + near * 0.45;
  const click = clamp(1 - Math.abs(t - 14.72) / 0.12);
  const on = pop(t, 14.75, 10);
  const paid = (i: number) => pop(t, 20 + i * 0.25, 10);
  const total = rows.reduce((s, r, i) => s + r.sum * ramp(t, 20 + i * 0.25, 20.45 + i * 0.25, easeOut), 0);
  const cursorX = mix(1620, 1312, ramp(t, 13.9, 14.6)) + 700 * ramp(t, 15.0, 15.5, easeIn);
  const cursorY = mix(860, 62, ramp(t, 13.9, 14.6)) + 500 * ramp(t, 15.0, 15.5, easeIn);
  const pick = t < 17 ? 0 : t < 18 ? 1 : 2;
  return (
    <AbsoluteFill style={{ background: c.cream, clipPath: `circle(${wipe * 125}% at 50% 50%)`, overflow: "hidden" }}>
      <div style={{ position: "absolute", inset: 0, perspective: 2600 }}>
        <div style={{ position: "absolute", left: 250, top: 150, width: 1420, height: 800, background: c.card, borderRadius: 40, boxShadow: "0 90px 180px rgba(30,16,51,.25), 0 0 0 2px #F0E6DA", fontFamily: ui, color: c.night, transformOrigin: "50% 50%", transform: `translate(${mix(0, -120, near)}px, ${(1 - rise) * 900 + mix(0, 30, near)}px) scale(${mix(0.96, 1.42, near) * mix(1, 0.98, back)}) rotateX(${mix(24, 0, flat + back * 0.2)}deg) rotateY(${mix(-20, 0, flat + back * 0.2)}deg) rotateZ(${mix(6, 0, flat + back * 0.2)}deg)` }}>
          <div style={{ display: "flex", alignItems: "center", gap: 20, padding: "38px 50px 30px", borderBottom: `2px solid ${c.line}` }}>
            <Coin size={64} />
            <div style={{ fontFamily: display, fontWeight: 800, fontSize: 48, letterSpacing: -2 }}>Tuppence</div>
            <div style={{ flex: 1 }} />
            <div style={{ fontSize: 28, fontWeight: 600, color: c.grey }}>Polite nudges</div>
            <div style={{ width: 104, height: 58, borderRadius: 29, background: `color-mix(in srgb, ${c.mint} ${clamp(on) * 100}%, #DCD3E6)`, position: "relative", transform: `scale(${1 - 0.08 * click})` }}><div style={{ position: "absolute", top: 6, left: 6 + 46 * on, width: 46, height: 46, borderRadius: 23, background: "#FFFFFF", boxShadow: "0 4px 10px rgba(0,0,0,.2)" }} /></div>
          </div>
          <div style={{ position: "absolute", left: 50, top: 168, width: 640, opacity: 1 - near }}>
            {rows.map((r, i) => {
              const k = clamp(paid(i));
              return (
                <div key={r.who} style={{ display: "flex", alignItems: "center", height: 118, marginBottom: 20, borderRadius: 24, padding: "0 28px", background: `color-mix(in srgb, ${c.mintSoft} ${k * 100}%, #FAF6F1)`, transform: `scale(${1 + 0.035 * Math.sin(Math.PI * k)}) translateX(${(1 - pop(t, 13.35 + i * 0.09, 9)) * -80}px)`, opacity: clamp(pop(t, 13.35 + i * 0.09, 9) * 1.4) }}>
                  <div style={{ flex: 1 }}><div style={{ fontSize: 33, fontWeight: 700, letterSpacing: -0.8 }}>{r.who}</div><div style={{ fontSize: 24, fontWeight: 500, color: c.grey, marginTop: 4 }}>{r.what}</div></div>
                  <div style={{ textAlign: "right" }}><div style={{ fontSize: 33, fontWeight: 700 }}>${r.sum.toLocaleString("en-US")}</div><div style={{ fontSize: 23, fontWeight: 700, color: k > 0.5 ? c.mint : c.coral, marginTop: 4 }}>{k > 0.5 ? "Paid" : r.late}</div></div>
                </div>
              );
            })}
          </div>
          <div style={{ position: "absolute", left: 770, top: 168, width: 600 }}>
            {on < 1 && <div style={{ position: "absolute", left: 40, top: 0, width: 548, height: 532, borderRadius: 24, border: `4px dashed ${c.line}`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 30, fontWeight: 600, color: "#B9AFC6", opacity: clamp(1 - on * 1.5) * ramp(t, 13.7, 14) }}>Nudges are off</div>}
            <div style={{ position: "absolute", left: 20, top: 30, width: 5, height: 470 * clamp(on), borderRadius: 3, background: c.line }} />
            {tones.map((m, i) => {
              const k = pop(t, 14.95 + i * 0.14, 9);
              const hot = t > 16 && t < 19.3 && pick === i;
              const shown = i === 0 ? ramp(t, 16.05, 16.75, linear) : i === 1 ? ramp(t, 17.05, 17.75, linear) : ramp(t, 18.05, 18.75, linear);
              return (
                <div key={m.name} style={{ position: "relative", marginBottom: 22, marginLeft: 58, height: 172, opacity: clamp(k * 1.4) * (t > 16 && t < 19.3 && !hot ? 0.45 : 1), transform: `translateX(${(1 - k) * 120}px) scale(${hot ? 1.03 : 1})`, background: m.tint, borderRadius: 24, padding: "20px 26px" }}>
                  <div style={{ position: "absolute", left: -51, top: 24, width: 32, height: 32, borderRadius: 16, background: m.dot, border: "6px solid #FFFFFF", boxSizing: "border-box" }} />
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 22, fontWeight: 700 }}><span>{m.name}</span><span style={{ color: c.grey }}>{m.day}</span></div>
                  <div style={{ fontSize: 25, fontWeight: 500, lineHeight: 1.32, marginTop: 9, letterSpacing: -0.3 }}>{m.text.slice(0, Math.ceil(m.text.length * (t < 16 ? 1 : i < pick ? 1 : i === pick ? shown : 1)))}</div>
                </div>
              );
            })}
          </div>
          {t < 15.7 && t > 13.8 && <Cursor x={cursorX} y={cursorY} press={click} />}
        </div>
      </div>
      <div style={{ position: "absolute", left: 110, top: 290, width: 640 }}>
        {t > 15.9 && t < 19.4 && <Say t={t} size={132} align="left" gone={ramp(t, 19.1, 19.35, easeIn)} words={[["Polite", 16.1], ["|", 0], ["first.", 16.25]]} />}
        {t > 17.9 && t < 19.4 && <div style={{ marginTop: 34 }}><Say t={t} size={132} align="left" gone={ramp(t, 19.1, 19.35, easeIn)} words={[["*Firm", 18.02], ["|", 0], ["*later.", 18.17]]} /></div>}
      </div>
      {t > 19.85 && (
        <>
          {Array.from({ length: 26 }, (_, i) => {
            const u = t - 20 - (i % 4) * 0.25;
            if (u < 0 || u > 1.9) return null;
            const a = (i * 2.399) % (2 * Math.PI);
            const x = 960 + Math.cos(a) * (240 + (i % 5) * 90) * u * 1.25;
            const y = 150 - Math.abs(Math.sin(a)) * 420 * u + 980 * u * u;
            return <div key={i} style={{ position: "absolute", left: x - 26, top: y }}><Coin size={46 + (i % 3) * 14} turn={u * (5 + (i % 4)) + i} /></div>;
          })}
          <div style={{ position: "absolute", left: 0, right: 0, top: 44, display: "flex", justifyContent: "center" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 26, background: c.night, color: "#FFFFFF", borderRadius: 34, padding: "22px 44px 24px 28px", transform: `translateY(${(1 - pop(t, 19.9, 8)) * -260}px)`, boxShadow: "0 40px 90px rgba(30,16,51,.4)" }}>
              <Coin size={84} turn={(1 - ramp(t, 19.9, 20.9, easeOut)) * 9} />
              <div style={{ fontFamily: ui }}><div style={{ fontSize: 27, fontWeight: 600, color: c.lilac }}>You got paid</div><div style={{ fontFamily: display, fontSize: 72, fontWeight: 800, letterSpacing: -3, lineHeight: 1.02, fontVariantNumeric: "tabular-nums" }}>${Math.round(total).toLocaleString("en-US")}</div></div>
            </div>
          </div>
        </>
      )}
    </AbsoluteFill>
  );
};

/** 22.5 to 26 s: the line to remember. */
const End: React.FC<{ t: number }> = ({ t }) => {
  if (t < 22.4) return null;
  const wipe = ramp(t, 22.45, 22.85, easeInOut);
  return (
    <AbsoluteFill style={{ background: c.night, clipPath: `circle(${wipe * 125}% at 50% 50%)`, justifyContent: "center" }}>
      <div style={{ marginTop: -110 }}><Say t={t} size={190} color="#FFFFFF" accent={c.gold} words={[["You", 22.75], ["do", 22.88], ["the", 23.01], ["work.", 23.14], ["|", 0], ["*Tuppence", 23.75], ["*asks.", 24.0]]} /></div>
      <div style={{ position: "absolute", left: 910, top: 780, transform: `scale(${pop(t, 24.35, 8)})` }}><Coin size={100} turn={(1 - ramp(t, 24.35, 25.2, easeOut)) * 7} /></div>
      <div style={{ position: "absolute", left: 0, right: 0, bottom: 62, textAlign: "center", fontFamily: ui, fontSize: 27, fontWeight: 500, color: "#A294B8", opacity: ramp(t, 24.6, 25) }}>Concept film by Velvet Frames. Tuppence is an invented product.</div>
    </AbsoluteFill>
  );
};

export const Tuppence: React.FC<{ sound?: boolean }> = ({ sound = true }) => {
  const t = useCurrentFrame() / useVideoConfig().fps;
  return (
    <AbsoluteFill style={{ background: c.night }}>
      <Work t={t} />
      <Waiting t={t} />
      <Email t={t} />
      <Name t={t} />
      <Product t={t} />
      <End t={t} />
      {sound && <Audio src={staticFile("tuppence.mp3")} />}
    </AbsoluteFill>
  );
};
