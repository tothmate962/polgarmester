// Polgármester – magyar kisváros-építő játék, 5. változat, végleges grafikával
// Új: a nevezetes látnivalók Máté fotói alapján készültek (Egri vár, Tihanyi
// apátság, Esztergomi bazilika, Halászbástya, Parlament). A híd látnivaló kikerült.
// Egyetlen fájl: másold be az Expo projekt src/app/index.tsx fájljába.
// Kell hozzá: AsyncStorage és react-native-svg
// (telepítés: npx.cmd expo install @react-native-async-storage/async-storage react-native-svg).
// A mentés kompatibilis az 1. változattal (kulcs: polgarmester-allas-v1).

import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import Svg, {
  Circle,
  Ellipse,
  G,
  Line,
  Path,
  Polygon,
  Rect,
  Text as SvgText,
} from 'react-native-svg';

// ---------- Típusok ----------

type EpuletTipus =
  | 'ut'
  | 'tornacos'
  | 'kocka'
  | 'bolt'
  | 'templom'
  | 'viztorony'
  | 'szeleromu'
  | 'buszmegallo'
  | 'park'
  | 'szelmalom'
  | 'iskola'
  | 'piacter'
  | 'panel'
  | 'egrivar'
  | 'tihany'
  | 'esztergom'
  | 'halaszbastya'
  | 'parlament';

type Eszkoz = EpuletTipus | 'szerkesztes' | 'bontas';

type Cella = {
  tipus: EpuletTipus;
  szin: number; // festés színe (index)
  forgatas: number; // 0, 90, 180, 270
  szint: number; // fejlesztési szint, 1-től
};

type JatekAllas = {
  penz: number;
  nap: number;
  lakossag: number;
  meret: number;
  bovitesek: number;
  cellak: Record<string, Cella>;
  kuldetesIdx: number;
  turistak: number; // jelenleg a városban tartózkodó turisták
  turistaBevetelOsszes: number; // eddigi összes turisztikai bevétel (Ft)
};

type EpuletInfo = {
  nev: string;
  ar: number;
  fenntartas: number; // Ft / nap
  bevetel: number; // Ft / nap
  lakok: number; // hány lakónak ad otthont
  viz: number; // vízkapacitás
  aram: number; // áramkapacitás
  elegedettseg: number;
  utMelle: boolean; // csak út mellé építhető
  minLakossag: number; // ettől a lakosságtól érhető el
  vonzero?: number; // turisztikai vonzerőpont
  hires?: boolean; // híres magyar épület
};

const EPULETEK: Record<EpuletTipus, EpuletInfo> = {
  ut:          { nev: 'Út',            ar: 50,    fenntartas: 0,   bevetel: 0,   lakok: 0,  viz: 0,   aram: 0,   elegedettseg: 0,  utMelle: false, minLakossag: 0 },
  tornacos:    { nev: 'Tornácos ház',  ar: 2000,  fenntartas: 5,   bevetel: 0,   lakok: 10, viz: 0,   aram: 0,   elegedettseg: 0,  utMelle: true,  minLakossag: 0 },
  kocka:       { nev: 'Kockaház',      ar: 4000,  fenntartas: 10,  bevetel: 0,   lakok: 20, viz: 0,   aram: 0,   elegedettseg: 0,  utMelle: true,  minLakossag: 0 },
  bolt:        { nev: 'Bolt',          ar: 5000,  fenntartas: 40,  bevetel: 180, lakok: 0,  viz: 0,   aram: 0,   elegedettseg: 10, utMelle: true,  minLakossag: 0, vonzero: 2 },
  templom:     { nev: 'Barokk templom',ar: 8000,  fenntartas: 30,  bevetel: 0,   lakok: 0,  viz: 0,   aram: 0,   elegedettseg: 10, utMelle: true,  minLakossag: 0, vonzero: 8 },
  viztorony:   { nev: 'Víztorony',     ar: 6000,  fenntartas: 50,  bevetel: 0,   lakok: 0,  viz: 120, aram: 0,   elegedettseg: 0,  utMelle: false, minLakossag: 0 },
  szeleromu:   { nev: 'Szélerőmű',     ar: 7000,  fenntartas: 40,  bevetel: 0,   lakok: 0,  viz: 0,   aram: 120, elegedettseg: 0,  utMelle: false, minLakossag: 0 },
  buszmegallo: { nev: 'Buszmegálló',   ar: 1000,  fenntartas: 15,  bevetel: 0,   lakok: 0,  viz: 0,   aram: 0,   elegedettseg: 3,  utMelle: true,  minLakossag: 0, vonzero: 1 },
  park:        { nev: 'Park',          ar: 1500,  fenntartas: 10,  bevetel: 0,   lakok: 0,  viz: 0,   aram: 0,   elegedettseg: 4,  utMelle: false, minLakossag: 0, vonzero: 4 },
  szelmalom:   { nev: 'Szélmalom',     ar: 9000,  fenntartas: 20,  bevetel: 60,  lakok: 0,  viz: 0,   aram: 0,   elegedettseg: 6,  utMelle: false, minLakossag: 0, vonzero: 12 },
  iskola:      { nev: 'Iskola',        ar: 15000, fenntartas: 120, bevetel: 0,   lakok: 0,  viz: 0,   aram: 0,   elegedettseg: 10, utMelle: true,  minLakossag: 200 },
  piacter:     { nev: 'Piactér',       ar: 12000, fenntartas: 60,  bevetel: 280, lakok: 0,  viz: 0,   aram: 0,   elegedettseg: 10, utMelle: true,  minLakossag: 200, vonzero: 10 },
  panel:       { nev: 'Panelház',      ar: 40000, fenntartas: 150, bevetel: 0,   lakok: 80, viz: 0,   aram: 0,   elegedettseg: 0,  utMelle: true,  minLakossag: 200 },
  // Híres magyar épületek: drágák, de sok turistát vonzanak.
  egrivar:     { nev: 'Egri vár',          ar: 80000,  fenntartas: 300,  bevetel: 0, lakok: 0, viz: 0, aram: 0, elegedettseg: 8,  utMelle: true, minLakossag: 1000, vonzero: 30,  hires: true },
  tihany:      { nev: 'Tihanyi apátság',   ar: 180000, fenntartas: 500,  bevetel: 0, lakok: 0, viz: 0, aram: 0, elegedettseg: 10, utMelle: true, minLakossag: 1000, vonzero: 55,  hires: true },
  esztergom:   { nev: 'Esztergomi bazilika', ar: 260000, fenntartas: 700, bevetel: 0, lakok: 0, viz: 0, aram: 0, elegedettseg: 12, utMelle: true, minLakossag: 3000, vonzero: 80,  hires: true },
  halaszbastya:{ nev: 'Halászbástya',      ar: 350000, fenntartas: 900,  bevetel: 0, lakok: 0, viz: 0, aram: 0, elegedettseg: 12, utMelle: true, minLakossag: 3000, vonzero: 105,  hires: true },
  parlament:   { nev: 'Parlament',         ar: 500000, fenntartas: 1200, bevetel: 0, lakok: 0, viz: 0, aram: 0, elegedettseg: 15, utMelle: true, minLakossag: 3000, vonzero: 145, hires: true },
};

const ESZKOZOK: { id: Eszkoz; nev: string }[] = [
  { id: 'szerkesztes', nev: 'Szerkesztés' },
  { id: 'ut', nev: 'Út' },
  { id: 'tornacos', nev: 'Tornácos ház' },
  { id: 'kocka', nev: 'Kockaház' },
  { id: 'bolt', nev: 'Bolt' },
  { id: 'templom', nev: 'Templom' },
  { id: 'viztorony', nev: 'Víztorony' },
  { id: 'szeleromu', nev: 'Szélerőmű' },
  { id: 'buszmegallo', nev: 'Buszmegálló' },
  { id: 'park', nev: 'Park' },
  { id: 'szelmalom', nev: 'Szélmalom' },
  { id: 'iskola', nev: 'Iskola' },
  { id: 'piacter', nev: 'Piactér' },
  { id: 'panel', nev: 'Panelház' },
  { id: 'egrivar', nev: 'Egri vár' },
  { id: 'tihany', nev: 'Tihanyi apátság' },
  { id: 'esztergom', nev: 'Esztergomi bazilika' },
  { id: 'halaszbastya', nev: 'Halászbástya' },
  { id: 'parlament', nev: 'Parlament' },
  { id: 'bontas', nev: 'Bontás' },
];

const FESTEK_SZINEK = ['#ffffff', '#ffd54f', '#ef9a9a', '#90caf9', '#a5d6a7', '#ce93d8', '#ffab91'];

const VONATOK = [
  { nev: 'Szili', szin: '#1565c0', szoveg: '#ffffff' },
  { nev: 'Gigant', szin: '#ffffff', szoveg: '#1565c0' },
  { nev: 'Bzmot', szin: '#f9a825', szoveg: '#212121' },
];

const MENTES_KULCS = 'polgarmester-allas-v1';
const KEZDO_PENZ = 50000;
const ALAP_VIZ = 30; // a falu kútja
const ALAP_ARAM = 30;
const TURISTA_KOLTES = 90; // Ft / turista, minden 5. napon fizetnek
const TURISTA_FIZETES_NAP = 5; // ennyi naponta hoznak bevételt a turisták
const TELEK_W = 56;
const TELEK_H = 28;

function kulcs(x: number, y: number) {
  return x + ',' + y;
}

function kezdoAllas(): JatekAllas {
  const cellak: Record<string, Cella> = {};
  // Kezdő főutca és egy tornácos ház, hogy legyen honnan indulni.
  for (let x = 2; x <= 6; x++) {
    cellak[kulcs(x, 5)] = { tipus: 'ut', szin: 0, forgatas: 0, szint: 1 };
  }
  cellak[kulcs(3, 4)] = { tipus: 'tornacos', szin: 0, forgatas: 0, szint: 1 };
  return {
    penz: KEZDO_PENZ,
    nap: 1,
    lakossag: 0,
    meret: 10,
    bovitesek: 0,
    cellak,
    kuldetesIdx: 0,
    turistak: 0,
    turistaBevetelOsszes: 0,
  };
}

function szintNev(lakossag: number): string {
  if (lakossag >= 3000) return 'Város';
  if (lakossag >= 1000) return 'Kisváros';
  if (lakossag >= 200) return 'Nagyközség';
  return 'Falu';
}

function bovitesAra(bovitesek: number): number {
  return Math.round(20000 * Math.pow(1.5, bovitesek));
}

function ft(n: number): string {
  return Math.round(n).toLocaleString('hu-HU') + ' Ft';
}

// ---------- Küldetések ----------

type Statisztika = {
  darab: Record<string, number>;
  lakasKapacitas: number;
  vizKapacitas: number;
  aramKapacitas: number;
  fenntartas: number;
  bevetel: number;
  elegedettseg: number;
  buszmegallok: { x: number; y: number }[];
  vonzero: number; // összes turisztikai vonzerő
  hiresDarab: number; // híres épületek száma
};

type Kuldetes = {
  szoveg: string;
  jutalom: number;
  kesz: (a: JatekAllas, s: Statisztika) => boolean;
};

const KULDETESEK: Kuldetes[] = [
  {
    szoveg: 'Építs összesen 5 tornácos házat út mellé!',
    jutalom: 3000,
    kesz: (_a, s) => (s.darab['tornacos'] || 0) >= 5,
  },
  {
    szoveg: 'Építs legalább 10 úttelket, hogy minden ház elérhető legyen!',
    jutalom: 2000,
    kesz: (_a, s) => (s.darab['ut'] || 0) >= 10,
  },
  {
    szoveg: 'Építs boltot és barokk templomot!',
    jutalom: 5000,
    kesz: (_a, s) => (s.darab['bolt'] || 0) >= 1 && (s.darab['templom'] || 0) >= 1,
  },
  {
    szoveg: 'Érd el az 50 lakost!',
    jutalom: 5000,
    kesz: (a) => a.lakossag >= 50,
  },
  {
    szoveg: 'Építs víztornyot és szélerőművet!',
    jutalom: 6000,
    kesz: (_a, s) => (s.darab['viztorony'] || 0) >= 1 && (s.darab['szeleromu'] || 0) >= 1,
  },
  {
    szoveg: 'Építs 2 buszmegállót, hogy elinduljon az Ikarus busz!',
    jutalom: 4000,
    kesz: (_a, s) => (s.darab['buszmegallo'] || 0) >= 2,
  },
  {
    szoveg: 'Érd el a 200 lakost, és legyél Nagyközség!',
    jutalom: 12000,
    kesz: (a) => a.lakossag >= 200,
  },
  {
    szoveg: 'Építs iskolát és piacteret!',
    jutalom: 10000,
    kesz: (_a, s) => (s.darab['iskola'] || 0) >= 1 && (s.darab['piacter'] || 0) >= 1,
  },
  {
    szoveg: 'Érd el az 1000 lakost, és legyél Kisváros!',
    jutalom: 30000,
    kesz: (a) => a.lakossag >= 1000,
  },
  {
    szoveg: 'Építs egy híres magyar épületet (pl. Egri vár), hogy turisták jöjjenek!',
    jutalom: 20000,
    kesz: (_a, s) => s.hiresDarab >= 1,
  },
  {
    szoveg: 'Legyen egyszerre legalább 100 turista a városodban!',
    jutalom: 25000,
    kesz: (a) => (a.turistak || 0) >= 100,
  },
  {
    szoveg: 'Keress összesen 50 000 Ft-ot a turistákból!',
    jutalom: 40000,
    kesz: (a) => (a.turistaBevetelOsszes || 0) >= 50000,
  },
];

