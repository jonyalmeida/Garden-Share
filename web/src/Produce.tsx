import type { ReactNode } from "react";
import type { Kind } from "./data";

/** Flat produce artwork: one light from the top left, one darker side, one highlight. */
const egg = (x: number, y: number, r: number, scale: number, base: string, shade: string) => (
  <g transform={`translate(${x} ${y}) rotate(${r}) scale(${scale})`}><path d="M0-48C25-48 38-10 38 13 38 36 21 50 0 50S-38 36-38 13C-38-10-25-48 0-48Z" fill={base} /><path d="M14-42C31-32 38-6 38 13 38 36 21 50 0 50-12 50-22 45-29 37 18 40 30 4 14-42Z" fill={shade} /><ellipse cx="-14" cy="-10" rx="7" ry="15" fill="#fff" opacity=".5" transform="rotate(14 -14 -10)" /></g>
);
const leaf = "M0 8C-46 8-74-22-68-56c2-13 14-13 15-26 2-16 18-13 23-25C-24-121-10-122 0-122S24-121 30-107c5 12 21 9 23 25 1 13 13 13 15 26C74-22 46 8 0 8Z";
const chard = (r: number, x: number, green: string, dark: string, stem: string) => (
  <g transform={`translate(${x} 128) rotate(${r})`}><path d={leaf} fill={green} /><path d="M0-122c10 0 24 1 30 15 5 12 21 9 23 25 1 13 13 13 15 26C74-22 46 8 0 8Z" fill={dark} /><path d="M-7 78-3-108Q0-113 3-108L8 78Z" fill={stem} /><path d="M0-20-42-46M0-20 42-46M0-50-38-78M0-50 38-78M0-78-22-100M0-78 22-100" stroke={stem} strokeWidth="4.5" strokeLinecap="round" /></g>
);
const pear = "M0-80C24-80 34-54 40-32 48-6 66 8 66 38 66 72 38 90 0 90S-66 72-66 38C-66 8-48-6-40-32-34-54-24-80 0-80Z";
const needles = Array.from({ length: 15 }, (_, i) => i);
const sprig = (x: number, r: number, tone: string, flip = 1) => (
  <g transform={`translate(${x} 176) rotate(${r})`}><path d={`M0 0Q${6 * flip}-76 0-150`} stroke="#7a5a3a" strokeWidth="5" fill="none" strokeLinecap="round" />
    {needles.map((i) => { const y = -34 - i * 8, l = 27 - i * 0.9; return <g key={i} stroke={tone} strokeWidth="6.5" strokeLinecap="round"><path d={`M2 ${y}l${-l} ${-l * 0.72}`} /><path d={`M2 ${y - 4}l${l} ${-l * 0.72}`} /></g>; })}</g>
);
const carrot = (x: number, r: number) => (
  <g transform={`translate(${x} 74) rotate(${r})`}><path d="M-3 0C-22-26-24-46-15-60-4-48 2-24 0 0ZM3 0C4-30 16-52 28-58 28-34 18-12 3 0Z" fill="#2f7d3b" /><path d="M-22 4C-20-8 20-8 22 4 20 46 8 92 0 112-8 92-20 46-22 4Z" fill="#f5842a" /><path d="M8-4C16-3 21 0 22 4 20 46 8 92 0 112 8 70 14 30 8-4Z" fill="#cf5d10" /><path d="M-19 26h15M-13 54h12M2 38h13" stroke="#cf5d10" strokeWidth="3.5" strokeLinecap="round" /></g>
);
const tomato = (x: number, y: number, s: number) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}><path d="M0-40C18-50 58-42 58 4 58 40 28 54 0 54S-58 40-58 4C-58-42-18-50 0-40Z" fill="#e63b22" /><path d="M22-45C44-40 58-22 58 4 58 40 28 54 0 54-14 54-28 50-39 43 14 42 38 4 22-45Z" fill="#b3230f" /><ellipse cx="-30" cy="-12" rx="9" ry="16" fill="#fff" opacity=".45" transform="rotate(28 -30 -12)" /><path d="M0-40C-10-34-24-34-34-28-26-42-12-50-2-48L-6-66H4L4-48C16-52 28-42 34-28 22-34 10-34 0-40Z" fill="#2c7a37" /></g>
);
const lemon = (x: number, y: number, r: number, s: number) => (
  <g transform={`translate(${x} ${y}) rotate(${r}) scale(${s})`}><path d="M-78 0C-68-6-66-12-60-22-46-46-24-54 0-54S46-46 60-22C66-12 68-6 78 0 68 6 66 12 60 22 46 46 24 54 0 54S-46 46-60 22C-66 12-68 6-78 0Z" fill="#ffd21f" /><path d="M78 0C68 6 66 12 60 22 46 46 24 54 0 54-24 54-46 46-60 22-20 46 40 30 60-22 66-12 68-6 78 0Z" fill="#eba800" /><ellipse cx="-22" cy="-24" rx="19" ry="9" fill="#fff" opacity=".6" transform="rotate(-24 -22 -24)" /></g>
);