// ---------- Grafika: részletes magyar épületek SVG-ben ----------

function Ablak({ x, y, w = 9, h = 12 }: { x: number; y: number; w?: number; h?: number }) {
  return (
    <G>
      <Rect x={x} y={y} width={w} height={h} fill="#b3e5fc" stroke="#5d4037" strokeWidth={1.4} />
      <Line x1={x + w / 2} y1={y} x2={x + w / 2} y2={y + h} stroke="#5d4037" strokeWidth={1} />
      <Line x1={x} y1={y + h / 2} x2={x + w} y2={y + h / 2} stroke="#5d4037" strokeWidth={1} />
      <Path d={`M${x} ${y} h${w / 2} v${h / 3} q-${w / 4} -2 -${w / 2} 0 Z`} fill="#ffffff" opacity={0.85} />
    </G>
  );
}

function Fa({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <G transform={`translate(${x} ${y}) scale(${s})`}>
      <Rect x={-1.6} y={-8} width={3.2} height={9} fill="#6d4c41" />
      <Circle cx={0} cy={-15} r={8} fill="#2e7d32" />
      <Circle cx={-6} cy={-10} r={5.5} fill="#43a047" />
      <Circle cx={6} cy={-10} r={5.5} fill="#388e3c" />
      <Circle cx={-3} cy={-17} r={1.4} fill="#e53935" />
      <Circle cx={4} cy={-13} r={1.4} fill="#e53935" />
    </G>
  );
}

function Kerites({ x, y, w }: { x: number; y: number; w: number }) {
  const lecek = [];
  for (let i = 0; i <= w; i += 6) lecek.push(i);
  return (
    <G>
      <Line x1={x} y1={y + 3} x2={x + w} y2={y + 3} stroke="#8d6e63" strokeWidth={1.6} />
      {lecek.map((i) => (
        <Path key={i} d={`M${x + i} ${y + 8} v-8 l1.8 -2 l1.8 2 v8 Z`} fill="#a1887f" stroke="#6d4c41" strokeWidth={0.5} />
      ))}
    </G>
  );
}

function Viragok({ x, y, szin }: { x: number; y: number; szin: string }) {
  return (
    <G>
      {[0, 7, 14, 21].map((i) => (
        <G key={i}>
          <Line x1={x + i} y1={y} x2={x + i} y2={y - 5} stroke="#2e7d32" strokeWidth={1.2} />
          <Circle cx={x + i} cy={y - 6} r={2.4} fill={i % 14 === 0 ? '#e53935' : szin} />
          <Circle cx={x + i} cy={y - 6} r={0.9} fill="#fff59d" />
        </G>
      ))}
    </G>
  );
}

// Egy épület rajza 100x100-as vásznon. A festés a fő fal/felület színét változtatja,
// a forgatás tükrözi az épületet, a fejlesztést csillagok jelzik.
function EpuletGrafika({
  tipus,
  szin,
  forgatas = 0,
  szint = 1,
  meret = 58,
}: {
  tipus: EpuletTipus;
  szin: number;
  forgatas?: number;
  szint?: number;
  meret?: number;
}) {
  const festek = FESTEK_SZINEK[szin % FESTEK_SZINEK.length];
  const alap = szin === 0;
  const tukor = forgatas === 90 || forgatas === 270;
  let rajz: ReactNode = null;

  if (tipus === 'tornacos') {
    const fal = alap ? '#fffdf5' : festek;
    rajz = (
      <G>
        <Fa x={86} y={88} s={0.9} />
        <Polygon points="18,58 50,40 82,58 76,64 50,50 24,64" fill="#c8a165" stroke="#8d6e35" strokeWidth={1.5} />
        {[30, 40, 50, 60, 70].map((x) => (
          <Line key={x} x1={x} y1={x < 50 ? 58 - (x - 18) * 0.45 : 58 - (82 - x) * 0.45} x2={x} y2={63} stroke="#a67c3d" strokeWidth={1} />
        ))}
        <Rect x={26} y={60} width={48} height={28} fill={fal} stroke="#8d6e63" strokeWidth={1.5} />
        <Polygon points="74,60 84,54 84,82 74,88" fill="#f1e6d2" stroke="#8d6e63" strokeWidth={1.2} />
        <Rect x={22} y={66} width={56} height={4} fill="#8d6e63" />
        {[25, 37, 49, 61, 73].map((x) => (
          <Rect key={x} x={x} y={66} width={3} height={22} fill="#6d4c41" />
        ))}
        <Ablak x={30} y={72} w={8} h={10} />
        <Ablak x={63} y={72} w={8} h={10} />
        <Rect x={45} y={71} width={10} height={17} fill="#5d4037" stroke="#3e2723" />
        <Circle cx={53} cy={80} r={1.2} fill="#ffd54f" />
        <Kerites x={8} y={86} w={30} />
        <Kerites x={62} y={86} w={30} />
        <Viragok x={30} y={93} szin="#ec407a" />
      </G>
    );
  } else if (tipus === 'kocka') {
    const fal = alap ? '#ffe0b2' : festek;
    rajz = (
      <G>
        <Fa x={12} y={90} s={0.85} />
        <Rect x={63} y={34} width={8} height={16} fill="#bcaaa4" stroke="#6d4c41" />
        <Rect x={61} y={31} width={12} height={4} fill="#8d6e63" />
        <Polygon points="50,28 84,52 72,58 50,42 28,58 16,52" fill="#c62828" stroke="#7f1414" strokeWidth={1.5} />
        {[34, 42, 50, 58, 66].map((x) => (
          <Line key={x} x1={x} y1={52 - Math.abs(50 - x) * 0.55} x2={x} y2={57} stroke="#8e1616" strokeWidth={1.2} />
        ))}
        <Rect x={26} y={56} width={48} height={32} fill={fal} stroke="#8d6e63" strokeWidth={1.5} />
        <Polygon points="74,56 84,50 84,82 74,88" fill="#f5d7a8" stroke="#8d6e63" strokeWidth={1.2} />
        <Ablak x={31} y={62} />
        <Ablak x={60} y={62} />
        <Rect x={45} y={68} width={11} height={20} fill="#4e342e" stroke="#2d1b16" />
        <Rect x={47} y={70} width={7} height={7} fill="#b3e5fc" />
        <Circle cx={53.5} cy={79} r={1.2} fill="#ffd54f" />
        <Rect x={26} y={84} width={48} height={4} fill="#a1887f" />
        <Kerites x={16} y={86} w={68} />
        <Viragok x={34} y={94} szin="#ab47bc" />
      </G>
    );
  } else if (tipus === 'bolt') {
    const fal = alap ? '#ffe082' : festek;
    rajz = (
      <G>
        <Polygon points="14,42 50,26 86,42 78,48 50,36 22,48" fill="#6d4c41" stroke="#3e2723" strokeWidth={1.5} />
        <Rect x={22} y={46} width={56} height={42} fill={fal} stroke="#8d6e63" strokeWidth={1.5} />
        <Rect x={28} y={48} width={44} height={11} fill="#1565c0" stroke="#0d47a1" />
        <SvgText x={50} y={57} fontSize={10} fontWeight="bold" fill="#ffffff" textAnchor="middle">BOLT</SvgText>
        <Polygon points="26,62 74,62 70,69 30,69" fill="#c62828" />
        {[32, 42, 52, 62].map((x) => (
          <Polygon key={x} points={`${x},62 ${x + 5},62 ${x + 4},69 ${x - 1},69`} fill="#ffffff" />
        ))}
        <Rect x={28} y={70} width={24} height={15} fill="#b3e5fc" stroke="#5d4037" strokeWidth={1.5} />
        <Line x1={28} y1={77} x2={52} y2={77} stroke="#5d4037" />
        {[32, 39, 46].map((x) => (
          <Rect key={x} x={x} y={72} width={4} height={4} fill="#ef6c00" />
        ))}
        <Rect x={58} y={69} width={13} height={19} fill="#4e342e" />
        <Rect x={60} y={71} width={9} height={8} fill="#b3e5fc" />
        <Rect x={24} y={85} width={10} height={7} fill="#8d6e63" stroke="#5d4037" />
        <Circle cx={27} cy={84} r={3} fill="#e53935" />
        <Circle cx={32} cy={84} r={3} fill="#fb8c00" />
      </G>
    );
  } else if (tipus === 'templom') {
    const fal = alap ? '#fff8e1' : festek;
    rajz = (
      <G>
        <Fa x={90} y={90} s={0.8} />
        <Polygon points="38,58 74,44 90,58 82,64 58,54 42,64" fill="#c62828" stroke="#7f1414" strokeWidth={1.5} />
        <Rect x={42} y={60} width={42} height={28} fill={fal} stroke="#8d6e63" strokeWidth={1.5} />
        {[50, 63, 76].map((x) => (
          <Path key={x} d={`M${x} 84 v-13 a4 5 0 0 1 8 0 v13 Z`} fill="#90caf9" stroke="#5d4037" strokeWidth={1.2} />
        ))}
        <Rect x={18} y={38} width={24} height={50} fill={fal} stroke="#8d6e63" strokeWidth={1.8} />
        <Rect x={15} y={34} width={30} height={6} fill="#d7ccc8" stroke="#8d6e63" />
        <Path d="M30 6 C38 14 42 20 40 28 C39 33 35 35 30 35 C25 35 21 33 20 28 C18 20 22 14 30 6 Z" fill="#37474f" stroke="#102027" strokeWidth={1.5} />
        <Line x1={30} y1={0} x2={30} y2={8} stroke="#f9a825" strokeWidth={2} />
        <Line x1={26} y1={4} x2={34} y2={4} stroke="#f9a825" strokeWidth={2} />
        <Circle cx={30} cy={47} r={7} fill="#ffffff" stroke="#5d4037" strokeWidth={1.6} />
        <Line x1={30} y1={47} x2={30} y2={42} stroke="#212121" strokeWidth={1.6} />
        <Line x1={30} y1={47} x2={34} y2={49} stroke="#212121" strokeWidth={1.6} />
        <Path d="M25 72 v-9 a5 6 0 0 1 10 0 v9 Z" fill="#90caf9" stroke="#5d4037" strokeWidth={1.2} />
        <Path d="M24 88 v-11 a6 7 0 0 1 12 0 v11 Z" fill="#4e342e" stroke="#2d1b16" />
        <Kerites x={8} y={86} w={84} />
      </G>
    );
  } else if (tipus === 'viztorony') {
    rajz = (
      <G>
        <Polygon points="34,88 42,52 58,52 66,88" fill="#b5654d" stroke="#6d3423" strokeWidth={1.6} />
        {[60, 68, 76, 84].map((y) => (
          <Line key={y} x1={38 - (y - 60) * 0.18} y1={y} x2={62 + (y - 60) * 0.18} y2={y} stroke="#8d4430" strokeWidth={1.2} />
        ))}
        <Path d="M45 88 v-12 a5 6 0 0 1 10 0 v12 Z" fill="#4e342e" />
        <Ablak x={46} y={58} w={8} h={9} />
        <Rect x={28} y={34} width={44} height={20} rx={5} fill={alap ? '#90a4ae' : festek} stroke="#455a64" strokeWidth={1.8} />
        <Line x1={28} y1={44} x2={72} y2={44} stroke="#607d8b" strokeWidth={2} />
        <Polygon points="24,36 50,20 76,36" fill="#795548" stroke="#4e342e" strokeWidth={1.5} />
        <Line x1={50} y1={12} x2={50} y2={21} stroke="#37474f" strokeWidth={2} />
        <Circle cx={50} cy={11} r={2.5} fill="#c62828" />
        <Fa x={14} y={92} s={0.8} />
        <Fa x={88} y={92} s={0.8} />
      </G>
    );
  } else if (tipus === 'szeleromu') {
    rajz = (
      <G>
        <Polygon points="46,90 49,38 51,38 54,90" fill={alap ? '#eceff1' : festek} stroke="#90a4ae" strokeWidth={1.4} />
        <Rect x={40} y={88} width={20} height={4} fill="#b0bec5" />
        <G>
          <Polygon points="50,34 46,6 53,4" fill="#ffffff" stroke="#78909c" strokeWidth={1.2} />
          <Polygon points="50,34 76,48 72,54" fill="#ffffff" stroke="#78909c" strokeWidth={1.2} />
          <Polygon points="50,34 28,52 24,46" fill="#ffffff" stroke="#78909c" strokeWidth={1.2} />
        </G>
        <Circle cx={50} cy={34} r={5} fill="#1565c0" stroke="#0d47a1" strokeWidth={1.5} />
        <Fa x={18} y={92} s={0.75} />
        <Fa x={84} y={92} s={0.75} />
        <Viragok x={34} y={95} szin="#fdd835" />
      </G>
    );
  } else if (tipus === 'buszmegallo') {
    rajz = (
      <G>
        <Rect x={22} y={42} width={4} height={46} fill="#455a64" />
        <Rect x={74} y={42} width={4} height={46} fill="#455a64" />
        <Polygon points="14,44 50,32 86,44 80,50 50,40 20,50" fill={alap ? '#1565c0' : festek} stroke="#0d47a1" strokeWidth={1.4} />
        <Rect x={28} y={50} width={44} height={24} fill="#b3e5fc" opacity={0.55} stroke="#78909c" />
        <Rect x={30} y={76} width={40} height={4} fill="#8d6e63" />
        <Rect x={30} y={70} width={40} height={3} fill="#a1887f" />
        <Rect x={34} y={80} width={4} height={8} fill="#5d4037" />
        <Rect x={62} y={80} width={4} height={8} fill="#5d4037" />
        <Line x1={86} y1={88} x2={86} y2={38} stroke="#37474f" strokeWidth={2.4} />
        <Circle cx={86} cy={32} r={10} fill="#f9a825" stroke="#37474f" strokeWidth={1.8} />
        <SvgText x={86} y={37} fontSize={12} fontWeight="bold" fill="#212121" textAnchor="middle">B</SvgText>
      </G>
    );
  } else if (tipus === 'park') {
    rajz = (
      <G>
        <Ellipse cx={50} cy={82} rx={34} ry={10} fill="#a5d6a7" />
        <Fa x={24} y={82} s={1.25} />
        <Fa x={78} y={80} s={1.05} />
        <Ellipse cx={50} cy={84} rx={17} ry={6} fill="#90caf9" stroke="#64b5f6" strokeWidth={1.5} />
        <Rect x={47} y={66} width={6} height={16} fill="#90a4ae" />
        <Ellipse cx={50} cy={66} rx={10} ry={3.5} fill="#bbdefb" stroke="#64b5f6" />
        <Path d="M50 54 q-8 6 -10 12 M50 52 v14 M50 54 q8 6 10 12" stroke="#64b5f6" strokeWidth={2} fill="none" />
        <Circle cx={50} cy={52} r={2.5} fill="#42a5f5" />
        <Rect x={28} y={86} width={18} height={3.5} fill="#8d6e63" />
        <Rect x={30} y={90} width={3} height={5} fill="#5d4037" />
        <Rect x={41} y={90} width={3} height={5} fill="#5d4037" />
        <Viragok x={58} y={94} szin={alap ? '#ec407a' : festek} />
      </G>
    );
  } else if (tipus === 'szelmalom') {
    rajz = (
      <G>
        <Polygon points="34,90 40,42 60,42 66,90" fill={alap ? '#fffdf5' : festek} stroke="#8d6e63" strokeWidth={1.6} />
        <Polygon points="34,46 50,26 66,46" fill="#c8a165" stroke="#8d6e35" strokeWidth={1.5} />
        <Ablak x={46} y={54} w={8} h={10} />
        <Path d="M44 90 v-14 a6 7 0 0 1 12 0 v14 Z" fill="#5d4037" />
        <G stroke="#6d4c41" strokeWidth={2.4}>
          <Line x1={50} y1={38} x2={24} y2={12} />
          <Line x1={50} y1={38} x2={76} y2={12} />
          <Line x1={50} y1={38} x2={24} y2={64} />
          <Line x1={50} y1={38} x2={76} y2={64} />
        </G>
        <G fill="#efebe9" stroke="#8d6e63">
          <Polygon points="24,12 34,16 28,24 20,20" />
          <Polygon points="76,12 80,20 72,24 66,16" />
          <Polygon points="24,64 20,56 28,52 34,60" />
          <Polygon points="76,64 66,60 72,52 80,56" />
        </G>
        <Circle cx={50} cy={38} r={4} fill="#4e342e" />
        <Kerites x={10} y={87} w={80} />
      </G>
    );
  } else if (tipus === 'iskola') {
    const fal = alap ? '#ffecb3' : festek;
    rajz = (
      <G>
        <Line x1={50} y1={8} x2={50} y2={30} stroke="#37474f" strokeWidth={2} />
        <Polygon points="50,9 64,12 50,16" fill="#c62828" />
        <Polygon points="50,13 64,16 50,20" fill="#ffffff" />
        <Polygon points="50,17 64,20 50,24" fill="#2e7d32" />
        <Polygon points="12,40 50,26 88,40 80,46 50,34 20,46" fill="#8d3b2f" stroke="#5d241b" strokeWidth={1.5} />
        <Rect x={18} y={44} width={64} height={44} fill={fal} stroke="#8d6e63" strokeWidth={1.6} />
        <Rect x={34} y={46} width={32} height={10} fill="#ffffff" stroke="#8d6e63" />
        <SvgText x={50} y={54} fontSize={8.5} fontWeight="bold" fill="#37474f" textAnchor="middle">ISKOLA</SvgText>
        {[23, 34, 59, 70].map((x) => (
          <Ablak key={x} x={x} y={60} w={8} h={10} />
        ))}
        <Rect x={44} y={66} width={12} height={22} fill="#4e342e" />
        <Rect x={46} y={68} width={8} height={8} fill="#b3e5fc" />
        <Fa x={10} y={92} s={0.8} />
        <Fa x={92} y={92} s={0.8} />
        <Kerites x={14} y={87} w={72} />
      </G>
    );
  } else if (tipus === 'piacter') {
    const ponyva = alap ? '#c62828' : festek;
    rajz = (
      <G>
        <Ellipse cx={50} cy={88} rx={38} ry={9} fill="#d7ccc8" />
        {[16, 52].map((x, idx) => (
          <G key={x}>
            <Rect x={x + 3} y={58} width={3} height={26} fill="#6d4c41" />
            <Rect x={x + 26} y={58} width={3} height={26} fill="#6d4c41" />
            <Polygon points={`${x},58 ${x + 16},44 ${x + 32},58`} fill={idx === 0 ? ponyva : '#1565c0'} stroke="#4e342e" strokeWidth={1.2} />
            <Polygon points={`${x + 8},51 ${x + 16},44 ${x + 24},51 ${x + 16},58`} fill="#ffffff" opacity={0.9} />
            <Rect x={x + 2} y={70} width={28} height={12} fill="#a1887f" stroke="#5d4037" />
            {[6, 13, 20].map((i) => (
              <Circle key={i} cx={x + i} cy={68} r={3.4} fill={i === 13 ? '#fb8c00' : '#e53935'} />
            ))}
          </G>
        ))}
        <Rect x={34} y={84} width={12} height={9} fill="#8d6e63" stroke="#5d4037" />
        <Rect x={56} y={84} width={12} height={9} fill="#8d6e63" stroke="#5d4037" />
        <Circle cx={38} cy={83} r={3} fill="#fdd835" />
        <Circle cx={43} cy={83} r={3} fill="#7cb342" />
        <Circle cx={60} cy={83} r={3} fill="#e53935" />
        <Circle cx={65} cy={83} r={3} fill="#fb8c00" />
      </G>
    );
  } else if (tipus === 'panel') {
    const fal = alap ? '#cfd8dc' : festek;
    const emeletek = [0, 1, 2, 3];
    rajz = (
      <G>
        <Rect x={24} y={14} width={52} height={76} fill={fal} stroke="#607d8b" strokeWidth={1.8} />
        <Rect x={20} y={10} width={60} height={7} fill="#78909c" stroke="#455a64" />
        <Rect x={58} y={4} width={12} height={7} fill="#90a4ae" stroke="#607d8b" />
        {emeletek.map((e) => (
          <G key={e}>
            <Line x1={24} y1={32 + e * 17} x2={76} y2={32 + e * 17} stroke="#90a4ae" strokeWidth={1.4} />
            {[28, 43, 60].map((x, i) => (
              <G key={x}>
                <Rect x={x} y={19 + e * 17} width={9} height={10} fill={e === 1 && i === 1 ? '#fff59d' : '#b3e5fc'} stroke="#607d8b" />
                {i !== 1 && (
                  <G>
                    <Rect x={x - 2} y={29 + e * 17} width={13} height={4} fill="#eceff1" stroke="#78909c" />
                    <Line x1={x - 2} y1={27 + e * 17} x2={x + 11} y2={27 + e * 17} stroke="#78909c" strokeWidth={1.4} />
                  </G>
                )}
              </G>
            ))}
          </G>
        ))}
        <Rect x={44} y={76} width={12} height={14} fill="#37474f" />
        <Polygon points="40,76 60,76 56,71 44,71" fill="#546e7a" />
        <Fa x={12} y={92} s={0.85} />
        <Fa x={90} y={92} s={0.85} />
      </G>
    );
  } else if (tipus === 'egrivar') {
    // Fotó alapján: kő várfalak, kerek bástya zászlóval, piros tetős tornyok,
    // zöld várudvar, fehér és sárga épületek piros tetővel, ágyúk a falon.
    const ko = alap ? '#c9b896' : festek;
    const koSotet = alap ? '#a8946f' : festek;
    rajz = (
      <G>
        <Polygon points="0,98 18,76 82,76 100,98" fill="#558b2f" />
        <Polygon points="8,84 26,70 74,70 92,84 84,92 16,92" fill="#33691e" opacity={0.55} />
        {/* hátsó épületek a várudvarban */}
        <Rect x={34} y={34} width={34} height={18} fill="#fff8e1" stroke="#8d6e63" strokeWidth={1.2} />
        <Polygon points="31,35 51,24 71,35" fill="#b23a2e" stroke="#6e1f16" strokeWidth={1.3} />
        <Rect x={18} y={40} width={18} height={14} fill="#f2b25c" stroke="#8d6e63" strokeWidth={1.1} />
        <Polygon points="15,41 27,32 39,41" fill="#a83226" stroke="#6e1f16" strokeWidth={1.2} />
        {[40, 49, 58].map((x) => (
          <Rect key={x} x={x} y={40} width={5} height={7} fill="#5d4037" />
        ))}
        <Ellipse cx={51} cy={58} rx={24} ry={6} fill="#7cb342" />
        {/* bal oldali kerek torony kúpos piros tetővel */}
        <Rect x={8} y={42} width={17} height={34} fill="#d8a077" stroke="#8d5a3b" strokeWidth={1.4} />
        <Polygon points="5,44 16.5,27 28,44" fill="#a83226" stroke="#6e1f16" strokeWidth={1.4} />
        <Rect x={14} y={54} width={5} height={8} fill="#37474f" />
        {/* várfalak */}
        <Polygon points="2,94 2,62 34,54 34,86 18,94" fill={ko} stroke="#6d5c43" strokeWidth={1.7} />
        <Polygon points="30,88 30,58 68,52 68,82 52,90" fill={ko} stroke="#6d5c43" strokeWidth={1.7} />
        {[40, 52, 64, 76].map((y) => (
          <Line key={'a' + y} x1={4} y1={y + 12} x2={32} y2={y + 6} stroke={koSotet} strokeWidth={1} />
        ))}
        {[62, 70, 78].map((y) => (
          <Line key={'b' + y} x1={31} y1={y} x2={67} y2={y - 5} stroke={koSotet} strokeWidth={1} />
        ))}
        {[8, 20, 38, 52].map((x) => (
          <Rect key={'f' + x} x={x} y={x < 30 ? 55 : 49} width={7} height={8} fill={ko} stroke="#6d5c43" strokeWidth={1.1} />
        ))}
        {/* középső torony piros sátortetővel */}
        <Rect x={40} y={48} width={19} height={34} fill="#cbb896" stroke="#6d5c43" strokeWidth={1.5} />
        <Polygon points="36,50 49.5,34 63,50" fill="#c0392b" stroke="#6e1f16" strokeWidth={1.5} />
        <Rect x={46} y={56} width={7} height={6} fill="#263238" />
        {/* jobb oldali nagy kerek bástya, tetején fű és zászló */}
        <Path d="M64 52 h34 v26 a17 10 0 0 1 -34 0 Z" fill={ko} stroke="#6d5c43" strokeWidth={1.7} />
        <Ellipse cx={81} cy={52} rx={17} ry={6.5} fill="#8bc34a" stroke="#6d5c43" strokeWidth={1.3} />
        {[70, 81, 92].map((x) => (
          <Line key={'c' + x} x1={x} y1={58} x2={x} y2={80} stroke={koSotet} strokeWidth={1} />
        ))}
        <Line x1={81} y1={52} x2={81} y2={28} stroke="#4e342e" strokeWidth={2} />
        <Polygon points="81,28 94,31 81,34" fill="#c62828" />
        <Polygon points="81,31 94,34 81,37" fill="#ffffff" />
        <Polygon points="81,34 94,37 81,40" fill="#2e7d32" />
        {/* ágyúk a falon */}
        {[18, 30].map((x) => (
          <G key={'agyu' + x}>
            <Circle cx={x} cy={66} r={3.4} fill="#212121" />
            <Rect x={x - 2} y={58} width={13} height={4} rx={2} fill="#37474f" transform={`rotate(-16 ${x} 60)`} />
          </G>
        ))}
        <Fa x={12} y={97} s={0.95} />
        <Fa x={90} y={97} s={0.9} />
        <Fa x={68} y={94} s={0.75} />
      </G>
    );
  } else if (tipus === 'tihany') {
    // Fotó alapján: fehér kéttornyú barokk templom sötét hagymasisakokkal és
    // órákkal, piros cseréptetős kolostor, domb és a Balaton kék vize.
    const fal = alap ? '#fffaf0' : festek;
    rajz = (
      <G>
        <Rect x={0} y={8} width={100} height={34} fill="#29b6d8" />
        {[8, 30, 55, 78].map((x) => (
          <Path key={x} d={`M${x} ${18 + (x % 3) * 5} q6 -3 12 0`} stroke="#b3e5fc" strokeWidth={1.8} fill="none" />
        ))}
        <Polygon points="0,98 0,58 34,44 78,50 100,66 100,98" fill="#7cb342" />
        <Ellipse cx={34} cy={90} rx={30} ry={8} fill="#b0a090" />
        <Ellipse cx={34} cy={90} rx={19} ry={5} fill="#8d7c6a" />
        {/* kolostorépület jobbra, narancs-piros tetővel */}
        <Polygon points="46,58 96,50 100,62 52,70" fill="#d84315" stroke="#7a2408" strokeWidth={1.4} />
        {[58, 70, 82].map((x) => (
          <Line key={'t' + x} x1={x} y1={56 - (x - 46) * 0.16} x2={x + 4} y2={67 - (x - 46) * 0.16} stroke="#a52f0d" strokeWidth={1.1} />
        ))}
        <Polygon points="52,70 100,62 100,86 52,90" fill={fal} stroke="#8d6e63" strokeWidth={1.4} />
        {[60, 71, 82, 92].map((x) => (
          <Rect key={'a' + x} x={x} y={72 - (x - 60) * 0.12} width={5.5} height={8} fill="#5d4037" stroke="#8d6e63" strokeWidth={0.8} />
        ))}
        {[64, 84].map((x) => (
          <Rect key={'k' + x} x={x} y={48 - (x - 64) * 0.1} width={6} height={9} fill="#ffffff" stroke="#8d6e63" strokeWidth={1} />
        ))}
        {/* templomhajó */}
        <Polygon points="24,46 52,36 62,48 34,56" fill="#d84315" stroke="#7a2408" strokeWidth={1.3} />
        <Rect x={26} y={52} width={28} height={30} fill={fal} stroke="#8d6e63" strokeWidth={1.4} />
        {/* két torony sötét hagymasisakkal */}
        {[12, 34].map((x) => (
          <G key={'torony' + x}>
            <Rect x={x} y={34} width={17} height={52} fill={fal} stroke="#8d6e63" strokeWidth={1.6} />
            <Rect x={x - 1.5} y={31} width={20} height={5} fill="#efe3cf" stroke="#8d6e63" strokeWidth={1.1} />
            <Path d={`M${x + 8.5} 8 C${x + 15} 15 ${x + 17} 21 ${x + 15.5} 27 C${x + 14} 31 ${x + 3} 31 ${x + 1.5} 27 C${x} 21 ${x + 2} 15 ${x + 8.5} 8 Z`} fill="#3e2723" stroke="#1b100c" strokeWidth={1.4} />
            <Circle cx={x + 8.5} cy={7} r={2.2} fill="#f9a825" />
            <Line x1={x + 8.5} y1={0} x2={x + 8.5} y2={6} stroke="#37474f" strokeWidth={1.8} />
            <Line x1={x + 5} y1={2.5} x2={x + 12} y2={2.5} stroke="#37474f" strokeWidth={1.8} />
            <Circle cx={x + 8.5} cy={43} r={5} fill="#ffffff" stroke="#5d4037" strokeWidth={1.3} />
            <Line x1={x + 8.5} y1={43} x2={x + 8.5} y2={39.5} stroke="#212121" strokeWidth={1.3} />
            <Line x1={x + 8.5} y1={43} x2={x + 11.5} y2={44.5} stroke="#212121" strokeWidth={1.3} />
            <Path d={`M${x + 5} 62 v-8 a3.5 4.5 0 0 1 7 0 v8 Z`} fill="#8d5a3b" stroke="#5d4037" strokeWidth={1} />
          </G>
        ))}
        <Path d="M25 86 v-11 a6 7 0 0 1 12 0 v11 Z" fill="#4e342e" stroke="#2d1b16" strokeWidth={1.3} />
        <Polygon points="20,74 42,74 38,68 24,68" fill="#efe3cf" stroke="#8d6e63" />
        {/* fenyők elöl */}
        {[66, 80].map((x) => (
          <G key={'fenyo' + x}>
            <Rect x={x - 1.5} y={88} width={3} height={8} fill="#5d4037" />
            <Polygon points={`${x - 9},90 ${x},64 ${x + 9},90`} fill="#1b5e20" />
            <Polygon points={`${x - 7},80 ${x},58 ${x + 7},80`} fill="#2e7d32" />
          </G>
        ))}
        <Fa x={6} y={94} s={0.85} />
      </G>
    );
  } else if (tipus === 'esztergom') {
    // Fotó alapján: hatalmas zöld kupola kereszttel, két kisebb zöld kupolás
    // harangtorony, nyolc oszlopos klasszicista oszlopcsarnok timpanonnal, lépcső.
    const fal = alap ? '#e8dcc4' : festek;
    rajz = (
      <G>
        <Polygon points="0,98 14,84 86,84 100,98" fill="#7cb342" />
        <Ellipse cx={10} cy={62} rx={14} ry={5} fill="#64b5f6" />
        {/* oldalszárnyak */}
        <Rect x={6} y={56} width={24} height={30} fill={fal} stroke="#8d6e63" strokeWidth={1.4} />
        <Rect x={70} y={56} width={24} height={30} fill={fal} stroke="#8d6e63" strokeWidth={1.4} />
        <Path d="M11 76 v-9 a4 5 0 0 1 8 0 v9 Z" fill="#5d4037" />
        <Path d="M81 76 v-9 a4 5 0 0 1 8 0 v9 Z" fill="#5d4037" />
        {/* két harangtorony zöld kupolával */}
        {[14, 74].map((x) => (
          <G key={'torony' + x}>
            <Rect x={x} y={40} width={13} height={34} fill={fal} stroke="#8d6e63" strokeWidth={1.4} />
            <Path d={`M${x - 1} 42 C${x} 32 ${x + 3} 28 ${x + 6.5} 28 C${x + 10} 28 ${x + 13} 32 ${x + 14} 42 Z`} fill="#5f9e8a" stroke="#2f5d4e" strokeWidth={1.4} />
            <Line x1={x + 6.5} y1={21} x2={x + 6.5} y2={28} stroke="#f9a825" strokeWidth={1.8} />
            <Line x1={x + 3.5} y1={24} x2={x + 9.5} y2={24} stroke="#f9a825" strokeWidth={1.8} />
            <Path d={`M${x + 3.5} 58 v-9 a3 4 0 0 1 6 0 v9 Z`} fill="#37474f" />
            <Circle cx={x + 6.5} cy={68} r={3.4} fill="#fff8e1" stroke="#8d6e63" />
          </G>
        ))}
        {/* fő épület és oszlopcsarnok */}
        <Rect x={26} y={50} width={48} height={36} fill={fal} stroke="#8d6e63" strokeWidth={1.5} />
        <Polygon points="22,52 50,40 78,52" fill="#d9c8a9" stroke="#8d6e63" strokeWidth={1.5} />
        <Rect x={24} y={52} width={52} height={4} fill="#efe3cf" stroke="#8d6e63" strokeWidth={1} />
        {[28, 34, 40, 46, 52, 58, 64, 70].map((x) => (
          <G key={'oszlop' + x}>
            <Rect x={x} y={56} width={4} height={27} fill="#fffaf0" stroke="#a08b6d" strokeWidth={0.9} />
            <Rect x={x - 1} y={54.5} width={6} height={2.6} fill="#efe3cf" stroke="#a08b6d" strokeWidth={0.7} />
            <Rect x={x - 1} y={82} width={6} height={2.6} fill="#efe3cf" stroke="#a08b6d" strokeWidth={0.7} />
          </G>
        ))}
        <Rect x={46.5} y={64} width={7} height={19} fill="#1b5e20" stroke="#0d3311" strokeWidth={1.1} />
        {/* kupoladob oszlopokkal */}
        <Rect x={33} y={34} width={34} height={13} fill={fal} stroke="#8d6e63" strokeWidth={1.4} />
        {[36, 41, 46, 51, 56, 61].map((x) => (
          <Rect key={'dob' + x} x={x} y={36} width={3} height={10} fill="#fffaf0" stroke="#a08b6d" strokeWidth={0.7} />
        ))}
        <Rect x={31} y={45} width={38} height={3.5} fill="#d9c8a9" stroke="#8d6e63" />
        {/* hatalmas zöld kupola */}
        <Path d="M31 35 C33 18 41 9 50 9 C59 9 67 18 69 35 Z" fill="#6db39b" stroke="#2f5d4e" strokeWidth={1.7} />
        <Path d="M39 34 C40 23 44 15 50 10 M61 34 C60 23 56 15 50 10 M50 34 V10" stroke="#2f5d4e" strokeWidth={1.1} fill="none" />
        <Rect x={46} y={4} width={8} height={7} fill="#e8dcc4" stroke="#8d6e63" />
        <Line x1={50} y1={0} x2={50} y2={5} stroke="#f9a825" strokeWidth={2} />
        <Line x1={46} y1={2.5} x2={54} y2={2.5} stroke="#f9a825" strokeWidth={2} />
        {/* lépcső és tér */}
        <Polygon points="30,98 38,86 62,86 70,98" fill="#cfc4ae" stroke="#8d7c5f" strokeWidth={1.2} />
        {[89, 92, 95].map((y) => (
          <Line key={'lepcso' + y} x1={36 - (y - 86)} y1={y} x2={64 + (y - 86)} y2={y} stroke="#8d7c5f" strokeWidth={1} />
        ))}
        <Fa x={8} y={94} s={0.9} />
        <Fa x={93} y={94} s={0.9} />
      </G>
    );
  } else if (tipus === 'halaszbastya') {
    // Fotó alapján: fehér kő, hét kúpos torony, árkádos folyosó, Szent István
    // lovas szobra talapzaton oroszlánokkal, lépcsők, háttérben Duna.
    const fal = alap ? '#f7f1e3' : festek;
    const tornyok = [
      { x: 2, y: 44, w: 12, h: 34 },
      { x: 16, y: 36, w: 13, h: 42 },
      { x: 31, y: 42, w: 11, h: 36 },
      { x: 44, y: 30, w: 13, h: 48 },
      { x: 59, y: 42, w: 11, h: 36 },
      { x: 72, y: 36, w: 13, h: 42 },
      { x: 87, y: 44, w: 12, h: 34 },
    ];
    rajz = (
      <G>
        <Rect x={0} y={20} width={100} height={12} fill="#7ec3e8" />
        <Polygon points="0,98 12,80 88,80 100,98" fill="#5d5148" />
        <Ellipse cx={50} cy={91} rx={34} ry={7} fill="#6d5f54" />
        {/* árkádos folyosó */}
        <Rect x={6} y={62} width={88} height={20} fill={fal} stroke="#a08b6d" strokeWidth={1.5} />
        <Rect x={6} y={60} width={88} height={4} fill="#efe3cf" stroke="#a08b6d" />
        {[10, 21, 32, 43, 54, 65, 76, 85].map((x) => (
          <Path key={'arkad' + x} d={`M${x} 81 v-10 a4 5.5 0 0 1 8 0 v10 Z`} fill="#8d7c6a" stroke="#a08b6d" strokeWidth={1} />
        ))}
        {/* hét kúpos torony */}
        {tornyok.map((t) => (
          <G key={'torony' + t.x}>
            <Rect x={t.x} y={t.y + 14} width={t.w} height={t.h - 14} fill={fal} stroke="#a08b6d" strokeWidth={1.3} />
            <Polygon points={`${t.x - 1.5},${t.y + 15} ${t.x + t.w / 2},${t.y - 6} ${t.x + t.w + 1.5},${t.y + 15}`} fill="#d9c8a9" stroke="#8d7c5f" strokeWidth={1.2} />
            <Circle cx={t.x + t.w / 2} cy={t.y - 7} r={1.7} fill="#8d7c5f" />
            <Path d={`M${t.x + 2.5} ${t.y + 30} v-7 a${t.w / 2 - 2.5} 4.5 0 0 1 ${t.w - 5} 0 v7 Z`} fill="#b8a888" stroke="#8d7c5f" strokeWidth={0.9} />
          </G>
        ))}
        {/* Szent István lovas szobra */}
        <Polygon points="36,94 42,84 58,84 64,94" fill="#efe3cf" stroke="#a08b6d" strokeWidth={1.3} />
        <Rect x={41} y={76} width={18} height={9} fill="#f7f1e3" stroke="#a08b6d" strokeWidth={1.2} />
        <Circle cx={39} cy={82} r={3} fill="#d9c8a9" stroke="#a08b6d" />
        <Circle cx={61} cy={82} r={3} fill="#d9c8a9" stroke="#a08b6d" />
        <G fill="#2e7d6b" stroke="#17453b" strokeWidth={1.1}>
          <Polygon points="40,76 43,66 55,64 59,70 57,76 53,76 52,70 46,70 45,76" />
          <Polygon points="55,64 60,58 63,60 59,68" />
          <Polygon points="40,76 36,70 39,68 43,73" />
          <Circle cx={49} cy={55} r={3.2} />
          <Polygon points="46,58 52,58 53,66 45,66" />
          <Polygon points="52,59 58,52 60,54 54,62" />
        </G>
        <Line x1={58} y1={52} x2={62} y2={44} stroke="#17453b" strokeWidth={1.8} />
        <Polygon points="62,44 68,46 62,49" fill="#c62828" />
        {/* lépcsők két oldalt */}
        <Polygon points="6,98 16,84 24,84 16,98" fill="#d9c8a9" stroke="#a08b6d" />
        <Polygon points="94,98 84,84 76,84 84,98" fill="#d9c8a9" stroke="#a08b6d" />
      </G>
    );
  } else if (tipus === 'parlament') {
    // Fotó alapján: hosszú fehér neogótikus épület a Duna partján, középen
    // vöröses kupola hegyes csúcsdísszel, tornyok, sok kis tornyocska,
    // csúcsíves ablakok és árkádok.
    const fal = alap ? '#f7ead2' : festek;
    rajz = (
      <G>
        <Rect x={0} y={84} width={100} height={16} fill="#4a90c4" />
        {[6, 24, 44, 64, 82].map((x) => (
          <Path key={'hullam' + x} d={`M${x} 91 q5 -3 10 0 M${x + 3} 96 q5 -3 10 0`} stroke="#b3e5fc" strokeWidth={1.6} fill="none" />
        ))}
        <Rect x={0} y={80} width={100} height={5} fill="#a08b6d" />
        {/* hosszú főhomlokzat */}
        <Rect x={3} y={48} width={94} height={33} fill={fal} stroke="#8d6e63" strokeWidth={1.6} />
        <Polygon points="3,50 30,40 42,48 58,48 70,40 97,50 97,54 3,54" fill="#7a3b2e" stroke="#4e241b" strokeWidth={1.2} />
        {/* kis tornyocskák a tetőn */}
        {[8, 18, 28, 68, 78, 88].map((x) => (
          <G key={'tornyocska' + x}>
            <Rect x={x} y={40} width={4.5} height={12} fill={fal} stroke="#8d6e63" strokeWidth={0.9} />
            <Polygon points={`${x - 1},41 ${x + 2.25},31 ${x + 5.5},41`} fill="#5d4037" stroke="#2d1b16" strokeWidth={0.9} />
          </G>
        ))}
        {/* két oldaltorony */}
        {[33, 61].map((x) => (
          <G key={'oldaltorony' + x}>
            <Rect x={x} y={34} width={7} height={47} fill={fal} stroke="#8d6e63" strokeWidth={1.2} />
            <Polygon points={`${x - 1.5},35 ${x + 3.5},18 ${x + 8.5},35`} fill="#f7ead2" stroke="#8d6e63" strokeWidth={1.2} />
            <Path d={`M${x + 1.5} 52 v-8 a2 3 0 0 1 4 0 v8 Z`} fill="#90caf9" stroke="#8d6e63" strokeWidth={0.8} />
          </G>
        ))}
        {/* csúcsíves ablakok két sorban */}
        {[7, 15, 23, 72, 80, 88].map((x) => (
          <G key={'ablak' + x}>
            <Path d={`M${x} 66 v-8 a3 4.5 0 0 1 6 0 v8 Z`} fill="#90caf9" stroke="#8d6e63" strokeWidth={0.9} />
            <Path d={`M${x} 79 v-7 a3 4 0 0 1 6 0 v7 Z`} fill="#b3e5fc" stroke="#8d6e63" strokeWidth={0.8} />
          </G>
        ))}
        {/* árkádok alul */}
        {[6, 14, 22, 70, 78, 86].map((x) => (
          <Path key={'arkad' + x} d={`M${x} 81 v-6 a3.5 4 0 0 1 7 0 v6 Z`} fill="#d9c8a9" stroke="#8d6e63" strokeWidth={0.8} />
        ))}
        {/* középső rész és vörös kupola */}
        <Rect x={40} y={42} width={20} height={39} fill={fal} stroke="#8d6e63" strokeWidth={1.4} />
        {[43.5, 53.5].map((x) => (
          <Path key={'kozepablak' + x} d={`M${x} 64 v-9 a2.5 4 0 0 1 5 0 v9 Z`} fill="#90caf9" stroke="#8d6e63" strokeWidth={0.9} />
        ))}
        <Path d="M45.5 81 v-11 a4.5 6 0 0 1 9 0 v11 Z" fill="#4e342e" stroke="#2d1b16" />
        <Path d="M38 44 C39 28 44 19 50 19 C56 19 61 28 62 44 Z" fill="#9c3d2e" stroke="#5d241b" strokeWidth={1.6} />
        <Path d="M44 43 C44.5 32 47 24 50 20 M56 43 C55.5 32 53 24 50 20" stroke="#5d241b" strokeWidth={1} fill="none" />
        <Polygon points="47,20 50,6 53,20" fill="#5d4037" stroke="#2d1b16" strokeWidth={1.1} />
        <Line x1={50} y1={0} x2={50} y2={7} stroke="#37474f" strokeWidth={1.8} />
        <Polygon points="50,0 59,2.5 50,5" fill="#c62828" />
        <Polygon points="50,2.5 59,5 50,7.5" fill="#ffffff" />
        <Fa x={5} y={84} s={0.6} />
        <Fa x={96} y={84} s={0.6} />
      </G>
    );
  } else if (tipus === 'ut') {
    rajz = (
      <G>
        <Polygon points="50,22 92,50 50,78 8,50" fill="#616161" stroke="#bdbdbd" strokeWidth={4} />
        <Line x1={18} y1={50} x2={82} y2={50} stroke="#ffffff" strokeWidth={3} strokeDasharray="8 7" />
      </G>
    );
  }

  return (
    <Svg width={meret} height={meret} viewBox="0 0 100 100">
      <G transform={tukor ? 'translate(100 0) scale(-1 1)' : undefined}>{rajz}</G>
      {szint > 1 && (
        <SvgText x={50} y={11} fontSize={11} fontWeight="bold" fill="#f9a825" stroke="#5d4037" strokeWidth={0.5} textAnchor="middle">
          {'★'.repeat(Math.min(szint, 5))}
        </SvgText>
      )}
    </Svg>
  );
}