const ART = {
  chard: <g transform="translate(18 24) scale(.82)">{chard(-30, 82, "#3d8a45", "#2b6c38", "#ffb52e")}{chard(29, 118, "#2f7d45", "#20603a", "#f2691f")}{chard(0, 100, "#2c7440", "#1d5532", "#e0245e")}</g>,
  eggs: <>{egg(66, 118, -16, 1.12, "#c98b5f", "#a96b42")}{egg(140, 120, 17, 1.1, "#a9d6cf", "#7db7b0")}{egg(103, 134, 2, 1.18, "#fbeedb", "#e3cba9")}</>,
  lemon: <><path d="M112 58C116 26 146 14 178 20 174 48 146 66 112 58Z" fill="#2f7d3b" /><path d="M112 58C136 50 158 36 178 20 174 48 146 66 112 58Z" fill="#1f5f2d" />{lemon(88, 94, -18, 1)}
    <g transform="translate(136 138)"><circle r="46" fill="#eba800" /><circle r="46" fill="#ffd21f" cx="-2" cy="-2" /><circle r="39" fill="#fff8dc" />{Array.from({ length: 9 }, (_, i) => <path key={i} transform={`rotate(${i * 40})`} d="M0-5C7-14 11-25 9-33 4-37-4-37-9-33-11-25-7-14 0-5Z" fill="#ffdf52" />)}</g></>,
  squash: <g transform="translate(100 104) rotate(32)"><path d="M-9-84-13-104Q0-112 12-103L9-84Z" fill="#7a5a34" /><path d="M-27-78C-20-92 20-92 27-78 34-54 25-26 32-2 38 18 60 24 60 54 60 82 34 96 0 96S-60 82-60 54C-60 24-38 18-32-2-25-26-34-54-27-78Z" fill="#f0ae5c" /><path d="M14-88C20-86 25-83 27-78 34-54 25-26 32-2 38 18 60 24 60 54 60 82 34 96 0 96-14 96-27 94-37 88 44 82 6 4 14-88Z" fill="#d38a37" /><path d="M-14-70C-18-44-12-22-19 0-26 18-42 28-43 50" stroke="#ffd79c" strokeWidth="7" fill="none" strokeLinecap="round" /></g>,
  honey: <><rect x="46" y="54" width="92" height="122" rx="20" fill="#f7a61b" /><path d="M116 54h2a20 20 0 0 1 20 20v82a20 20 0 0 1-20 20H66a20 20 0 0 1-14-6c44 4 66-24 64-116Z" fill="#d57a08" /><rect x="50" y="34" width="84" height="25" rx="6" fill="#fff6e0" /><path d="M112 34h16a6 6 0 0 1 6 6v13a6 6 0 0 1-6 6h-16Z" fill="#e4d3ac" /><path d="M62 98h60v44H62Z" fill="#fff6e0" /><path d="M92 106 103 112v13l-11 6-11-6v-13Z" fill="#f7a61b" /><rect x="56" y="70" width="8" height="20" rx="4" fill="#fff" opacity=".65" />
    <g transform="translate(150 96) rotate(24)"><path d="M-4-70h8V6h-8Z" fill="#b9834a" />{[0, 13, 26, 39].map((y, i) => <rect key={y} x={i % 3 ? -21 : -16} y={y} width={i % 3 ? 42 : 32} height="10" rx="5" fill="#8d5a2b" />)}</g><path d="M136 150c4 10 12 12 11 24-1 9-18 9-19 0-1-10 6-14 8-24Z" fill="#f7a61b" /></>,
  avocado: <><g transform="translate(130 92) rotate(20) scale(.92)"><path d={pear} fill="#2d4f2a" /><path d="M14-77C28-70 35-50 40-32 48-6 66 8 66 38 66 72 38 90 0 90 44 60 34-20 14-77Z" fill="#1c361c" /></g><g transform="translate(78 106) rotate(-14)"><path d={pear} fill="#345b2d" /><path d={pear} transform="translate(0 2) scale(.89)" fill="#a9c74f" /><path d={pear} transform="translate(0 4) scale(.76)" fill="#eef0a2" /><circle cy="38" r="30" fill="#8a4f28" /><path d="M14 12A30 30 0 0 1-17 63C10 60 22 38 14 12Z" fill="#673717" /><ellipse cx="-11" cy="27" rx="7" ry="10" fill="#fff" opacity=".35" transform="rotate(30 -11 27)" /></g></>,
  herbs: <>{sprig(80, -19, "#4c8a63", -1)}{sprig(120, 20, "#6aa57a")}{sprig(100, 0, "#2f6e4c")}<path d="M76 150q24 9 48 0l2 15q-26 9-52 0Z" fill="#e6bd7e" /><path d="M77 156q24 8 47 0" stroke="#b98645" strokeWidth="3" fill="none" /></>,
  persimmon: <>{[[134, 82, 0.82], [84, 118, 1.12]].map(([x, y, s]) => <g key={x} transform={`translate(${x} ${y}) scale(${s})`}><path d="M0-44C34-52 64-32 64 4S36 54 0 54-64 40-64 4-34-52 0-44Z" fill="#ff8420" /><path d="M36-42C54-34 64-18 64 4 64 40 36 54 0 54-18 54-34 50-46 43 24 44 48 4 36-42Z" fill="#d85a08" /><ellipse cx="-38" cy="0" rx="8" ry="16" fill="#fff" opacity=".45" transform="rotate(20 -38 0)" /><path d="M0-22C-12-16-32-14-44-24-32-34-20-36-10-34-14-44-12-52-6-58h12c6 6 8 14 4 24 10-2 22 0 34 10C32-14 12-16 0-22Z" fill="#4f8a3a" /><path d="M0-22C6-14 6-6 0 4-6-6-6-14 0-22Z" fill="#3b7030" /></g>)}</>,
  carrot: <>{carrot(68, 13)}{carrot(134, -14)}{carrot(100, 0)}</>,
  tomato: <><path d="M40 40Q100 14 164 48" stroke="#2c7a37" strokeWidth="7" fill="none" strokeLinecap="round" />{tomato(138, 90, 0.82)}{tomato(70, 118, 1)}</>,
  apple: <g transform="translate(100 112)"><path d="M0-34C24-56 70-44 70 6 70 46 38 72 18 68 6 65-6 65-18 68-38 72-70 46-70 6-70-44-24-56 0-34Z" fill="#dd2c3a" /><path d="M40-46C58-40 70-22 70 6 70 46 38 72 18 68 6 65-6 65-18 68-28 70-40 66-50 56 24 58 54 8 40-46Z" fill="#a81526" /><ellipse cx="-38" cy="-10" rx="9" ry="19" fill="#fff" opacity=".45" transform="rotate(22 -38 -10)" /><path d="M-3-34C-4-54 2-68 12-76" stroke="#6b4526" strokeWidth="8" fill="none" strokeLinecap="round" /><path d="M8-52C18-78 44-84 64-78 56-56 32-44 8-52Z" fill="#3f8a3c" /></g>,
  cheese: <g transform="translate(100 108)"><path d="M-76 8 40-52C62-46 76-26 78 8Z" fill="#ffe08a" /><path d="M-76 8H78V56H-76Z" fill="#f9bd32" /><path d="M20 8h58v48H-20C10 48 24 30 20 8Z" fill="#dd9a14" />{[[-44, 32, 9], [-8, 40, 12], [44, 28, 10], [22, -14, 9]].map(([x, y, r]) => <ellipse key={x} cx={x} cy={y} rx={r} ry={r! * 0.8} fill="#c98309" />)}</g>,
} satisfies Record<string, ReactNode>;
type Art = keyof typeof ART;