// Telek talaja: fű, út felezővonallal és járdával, üres telken fa vagy virág.
function TelekTalaj({
  x,
  y,
  cella,
  utSzomszedok,
  kijelolt,
}: {
  x: number;
  y: number;
  cella?: Cella;
  utSzomszedok: boolean[]; // +x, -x, +y, -y irányban van-e út
  kijelolt: boolean;
}) {
  const zoldek = ['#8bc34a', '#7cb342', '#9ccc65', '#689f38'];
  const fu = zoldek[Math.abs(x * 3 + y * 5) % zoldek.length];
  const minta = Math.abs(x * 31 + y * 17) % 7;
  const vegpontok = [
    [42, 21],
    [14, 7],
    [14, 21],
    [42, 7],
  ];
  return (
    <Svg width={TELEK_W} height={TELEK_H} viewBox="0 0 56 28">
      {cella && cella.tipus === 'ut' ? (
        <G>
          <Polygon points="28,1 55,14 28,27 1,14" fill="#616161" stroke="#bdbdbd" strokeWidth={2.4} />
          {utSzomszedok.map(
            (van, i) =>
              van && (
                <Line
                  key={i}
                  x1={28}
                  y1={14}
                  x2={vegpontok[i][0]}
                  y2={vegpontok[i][1]}
                  stroke="#ffffff"
                  strokeWidth={1.8}
                  strokeDasharray="4 3"
                />
              )
          )}
          {!utSzomszedok.some(Boolean) && <Circle cx={28} cy={14} r={2} fill="#ffffff" />}
        </G>
      ) : (
        <G>
          <Polygon
            points="28,1 55,14 28,27 1,14"
            fill={fu}
            stroke={kijelolt ? '#ffeb3b' : 'rgba(46,80,20,0.35)'}
            strokeWidth={kijelolt ? 3 : 1}
          />
          {!cella && minta === 0 && (
            <G>
              <Circle cx={20} cy={15} r={1.8} fill="#e53935" />
              <Circle cx={30} cy={11} r={1.8} fill="#fdd835" />
              <Circle cx={37} cy={17} r={1.8} fill="#ec407a" />
            </G>
          )}
          {!cella && minta === 1 && (
            <G>
              <Rect x={27} y={12} width={2.4} height={6} fill="#6d4c41" />
              <Circle cx={28} cy={9} r={5.5} fill="#2e7d32" />
              <Circle cx={23} cy={12} r={3.6} fill="#43a047" />
              <Circle cx={33} cy={12} r={3.6} fill="#388e3c" />
            </G>
          )}
          {!cella && minta > 1 && (
            <G stroke="#558b2f" strokeWidth={1.1}>
              <Path d="M18 17 l1.5 -4 M22 18 l-1 -4 M36 13 l1.5 -4" fill="none" />
            </G>
          )}
          {cella && <Polygon points="28,6 45,14 28,22 11,14" fill="#c5e1a5" opacity={0.55} />}
        </G>
      )}
      {kijelolt && cella && cella.tipus === 'ut' && (
        <Polygon points="28,1 55,14 28,27 1,14" fill="none" stroke="#ffeb3b" strokeWidth={3} />
      )}
    </Svg>
  );
}

// Sárga Ikarus busz oldalnézetben.
function BuszGrafika() {
  return (
    <Svg width={58} height={30} viewBox="0 0 116 60">
      <Rect x={4} y={8} width={108} height={38} rx={9} fill="#f9a825" stroke="#8d5a00" strokeWidth={2.4} />
      <Rect x={4} y={34} width={108} height={6} fill="#1565c0" />
      {[12, 30, 48, 66].map((x) => (
        <Rect key={x} x={x} y={14} width={15} height={15} rx={2} fill="#b3e5fc" stroke="#5d4037" strokeWidth={1.6} />
      ))}
      <Rect x={86} y={14} width={20} height={32} fill="#ffca28" stroke="#5d4037" strokeWidth={1.8} />
      <Rect x={89} y={16} width={14} height={13} fill="#b3e5fc" stroke="#5d4037" />
      <SvgText x={42} y={44} fontSize={10} fontWeight="bold" fill="#212121" textAnchor="middle">IKARUS</SvgText>
      <Circle cx={28} cy={48} r={9} fill="#212121" />
      <Circle cx={28} cy={48} r={4} fill="#bdbdbd" />
      <Circle cx={88} cy={48} r={9} fill="#212121" />
      <Circle cx={88} cy={48} r={4} fill="#bdbdbd" />
      <Circle cx={110} cy={38} r={3} fill="#fff59d" stroke="#8d5a00" />
    </Svg>
  );
}