const GROUND: Record<Art, string> = { chard: "#ffb3c4", eggs: "#ffd44a", lemon: "#2f74c9", squash: "#bfb1f2", honey: "#8fdcc8", avocado: "#ff8a6b", herbs: "#ffe08a", persimmon: "#1f5f4a", carrot: "#9bd3f0", tomato: "#c5e27a", apple: "#a8e0d6", cheese: "#7fb2f0" };
const WORDS: [RegExp, Art][] = [
  [/lemon|lime|citrus|orange|grapefruit/, "lemon"], [/honey|jam|syrup|preserve/, "honey"], [/\begg/, "eggs"], [/persimmon|peach|apricot|mango/, "persimmon"], [/avocado|pear/, "avocado"],
  [/squash|pumpkin|zucchini|gourd/, "squash"], [/rosemary|thyme|basil|mint|herb|parsley|dill|oregano|sage/, "herbs"], [/tomato|pepper|chil/, "tomato"], [/chard|lettuce|kale|spinach|greens|cabbage|arugula|collard/, "chard"],
  [/apple|plum|cherr|fig|berr|grape/, "apple"], [/cheese|milk|butter|yogurt/, "cheese"], [/carrot|beet|radish|potato|turnip|onion|garlic/, "carrot"],
];
const FALLBACK: Record<Kind, Art> = { vegetable: "carrot", fruit: "apple", animal: "eggs" };
export const artFor = (title: string, kind: Kind): Art => WORDS.find(([words]) => words.test(title.toLowerCase()))?.[1] ?? FALLBACK[kind];
export const groundFor = (title: string, kind: Kind) => GROUND[artFor(title, kind)];
const DARK: Art[] = ["lemon", "persimmon"];
export const isDark = (title: string, kind: Kind) => DARK.includes(artFor(title, kind));

/** Every drawing once, so tiles, dialogs and map pins can all point at the same one. */
export const Artwork = () => <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true">{Object.entries(ART).map(([id, art]) => <symbol key={id} id={`art-${id}`} viewBox="0 0 200 200">{art}</symbol>)}</svg>;
export const Produce = ({ title, kind }: { title: string; kind: Kind }) => <svg className="produce" viewBox="0 0 200 200" aria-hidden="true"><use href={`#art-${artFor(title, kind)}`} /></svg>;