// MÁV vonatok: Szili (kék-sárga), Gigant (fehér-kék-sárga, nagyobb), Bzmot (sárga-kék).
function VonatGrafika({ nev }: { nev: string }) {
  const gigant = nev === 'Gigant';
  const bzmot = nev === 'Bzmot';
  const fo = bzmot ? '#f9a825' : gigant ? '#ffffff' : '#1565c0';
  const csik = bzmot ? '#1565c0' : '#f9a825';
  const szovegSzin = gigant || bzmot ? '#0d47a1' : '#ffffff';
  const szelesseg = gigant ? 190 : 160;
  return (
    <Svg width={szelesseg} height={42} viewBox="0 0 190 52">
      {/* személykocsi */}
      {!bzmot && (
        <G>
          <Rect x={118} y={10} width={68} height={30} rx={4} fill="#eceff1" stroke="#607d8b" strokeWidth={2} />
          <Rect x={118} y={30} width={68} height={5} fill="#1565c0" />
          {[124, 138, 152, 166].map((x) => (
            <Rect key={x} x={x} y={15} width={10} height={10} fill="#90caf9" stroke="#607d8b" />
          ))}
          <Circle cx={132} cy={44} r={6} fill="#212121" />
          <Circle cx={172} cy={44} r={6} fill="#212121" />
        </G>
      )}
      {/* mozdony / motorkocsi */}
      <Path
        d={bzmot ? 'M8 40 V16 Q8 8 18 8 H96 Q112 8 114 24 V40 Z' : 'M6 40 V14 Q6 8 14 8 H104 L116 22 V40 Z'}
        fill={fo}
        stroke="#37474f"
        strokeWidth={2.2}
      />
      <Rect x={6} y={30} width={110} height={6} fill={csik} />
      {gigant && <Rect x={6} y={20} width={110} height={5} fill="#1565c0" />}
      {[16, 34, 52, 70].map((x) => (
        <Rect key={x} x={x} y={13} width={13} height={11} rx={2} fill="#263238" stroke="#eceff1" strokeWidth={1.2} />
      ))}
      <Rect x={92} y={13} width={16} height={12} rx={2} fill="#263238" stroke="#eceff1" strokeWidth={1.2} />
      {!bzmot && (
        <G stroke="#37474f" strokeWidth={2} fill="none">
          <Path d="M34 8 L48 0 L62 8" />
          <Line x1={40} y1={4} x2={56} y2={4} />
        </G>
      )}
      <SvgText x={48} y={29} fontSize={13} fontWeight="bold" fill={szovegSzin} textAnchor="middle">
        {nev}
      </SvgText>
      <SvgText x={98} y={29} fontSize={8} fontWeight="bold" fill={szovegSzin} textAnchor="middle">
        MÁV
      </SvgText>
      <Circle cx={28} cy={44} r={7} fill="#212121" />
      <Circle cx={28} cy={44} r={3} fill="#90a4ae" />
      <Circle cx={62} cy={44} r={7} fill="#212121" />
      <Circle cx={62} cy={44} r={3} fill="#90a4ae" />
      <Circle cx={96} cy={44} r={7} fill="#212121" />
      <Circle cx={96} cy={44} r={3} fill="#90a4ae" />
      <Circle cx={112} cy={34} r={3} fill="#fff59d" stroke="#8d5a00" />
    </Svg>
  );
}

// Eszközsáv ikonjai: épületeknél a valódi grafika kicsiben, szerkesztés/bontás rajzolva.
function EszkozGrafika({ id, zarolt }: { id: Eszkoz; zarolt: boolean }) {
  if (zarolt) {
    return (
      <Svg width={38} height={38} viewBox="0 0 100 100">
        <Path d="M32 46 V34 a18 18 0 0 1 36 0 V46" fill="none" stroke="#616161" strokeWidth={8} />
        <Rect x={24} y={44} width={52} height={42} rx={7} fill="#9e9e9e" stroke="#616161" strokeWidth={3} />
        <Circle cx={50} cy={62} r={7} fill="#424242" />
        <Rect x={47} y={62} width={6} height={13} fill="#424242" />
      </Svg>
    );
  }
  if (id === 'szerkesztes') {
    return (
      <Svg width={38} height={38} viewBox="0 0 100 100">
        <Polygon points="18,82 24,58 66,16 84,34 42,76" fill="#fdd835" stroke="#8d6e00" strokeWidth={3} />
        <Polygon points="18,82 24,58 42,76" fill="#ffe0b2" stroke="#8d6e00" strokeWidth={3} />
        <Polygon points="18,82 27,73 34,80" fill="#212121" />
        <Polygon points="66,16 74,8 92,26 84,34" fill="#ec407a" stroke="#8d6e00" strokeWidth={3} />
      </Svg>
    );
  }
  if (id === 'bontas') {
    return (
      <Svg width={38} height={38} viewBox="0 0 100 100">
        <Line x1={14} y1={90} x2={14} y2={16} stroke="#455a64" strokeWidth={6} />
        <Line x1={14} y1={16} x2={72} y2={16} stroke="#455a64" strokeWidth={6} />
        <Line x1={72} y1={16} x2={72} y2={44} stroke="#37474f" strokeWidth={3} strokeDasharray="5 4" />
        <Circle cx={72} cy={62} r={17} fill="#37474f" stroke="#102027" strokeWidth={3} />
        <Circle cx={66} cy={56} r={5} fill="#78909c" />
        <Polygon points="8,90 34,90 28,78 14,78" fill="#90a4ae" />
      </Svg>
    );
  }
  return <EpuletGrafika tipus={id} szin={0} meret={EPULETEK[id].hires ? 44 : 40} />;
}

// ---------- Fő komponens ----------

export default function Polgarmester() {
  const [allas, setAllas] = useState<JatekAllas>(kezdoAllas);
  const [eszkoz, setEszkoz] = useState<Eszkoz>('tornacos');
  const [kijelolt, setKijelolt] = useState<string | null>(null);
  const [mozgatando, setMozgatando] = useState<string | null>(null);
  const [uzenet, setUzenet] = useState('Üdv, Polgármester! Építs házakat az út mellé.');
  const [fut, setFut] = useState(true);
  const [vonatX, setVonatX] = useState(-180);
  const [vonatIdx, setVonatIdx] = useState(0);
  const [buszAllas, setBuszAllas] = useState(0); // 0..1 a két megálló között

  const betoltve = useRef(false);
  const allasRef = useRef(allas);
  allasRef.current = allas;
  const statRef = useRef<Statisztika | null>(null);
  const elozoSzint = useRef('Falu');
  const buszIrany = useRef(1);

  // Betöltés induláskor
  useEffect(() => {
    (async () => {
      try {
        const mentett = await AsyncStorage.getItem(MENTES_KULCS);
        if (mentett) {
          const adat = JSON.parse(mentett) as JatekAllas;
          if (adat && adat.cellak) {
            // Régi mentésben szereplő, kivett látnivaló parkká alakul.
            const tisztaCellak: Record<string, Cella> = {};
            Object.keys(adat.cellak).forEach((k) => {
              const c = adat.cellak[k] as Cella & { tipus: string };
              tisztaCellak[k] = {
                ...c,
                tipus: c.tipus in EPULETEK ? (c.tipus as EpuletTipus) : 'park',
              };
            });
            setAllas({
              ...kezdoAllas(),
              ...adat,
              cellak: tisztaCellak,
              turistak: adat.turistak || 0,
              turistaBevetelOsszes: adat.turistaBevetelOsszes || 0,
            });
            elozoSzint.current = szintNev(adat.lakossag);
            setUzenet('Folytatódik a városod építése. Jó munkát, Polgármester!');
          }
        }
      } catch (e) {
        // Ha nem sikerül betölteni, új játék indul.
      }
      betoltve.current = true;
    })();
  }, []);

  // Mentés minden változáskor (betöltés után)
  useEffect(() => {
    if (!betoltve.current) return;
    AsyncStorage.setItem(MENTES_KULCS, JSON.stringify(allas)).catch(() => {});
  }, [allas]);

  // Származtatott adatok
  const stat: Statisztika = useMemo(() => {
    const darab: Record<string, number> = {};
    let lakasKapacitas = 0;
    let vizKapacitas = ALAP_VIZ;
    let aramKapacitas = ALAP_ARAM;
    let fenntartas = 0;
    let bevetel = 0;
    let elegedettseg = 50;
    let vonzero = 0;
    let hiresDarab = 0;
    const buszmegallok: { x: number; y: number }[] = [];

    Object.keys(allas.cellak).forEach((k) => {
      const c = allas.cellak[k];
      const info = EPULETEK[c.tipus];
      darab[c.tipus] = (darab[c.tipus] || 0) + 1;
      lakasKapacitas += info.lakok * c.szint;
      vizKapacitas += info.viz * c.szint;
      aramKapacitas += info.aram * c.szint;
      fenntartas += info.fenntartas * c.szint;
      bevetel += info.bevetel * c.szint;
      elegedettseg += info.elegedettseg;
      vonzero += (info.vonzero || 0) * c.szint;
      if (info.hires) hiresDarab += 1;
      if (c.tipus === 'buszmegallo') {
        const [x, y] = k.split(',').map(Number);
        buszmegallok.push({ x, y });
      }
    });

    if (buszmegallok.length >= 2) elegedettseg += 5;
    if (allas.lakossag > vizKapacitas) elegedettseg -= 20;
    if (allas.lakossag > aramKapacitas) elegedettseg -= 20;
    elegedettseg = Math.max(5, Math.min(100, elegedettseg));

    return {
      darab,
      lakasKapacitas,
      vizKapacitas,
      aramKapacitas,
      fenntartas,
      bevetel,
      elegedettseg,
      buszmegallok,
      vonzero,
      hiresDarab,
    };
  }, [allas]);

  statRef.current = stat;
  const szint = szintNev(allas.lakossag);

  // Turisták érkezése vonattal vagy busszal: a vonzerő dönti el, hányan jönnek.
  function turistaErkezes(forras: 'vonat' | 'busz') {
    const vonzero = statRef.current ? statRef.current.vonzero : 0;
    const alap = forras === 'vonat' ? 2 + vonzero / 3 : 1 + vonzero / 6;
    const erkezok = Math.max(1, Math.round(alap * (0.8 + Math.random() * 0.5)));
    setAllas((elozo) => {
      const plafon = 200 + vonzero * 6;
      return {
        ...elozo,
        turistak: Math.min(plafon, (elozo.turistak || 0) + erkezok),
      };
    });
    if (forras === 'vonat') {
      setUzenet('🚂 ' + erkezok + ' turista érkezett vonattal a városodba!');
    } else {
      setUzenet('🚌 ' + erkezok + ' turista érkezett busszal a városodba!');
    }
  }

  // Szintlépés jelzése
  useEffect(() => {
    if (szint !== elozoSzint.current) {
      const regi = elozoSzint.current;
      elozoSzint.current = szint;
      if (betoltve.current) {
        Alert.alert(
          'Szintlépés!',
          'A településed ' + regi + ' szintről ' + szint + ' szintre lépett. Új épületek nyílhattak meg az eszközsávban!'
        );
      }
    }
  }, [szint]);

  // Küldetés teljesítése
  useEffect(() => {
    if (!betoltve.current) return;
    const k = KULDETESEK[allas.kuldetesIdx];
    if (!k) return;
    if (k.kesz(allas, stat)) {
      setAllas((elozo) => {
        if (elozo.kuldetesIdx !== allas.kuldetesIdx) return elozo;
        return {
          ...elozo,
          penz: elozo.penz + k.jutalom,
          kuldetesIdx: elozo.kuldetesIdx + 1,
        };
      });
      setUzenet('Küldetés teljesítve! Jutalom: ' + ft(k.jutalom));
      Alert.alert('Küldetés teljesítve!', k.szoveg + '\nJutalom: ' + ft(k.jutalom));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allas, stat]);

  // Idő telik: 2 másodperc = 1 nap
  useEffect(() => {
    if (!fut) return;
    const idozito = setInterval(() => {
      const most = allasRef.current;
      if (
        (most.nap + 1) % TURISTA_FIZETES_NAP === 0 &&
        (most.turistak || 0) > 0
      ) {
        setUzenet(
          '🧳 Turisták bevétele: +' +
            ft((most.turistak || 0) * TURISTA_KOLTES) +
            ' (' + (most.turistak || 0) + ' turista költött a városodban)'
        );
      }
      setAllas((elozo) => {
        // Lakosság célértéke: ház, víz és áram is kell hozzá.
        const celKapacitas = Math.min(
          stat.lakasKapacitas,
          stat.vizKapacitas,
          stat.aramKapacitas
        );
        const cel =
          stat.elegedettseg < 40
            ? Math.floor(celKapacitas / 2)
            : celKapacitas;
        let ujLakossag = elozo.lakossag;
        if (ujLakossag < cel) {
          ujLakossag = Math.min(cel, ujLakossag + Math.max(1, Math.ceil((cel - ujLakossag) / 5)));
        } else if (ujLakossag > cel) {
          ujLakossag = Math.max(cel, ujLakossag - Math.max(1, Math.ceil((ujLakossag - cel) / 5)));
        }

        const ado = ujLakossag * 10;
        const napiMerleg = ado + stat.bevetel - stat.fenntartas;

        // Turisták: minden 5. napon költenek, utána a többségük hazautazik.
        const ujNap = elozo.nap + 1;
        let turistak = elozo.turistak || 0;
        let turistaBevetel = 0;
        if (ujNap % TURISTA_FIZETES_NAP === 0 && turistak > 0) {
          turistaBevetel = turistak * TURISTA_KOLTES;
          turistak = Math.floor(turistak * 0.4);
        }

        return {
          ...elozo,
          nap: ujNap,
          lakossag: ujLakossag,
          penz: elozo.penz + napiMerleg + turistaBevetel,
          turistak,
          turistaBevetelOsszes: (elozo.turistaBevetelOsszes || 0) + turistaBevetel,
        };
      });
    }, 2000);
    return () => clearInterval(idozito);
  }, [fut, stat]);

  // Vonat mozgása a vasútvonalon; minden áthaladáskor turistákat hoz.
  const vonatXRef = useRef(-180);
  useEffect(() => {
    if (!fut) return;
    const idozito = setInterval(() => {
      let x = vonatXRef.current + 4;
      if (x > 520) {
        x = -180;
        setVonatIdx((i) => (i + 1) % VONATOK.length);
        turistaErkezes('vonat');
      }
      vonatXRef.current = x;
      setVonatX(x);
    }, 60);
    return () => clearInterval(idozito);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fut]);

  // Busz mozgása a megállók között; megállóhoz érve turistákat hoz.
  const buszAllasRef = useRef(0);
  useEffect(() => {
    if (!fut || stat.buszmegallok.length < 2) return;
    const idozito = setInterval(() => {
      let uj = buszAllasRef.current + 0.01 * buszIrany.current;
      if (uj >= 1) {
        uj = 1;
        buszIrany.current = -1;
        turistaErkezes('busz');
      }
      if (uj <= 0) {
        uj = 0;
        buszIrany.current = 1;
        turistaErkezes('busz');
      }
      buszAllasRef.current = uj;
      setBuszAllas(uj);
    }, 80);
    return () => clearInterval(idozito);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fut, stat.buszmegallok.length]);

  // ---------- Segédfüggvények ----------

  function utMellett(x: number, y: number, cellak: Record<string, Cella>): boolean {
    const szomszedok = [
      kulcs(x + 1, y),
      kulcs(x - 1, y),
      kulcs(x, y + 1),
      kulcs(x, y - 1),
    ];
    return szomszedok.some((k) => cellak[k] && cellak[k].tipus === 'ut');
  }

  function telekKozep(x: number, y: number) {
    return {
      left: (x - y) * (TELEK_W / 2) + (allas.meret * TELEK_W) / 2,
      top: (x + y) * (TELEK_H / 2),
    };
  }

  // ---------- Telekre kattintás ----------

  function telekNyomas(x: number, y: number) {
    const k = kulcs(x, y);
    const meglevo = allas.cellak[k];

    // Mozgatás céltelek kiválasztása
    if (mozgatando) {
      if (meglevo) {
        setUzenet('Ide nem lehet mozgatni, a telek foglalt.');
        return;
      }
      const cella = allas.cellak[mozgatando];
      if (!cella) {
        setMozgatando(null);
        return;
      }
      const info = EPULETEK[cella.tipus];
      const cellakNelkule = { ...allas.cellak };
      delete cellakNelkule[mozgatando];
      if (info.utMelle && !utMellett(x, y, cellakNelkule)) {
        setUzenet(info.nev + ' csak út mellé helyezhető.');
        return;
      }
      const ujCellak = { ...cellakNelkule, [k]: cella };
      setAllas({ ...allas, cellak: ujCellak });
      setKijelolt(k);
      setMozgatando(null);
      setUzenet(info.nev + ' átmozgatva.');
      return;
    }

    // Bontás eszköz
    if (eszkoz === 'bontas') {
      if (!meglevo) {
        setUzenet('Itt nincs mit bontani.');
        return;
      }
      bontas(k);
      return;
    }

    // Szerkesztés mód, vagy meglévő épületre kattintás
    if (eszkoz === 'szerkesztes' || meglevo) {
      if (meglevo) {
        setKijelolt(k);
        setUzenet(
          EPULETEK[meglevo.tipus].nev +
            ' kijelölve. Alul szerkesztheted: mozgatás, forgatás, festés, fejlesztés, bontás.'
        );
      } else {
        setKijelolt(null);
        setUzenet('Üres telek. Válassz épületet az eszközsávból!');
      }
      return;
    }

    // Építés
    const tipus = eszkoz as EpuletTipus;
    const info = EPULETEK[tipus];

    if (allas.lakossag < info.minLakossag) {
      setUzenet(info.nev + ' csak ' + info.minLakossag + ' lakostól érhető el.');
      return;
    }
    if (allas.penz < info.ar) {
      setUzenet('Nincs elég pénzed! ' + info.nev + ' ára ' + ft(info.ar) + '.');
      return;
    }
    if (info.utMelle && !utMellett(x, y, allas.cellak)) {
      setUzenet(info.nev + ' csak út mellé építhető. Előbb építs utat!');
      return;
    }

    const ujCellak = {
      ...allas.cellak,
      [k]: { tipus, szin: 0, forgatas: 0, szint: 1 },
    };
    setAllas({ ...allas, penz: allas.penz - info.ar, cellak: ujCellak });
    setKijelolt(k);
    setUzenet(info.nev + ' megépült. (' + ft(info.ar) + ')');
  }

  function bontas(k: string) {
    const cella = allas.cellak[k];
    if (!cella) return;
    const info = EPULETEK[cella.tipus];
    const visszaterites = Math.floor((info.ar * cella.szint) / 2);
    const ujCellak = { ...allas.cellak };
    delete ujCellak[k];
    setAllas({ ...allas, penz: allas.penz + visszaterites, cellak: ujCellak });
    setKijelolt(null);
    setUzenet(info.nev + ' lebontva. Visszakaptál ' + ft(visszaterites) + '-ot.');
  }

  // ---------- Szerkesztő műveletek ----------

  function szerkeszt(muvelet: 'forgatas' | 'festes' | 'fejlesztes') {
    if (!kijelolt) return;
    const cella = allas.cellak[kijelolt];
    if (!cella) return;
    const info = EPULETEK[cella.tipus];

    if (muvelet === 'forgatas') {
      const ujCellak = {
        ...allas.cellak,
        [kijelolt]: { ...cella, forgatas: (cella.forgatas + 90) % 360 },
      };
      setAllas({ ...allas, cellak: ujCellak });
      setUzenet(info.nev + ' elforgatva.');
    } else if (muvelet === 'festes') {
      const ar = 200;
      if (allas.penz < ar) {
        setUzenet('A festéshez ' + ft(ar) + ' kell.');
        return;
      }
      const ujCellak = {
        ...allas.cellak,
        [kijelolt]: { ...cella, szin: (cella.szin + 1) % FESTEK_SZINEK.length },
      };
      setAllas({ ...allas, penz: allas.penz - ar, cellak: ujCellak });
      setUzenet(info.nev + ' átfestve.');
    } else if (muvelet === 'fejlesztes') {
      const ar = Math.floor(info.ar * 0.6 * cella.szint);
      if (allas.penz < ar) {
        setUzenet('A fejlesztéshez ' + ft(ar) + ' kell.');
        return;
      }
      const ujCellak = {
        ...allas.cellak,
        [kijelolt]: { ...cella, szint: cella.szint + 1 },
      };
      setAllas({ ...allas, penz: allas.penz - ar, cellak: ujCellak });
      setUzenet(info.nev + ' fejlesztve, most ' + (cella.szint + 1) + '. szintű.');
    }
  }

  function teruletBovites() {
    const ar = bovitesAra(allas.bovitesek);
    if (allas.penz < ar) {
      setUzenet('A területbővítéshez ' + ft(ar) + ' kell.');
      return;
    }
    setAllas({
      ...allas,
      penz: allas.penz - ar,
      meret: allas.meret + 2,
      bovitesek: allas.bovitesek + 1,
    });
    setUzenet('Új földterületet vásároltál! A térkép nagyobb lett.');
  }

  function ujJatek() {
    Alert.alert('Új játék', 'Biztosan új várost kezdesz? A mostani mentés elvész.', [
      { text: 'Mégsem', style: 'cancel' },
      {
        text: 'Új játék',
        style: 'destructive',
        onPress: () => {
          setAllas(kezdoAllas());
          setKijelolt(null);
          setMozgatando(null);
          elozoSzint.current = 'Falu';
          setUzenet('Új falu alapítva. Üdv, Polgármester!');
        },
      },
    ]);
  }

  // ---------- Megjelenítés ----------

  const { width: kepernyoSzelesseg, height: kepernyoMagassag } = useWindowDimensions();
  const fekvo = kepernyoSzelesseg > kepernyoMagassag;
  const terkepSzelesseg = allas.meret * TELEK_W;
  const terkepMagassag = allas.meret * TELEK_H + 70;
  const aktualisKuldetes = KULDETESEK[allas.kuldetesIdx];
  const napiMerleg = allas.lakossag * 10 + stat.bevetel - stat.fenntartas;
  const kijeloltCella = kijelolt ? allas.cellak[kijelolt] : null;
  const vonat = VONATOK[vonatIdx];

  // Busz helye a két első megálló között
  let buszHely: { left: number; top: number } | null = null;
  if (stat.buszmegallok.length >= 2) {
    const a = telekKozep(stat.buszmegallok[0].x, stat.buszmegallok[0].y);
    const b = telekKozep(stat.buszmegallok[1].x, stat.buszmegallok[1].y);
    buszHely = {
      left: a.left + (b.left - a.left) * buszAllas,
      top: a.top + (b.top - a.top) * buszAllas,
    };
  }

  const telkek: { x: number; y: number }[] = [];
  for (let y = 0; y < allas.meret; y++) {
    for (let x = 0; x < allas.meret; x++) {
      telkek.push({ x, y });
    }
  }
  telkek.sort((a, b) => a.x + a.y - (b.x + b.y));

  return (
    <View style={[styles.kepernyo, fekvo && styles.kepernyoFekvo]}>
      {/* Fejléc */}
      <View style={styles.fejlec}>
        <Text style={styles.cim}>🏛️ Polgármester</Text>
        <Text style={styles.szintSzoveg}>{szint}</Text>
        <Pressable style={styles.kisGomb} onPress={() => setFut(!fut)}>
          <Text style={styles.kisGombSzoveg}>{fut ? '⏸️' : '▶️'}</Text>
        </Pressable>
      </View>

      <View style={styles.statSor}>
        <Text style={styles.stat}>💰 {ft(allas.penz)}</Text>
        <Text style={styles.stat}>👥 {allas.lakossag}/{stat.lakasKapacitas}</Text>
        <Text style={styles.stat}>😊 {stat.elegedettseg}%</Text>
        <Text style={styles.stat}>📅 {allas.nap}. nap</Text>
      </View>
      <View style={styles.statSor}>
        <Text style={styles.statKicsi}>💧 Víz: {allas.lakossag}/{stat.vizKapacitas}</Text>
        <Text style={styles.statKicsi}>⚡ Áram: {allas.lakossag}/{stat.aramKapacitas}</Text>
        <Text style={[styles.statKicsi, { color: napiMerleg >= 0 ? '#2e7d32' : '#c62828' }]}>
          Napi mérleg: {napiMerleg >= 0 ? '+' : ''}{ft(napiMerleg)}
        </Text>
      </View>

      <View style={styles.statSor}>
        <Text style={styles.statKicsi}>🧳 Turisták: {allas.turistak || 0}</Text>
        <Text style={styles.statKicsi}>⭐ Vonzerő: {stat.vonzero}</Text>
        <Text style={styles.statKicsi}>
          Turista bevétel összesen: {ft(allas.turistaBevetelOsszes || 0)}
        </Text>
      </View>

      {/* Küldetéssáv */}
      <View style={fekvo ? styles.infoSorFekvo : undefined}>
      <View style={[styles.kuldetesSav, fekvo && styles.kuldetesSavFekvo]}>
        <Text style={styles.kuldetesSzoveg}>
          {aktualisKuldetes
            ? '🎯 ' + aktualisKuldetes.szoveg + '  (jutalom: ' + ft(aktualisKuldetes.jutalom) + ')'
            : '🎉 Minden küldetést teljesítettél! Építsd tovább a várost!'}
        </Text>
      </View>

      <Text style={[styles.uzenet, fekvo && styles.uzenetFekvo]}>{uzenet}</Text>
      </View>

      {/* Térkép */}
      <ScrollView style={styles.terkepGorgeto} contentContainerStyle={styles.terkepTartalom}>
        <ScrollView horizontal>
          <View style={{ width: terkepSzelesseg, height: terkepMagassag }}>
            {telkek.map(({ x, y }) => {
              const k = kulcs(x, y);
              const cella = allas.cellak[k];
              const kozep = telekKozep(x, y);
              const kijeloltE = kijelolt === k;
              const utSzomszedok = [
                !!allas.cellak[kulcs(x + 1, y)] && allas.cellak[kulcs(x + 1, y)].tipus === 'ut',
                !!allas.cellak[kulcs(x - 1, y)] && allas.cellak[kulcs(x - 1, y)].tipus === 'ut',
                !!allas.cellak[kulcs(x, y + 1)] && allas.cellak[kulcs(x, y + 1)].tipus === 'ut',
                !!allas.cellak[kulcs(x, y - 1)] && allas.cellak[kulcs(x, y - 1)].tipus === 'ut',
              ];
              const magas = cella && (cella.tipus === 'templom' || cella.tipus === 'panel' || cella.tipus === 'viztorony' || cella.tipus === 'szeleromu' || cella.tipus === 'szelmalom' || EPULETEK[cella.tipus].hires);
              const hires = !!(cella && EPULETEK[cella.tipus].hires);
              return (
                <Pressable
                  key={k}
                  onPress={() => telekNyomas(x, y)}
                  style={{
                    position: 'absolute',
                    left: kozep.left - TELEK_W / 2,
                    top: kozep.top - (hires ? 54 : 38),
                    width: TELEK_W,
                    height: TELEK_H + (hires ? 56 : 40),
                    zIndex: x + y,
                    alignItems: 'center',
                  }}
                >
                  <View style={{ position: 'absolute', bottom: 0 }}>
                    <TelekTalaj x={x} y={y} cella={cella} utSzomszedok={utSzomszedok} kijelolt={kijeloltE} />
                  </View>
                  {cella && cella.tipus !== 'ut' && (
                    <View style={{ position: 'absolute', bottom: 9, alignItems: 'center' }}>
                      <EpuletGrafika
                        tipus={cella.tipus}
                        szin={cella.szin}
                        forgatas={cella.forgatas}
                        szint={cella.szint}
                        meret={hires ? 78 : magas ? 64 : 56}
                      />
                    </View>
                  )}
                  {cella && cella.tipus !== 'ut' && (
                    <Text style={[styles.telekFelirat, { position: 'absolute', bottom: -9 }]}>
                      {EPULETEK[cella.tipus].nev}
                      {cella.szint > 1 ? ' ★' + cella.szint : ''}
                    </Text>
                  )}
                </Pressable>
              );
            })}

            {/* Ikarus busz */}
            {buszHely && (
              <View
                pointerEvents="none"
                style={{
                  position: 'absolute',
                  left: buszHely.left - 29,
                  top: buszHely.top - 26,
                  zIndex: 500,
                  alignItems: 'center',
                }}
              >
                <BuszGrafika />
              </View>
            )}
          </View>
        </ScrollView>
      </ScrollView>

      {/* Vasútvonal */}
      <View style={styles.vasut}>
        <Text style={styles.vasutFelirat}>Vasútvonal</Text>
        <View style={styles.sin} />
        <View style={styles.sin} />
        <View style={[styles.vonat, { left: vonatX }]}>
          <VonatGrafika nev={vonat.nev} />
        </View>
      </View>

      {/* Szerkesztő panel */}
      {kijeloltCella && (
        <View style={styles.szerkesztoPanel}>
          <Text style={styles.szerkesztoCim}>
            {EPULETEK[kijeloltCella.tipus].nev}
            {' '}★{kijeloltCella.szint}
          </Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <Pressable
              style={styles.szerkesztoGomb}
              onPress={() => {
                setMozgatando(kijelolt);
                setUzenet('Koppints arra a telekre, ahova mozgatni szeretnéd!');
              }}
            >
              <Text style={styles.szerkesztoGombSzoveg}>↔️ Mozgatás</Text>
            </Pressable>
            <Pressable style={styles.szerkesztoGomb} onPress={() => szerkeszt('forgatas')}>
              <Text style={styles.szerkesztoGombSzoveg}>🔄 Forgatás</Text>
            </Pressable>
            <Pressable style={styles.szerkesztoGomb} onPress={() => szerkeszt('festes')}>
              <Text style={styles.szerkesztoGombSzoveg}>🎨 Festés (200 Ft)</Text>
            </Pressable>
            <Pressable style={styles.szerkesztoGomb} onPress={() => szerkeszt('fejlesztes')}>
              <Text style={styles.szerkesztoGombSzoveg}>
                ⬆️ Fejlesztés ({ft(Math.floor(EPULETEK[kijeloltCella.tipus].ar * 0.6 * kijeloltCella.szint))})
              </Text>
            </Pressable>
            <Pressable
              style={[styles.szerkesztoGomb, { backgroundColor: '#c62828' }]}
              onPress={() => kijelolt && bontas(kijelolt)}
            >
              <Text style={styles.szerkesztoGombSzoveg}>🧨 Bontás</Text>
            </Pressable>
            <Pressable style={styles.szerkesztoGomb} onPress={() => setKijelolt(null)}>
              <Text style={styles.szerkesztoGombSzoveg}>✖️ Bezárás</Text>
            </Pressable>
          </ScrollView>
        </View>
      )}

      {/* Bővítés és új játék */}
      <View style={styles.gombSor}>
        <Pressable style={styles.nagyGomb} onPress={teruletBovites}>
          <Text style={styles.nagyGombSzoveg}>
            🗺️ Térkép bővítése ({ft(bovitesAra(allas.bovitesek))})
          </Text>
        </Pressable>
        <Pressable style={[styles.nagyGomb, { backgroundColor: '#455a64' }]} onPress={ujJatek}>
          <Text style={styles.nagyGombSzoveg}>🔄 Új játék</Text>
        </Pressable>
      </View>

      {/* Eszközsáv */}
      <ScrollView
        horizontal
        style={styles.eszkozSav}
        contentContainerStyle={styles.eszkozSavTartalom}
        showsHorizontalScrollIndicator={false}
      >
        {ESZKOZOK.map((e) => {
          const info =
            e.id !== 'szerkesztes' && e.id !== 'bontas'
              ? EPULETEK[e.id as EpuletTipus]
              : null;
          const zarolt = info ? allas.lakossag < info.minLakossag : false;
          const aktiv = eszkoz === e.id;
          return (
            <Pressable
              key={e.id}
              style={[
                styles.eszkozKartya,
                aktiv && styles.eszkozKartyaAktiv,
                zarolt && styles.eszkozKartyaZarolt,
              ]}
              onPress={() => {
                setEszkoz(e.id);
                setMozgatando(null);
                if (zarolt && info) {
                  setUzenet(info.nev + ' csak ' + info.minLakossag + ' lakostól érhető el.');
                } else if (e.id === 'szerkesztes') {
                  setUzenet('Koppints egy épületre a szerkesztéshez!');
                } else if (e.id === 'bontas') {
                  setUzenet('Koppints arra, amit le szeretnél bontani!');
                } else if (info) {
                  setUzenet(info.nev + ' kiválasztva. Koppints egy telekre az építéshez!');
                }
              }}
            >
              <EszkozGrafika id={e.id} zarolt={zarolt} />
              <Text style={styles.eszkozNev}>{e.nev}</Text>
              <Text style={styles.eszkozAr}>
                {info ? ft(info.ar) : e.id === 'bontas' ? 'visszatérítés' : 'ingyen'}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  kepernyo: {
    flex: 1,
    backgroundColor: '#bfe3ff',
    paddingTop: 44,
  },
  kepernyoFekvo: {
    paddingTop: 10,
    paddingHorizontal: 8,
  },
  infoSorFekvo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  kuldetesSavFekvo: {
    flex: 1,
    marginTop: 2,
  },
  uzenetFekvo: {
    flex: 1,
    minHeight: 0,
    paddingVertical: 2,
  },
  fejlec: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingBottom: 4,
  },
  cim: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#0d47a1',
  },
  szintSzoveg: {
    fontSize: 17,
    fontWeight: 'bold',
    color: '#2e7d32',
    backgroundColor: '#ffffff',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 3,
    overflow: 'hidden',
  },
  kisGomb: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  kisGombSzoveg: {
    fontSize: 17,
  },
  statSor: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 2,
  },
  stat: {
    fontSize: 15,
    fontWeight: 'bold',
    color: '#123',
  },
  statKicsi: {
    fontSize: 13,
    color: '#234',
  },
  kuldetesSav: {
    marginHorizontal: 10,
    marginTop: 6,
    backgroundColor: '#fff8e1',
    borderColor: '#f9a825',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  kuldetesSzoveg: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#5d4037',
  },
  uzenet: {
    fontSize: 13,
    color: '#0d47a1',
    paddingHorizontal: 14,
    paddingVertical: 5,
    minHeight: 30,
  },
  terkepGorgeto: {
    flex: 1,
    backgroundColor: '#a5d6a7',
    marginHorizontal: 6,
    borderRadius: 14,
  },
  terkepTartalom: {
    paddingVertical: 30,
    alignItems: 'center',
  },
  telekFelirat: {
    fontSize: 8,
    color: '#123',
    backgroundColor: 'rgba(255,255,255,0.75)',
    borderRadius: 4,
    paddingHorizontal: 3,
    overflow: 'hidden',
    textAlign: 'center',
  },
  jarmuFelirat: {
    fontSize: 9,
    fontWeight: 'bold',
    color: '#ffffff',
    backgroundColor: '#1565c0',
    borderRadius: 4,
    paddingHorizontal: 4,
    overflow: 'hidden',
  },
  vasut: {
    height: 56,
    marginHorizontal: 6,
    marginTop: 6,
    backgroundColor: '#d7ccc8',
    borderRadius: 10,
    justifyContent: 'center',
    overflow: 'hidden',
  },
  vasutFelirat: {
    position: 'absolute',
    top: 2,
    left: 8,
    fontSize: 11,
    fontWeight: 'bold',
    color: '#4e342e',
  },
  sin: {
    height: 3,
    backgroundColor: '#616161',
    marginVertical: 5,
  },
  vonat: {
    position: 'absolute',
    bottom: 1,
  },
  vonatSzoveg: {
    fontSize: 14,
    fontWeight: 'bold',
  },
  szerkesztoPanel: {
    marginHorizontal: 6,
    marginTop: 6,
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 8,
  },
  szerkesztoCim: {
    fontSize: 15,
    fontWeight: 'bold',
    color: '#123',
    marginBottom: 6,
  },
  szerkesztoGomb: {
    backgroundColor: '#1565c0',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginRight: 8,
  },
  szerkesztoGombSzoveg: {
    color: '#ffffff',
    fontWeight: 'bold',
    fontSize: 13,
  },
  gombSor: {
    flexDirection: 'row',
    paddingHorizontal: 6,
    paddingTop: 6,
    gap: 8,
  },
  nagyGomb: {
    flex: 1,
    backgroundColor: '#2e7d32',
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: 'center',
  },
  nagyGombSzoveg: {
    color: '#ffffff',
    fontWeight: 'bold',
    fontSize: 14,
  },
  eszkozSav: {
    marginTop: 6,
    backgroundColor: '#0d2b45',
    maxHeight: 108,
  },
  eszkozSavTartalom: {
    padding: 8,
    gap: 8,
  },
  eszkozKartya: {
    width: 84,
    backgroundColor: '#ffffff',
    borderRadius: 14,
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 4,
  },
  eszkozKartyaAktiv: {
    backgroundColor: '#fff59d',
    borderWidth: 3,
    borderColor: '#f9a825',
  },
  eszkozKartyaZarolt: {
    opacity: 0.55,
  },
  eszkozNev: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#123',
    textAlign: 'center',
  },
  eszkozAr: {
    fontSize: 11,
    color: '#2e7d32',
    fontWeight: 'bold',
  },
});
