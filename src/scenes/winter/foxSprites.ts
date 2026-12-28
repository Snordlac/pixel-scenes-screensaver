import { bakeSpriteCanvas } from '../../engine/spriteBaker.ts';
import type { ColorPalette, SpriteMatrix } from '../../engine/types.ts';

// =========================================================================
// WOODLAND CLASSIC RED FOX — MASTER SPRITE & 23-ANIMATION LIBRARY
// Standardized 44x30 foot-anchored canvas (bottom of paws = row 28)
// Standing base silhouette = approved 30x20 Design #1 ("Woodland Classic")
// All 23 animations run at a smooth 10-14 FPS (346 crisp 1:1 pixel frames)
// =========================================================================

export const FOX_CANVAS_WIDTH = 44;
export const FOX_CANVAS_HEIGHT = 30;
export const FOX_GROUND_ROW = 28;

export type FoxAnimationCategory = 'core' | 'hunting' | 'sleep' | 'play' | 'easter';

export type FoxAnimationId =
  | 'trot'
  | 'idle'
  | 'sniff_ground'
  | 'paw_ground'
  | 'dig_snow'
  | 'sniff_air'
  | 'lash_tail'
  | 'sit_rest'
  | 'yawn'
  | 'sleep_curl'
  | 'sleep_belly'
  | 'stand_hind'
  | 'run_circles'
  | 'play_bow'
  | 'jump'
  | 'sprint'
  | 'egg_newspaper'
  | 'egg_snow_dive'
  | 'egg_tail_chase'
  | 'egg_cocoa_stash'
  | 'egg_sneeze'
  | 'egg_snow_sculptor'
  | 'egg_robin_hood';

export interface FoxFxPixel {
  readonly c: number;
  readonly r: number;
  readonly color: string;
  readonly a: number;
  readonly w?: number;
  readonly h?: number;
  /** True when the particle is airborne vapor/snow that drifts gently with live wind. */
  readonly windDrift?: boolean;
}

export interface FoxAnimationFrame {
  readonly sprite: SpriteMatrix;
  readonly fx: readonly FoxFxPixel[];
  readonly label?: string;
}

export interface FoxAnimationDefinition {
  readonly id: FoxAnimationId;
  readonly category: FoxAnimationCategory;
  readonly name: string;
  readonly badgeLabel: string;
  readonly fps: number;
  readonly frames: readonly FoxAnimationFrame[];
  /** Optional sub-range for natural sustained loops (e.g. breathing Zzz or reading/smoking). */
  readonly loopStartFrame?: number;
  readonly loopEndFrame?: number;
  readonly defaultLoopCycles?: number;
}

export const FOX_ANIMATION_IDS: readonly FoxAnimationId[] = [
  'trot',
  'idle',
  'sniff_ground',
  'paw_ground',
  'dig_snow',
  'sniff_air',
  'lash_tail',
  'sit_rest',
  'yawn',
  'sleep_curl',
  'sleep_belly',
  'stand_hind',
  'run_circles',
  'play_bow',
  'jump',
  'sprint',
  'egg_newspaper',
  'egg_snow_dive',
  'egg_tail_chase',
  'egg_cocoa_stash',
  'egg_sneeze',
  'egg_snow_sculptor',
  'egg_robin_hood',
];

export const FOX_EASTER_EGG_IDS: readonly FoxAnimationId[] = [
  'egg_newspaper',
  'egg_snow_dive',
  'egg_tail_chase',
  'egg_cocoa_stash',
  'egg_sneeze',
  'egg_snow_sculptor',
  'egg_robin_hood',
];

export const WINTER_FOX_COLORS: ColorPalette = {
  // Core Approved Design #1 Woodland Classic Palette
  K: '#1e293b', // Crisp dark slate outline (matches Snowy Owl, Stag & Snowman)
  L: '#fdba74', // Sunlit warm apricot back dappling
  H: '#fb923c', // Bright sunlit orange highlight
  O: '#ea580c', // Rich russet-orange core coat
  d: '#c2410c', // Warm shaded flank & shoulder depth
  D: '#9a3412', // Deep rust far-leg & lower-tail shade
  W: '#ffffff', // Crisp snowy-white cheeks, chest, belly & tail tip
  S: '#cbd5e1', // Cool winter-shadow white contour
  G: '#fbbf24', // Expressive sly golden-amber eye
  E: '#0f172a', // Sharp pupil, ear accents & wet nose
  T: '#334155', // Near sleek charcoal stocking legs
  t: '#263345', // Far shaded charcoal stocking legs

  // Expression & Easter Egg Prop Accents
  p: '#fb7185', // Inner mouth / tongue pink (yawn, happy pant, belly snooze)
  P: '#be123c', // Deep open-mouth throat shade
  B: '#b45309', // Warm lit rustic wood (chair highlight / cigar wrap)
  b: '#92400e', // Core rustic wood (wooden chair / cigar)
  m: '#78350f', // Deep shaded wood (chair shadow)
  N: '#f8fafc', // Crisp folded newspaper paper
  n: '#94a3b8', // Newspaper crease & print shading
  u: '#475569', // Newspaper dark headline / ink lines
  r: '#f97316', // Glowing cigar ember orange
  y: '#fde047', // Bright golden sparkle / dizzy stars / glowing ember tip
  g: '#22c55e', // Robin Hood cap lit emerald green
  f: '#15803d', // Robin Hood cap core forest green
  v: '#14532d', // Robin Hood cap shadow green
  R: '#ef4444', // Festive scarf / cap feather / cocoa mug highlight
  c: '#b91c1c', // Shaded scarf / cocoa mug body
  C: '#5c2d0c', // Rich hot cocoa liquid
  I: '#e0f2fe', // Crisp frost-blue snow highlight / snow-fox shading
  i: '#bae6fd', // Mid frost-blue snow shading
};

// Approved 30x20 Design #1 ("Woodland Classic") standing silhouette
const APPROVED_STAND_30X20: SpriteMatrix = [
  '......................T...T...',
  '.....................KTK.KTK..',
  '....................KOWKKOWK..',
  '....................KOWKOOOK..',
  '...................KHOOOOOOOK.',
  '...................KHOOGEOOOKK',
  '..................KHHOOOOOOOOE',
  '..................KHOOWWOOOWWK',
  '...........KKKKKKKKHOOWWWWWKK.',
  '.........KKHHLHOHOOOOWWWWSK...',
  '.......KKHHOHOOOOOOOOWWWWSK...',
  '......KHOOOHOOOOOOOOWWWWSK....',
  '.....KHOOdKHOOOOOOOOWWSSK.....',
  '....KOddOKHOOOdWWWWKOOdK......',
  '...KWWddOKHOdOKKKKKKODDK......',
  '..KWWWddOKddK.KDDK.KTKDK......',
  '..KWWSSddKTTK..KDK.KTKtK......',
  '...KKKKKK.KTK..KtK.KTKtK......',
  '..........KTK..KtK.KTKtK......',
  '..........KKTK.KKtKKKTKKt.....',
];

// Standalone 9x7 Miniature Snow-Fox Sculpture (left briefly on snowdrift after Egg #6!)
export const MINI_SNOW_FOX_SPRITE: SpriteMatrix = [
  '.....K.K.',
  '....KWKWK',
  '....KWWEK',
  'KK..KWWWK',
  'KWWKWWIIK',
  '.KWWIIIWK',
  '..KKKKKKK',
];

// --- Crisp Pixel Grid Builder ---

class SpriteGrid {
  public readonly w: number;
  public readonly h: number;
  public readonly cells: string[][];

  constructor(w = FOX_CANVAS_WIDTH, h = FOX_CANVAS_HEIGHT) {
    this.w = w;
    this.h = h;
    this.cells = Array.from({ length: h }, () => new Array<string>(w).fill('.'));
  }

  public set(c: number, r: number, ch: string): void {
    const ci = Math.round(c);
    const ri = Math.round(r);
    if (ci < 0 || ci >= this.w || ri < 0 || ri >= this.h) return;
    this.cells[ri]![ci] = ch;
  }

  public stamp(matrix: SpriteMatrix, leftC: number, topR: number): void {
    const h = matrix.length;
    const w = matrix[0]?.length ?? 0;
    for (let r = 0; r < h; r++) {
      const row = matrix[r];
      if (!row) continue;
      for (let c = 0; c < w; c++) {
        const ch = row[c];
        if (!ch || ch === '.') continue;
        if (ch === ' ') {
          this.set(leftC + c, topR + r, '.');
        } else {
          this.set(leftC + c, topR + r, ch);
        }
      }
    }
  }

  public applyOutline(outlineCh = 'K'): void {
    const toOutline: Array<[number, number]> = [];
    const dirs: readonly [number, number][] = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ];
    for (let r = 0; r < this.h; r++) {
      const row = this.cells[r]!;
      for (let c = 0; c < this.w; c++) {
        if (row[c] !== '.') continue;
        let touchesBody = false;
        for (const [dc, dr] of dirs) {
          const nc = c + dc;
          const nr = r + dr;
          if (nc >= 0 && nc < this.w && nr >= 0 && nr < this.h) {
            const val = this.cells[nr]![nc];
            if (val !== '.' && val !== outlineCh) {
              touchesBody = true;
              break;
            }
          }
        }
        if (touchesBody) toOutline.push([c, r]);
      }
    }
    for (const [c, r] of toOutline) {
      this.cells[r]![c] = outlineCh;
    }
  }

  public toMatrix(): SpriteMatrix {
    return this.cells.map((row) => row.join(''));
  }
}

// =========================================================================
// REUSABLE APPROVED WOODLAND CLASSIC ANATOMY MODULES
// =========================================================================

type HeadKey =
  | 'alert'
  | 'blink'
  | 'earTwitch'
  | 'happyGrin'
  | 'focused'
  | 'sniffTwitchUp'
  | 'sniffAlert'
  | 'digFocus'
  | 'sniffAirUp'
  | 'sniffAirHigh'
  | 'yawnMid'
  | 'yawnWide'
  | 'yawnPeak'
  | 'peaceful'
  | 'crossEyed'
  | 'sneezeScrunch'
  | 'sneezeBlast'
  | 'front34';

const HEAD_MODULES: Readonly<Record<HeadKey, SpriteMatrix>> = {
  alert: [
    '....T...T..',
    '...KTK.KTK.',
    '..KOWKKOWK.',
    '..KOWKOOOK.',
    '.KHOOOOOOOK',
    '.KHOOGEOOOK',
    'KHHOOOOOOOE',
    'KHOOWWOOOWW',
    '.KHOOWWWWWK',
  ],
  blink: [
    '....T...T..',
    '...KTK.KTK.',
    '..KOWKKOWK.',
    '..KOWKOOOK.',
    '.KHOOOOOOOK',
    '.KHOOKKOOOK',
    'KHHOOOOOOOE',
    'KHOOWWOOOWW',
    '.KHOOWWWWWK',
  ],
  earTwitch: [
    '...T....T..',
    '..KTK..KTK.',
    '..KOWKKOWK.',
    '..KOWKOOOK.',
    '.KHOOOOOOOK',
    '.KHOOGEOOOK',
    'KHHOOOOOOOE',
    'KHOOWWOOOWW',
    '.KHOOWWWWWK',
  ],
  happyGrin: [
    '....T...T..',
    '...KTK.KTK.',
    '..KOWKKOWK.',
    '..KOWKOOOK.',
    '.KHOOOOOOOK',
    '.KHOOGEOOOK',
    'KHHOOOOOOOE',
    'KHOOWWOOOpp',
    '.KHOOWWWWKK',
  ],
  focused: [
    '...T...T...',
    '..KTK.KTK..',
    '..KOWKKOWK.',
    '..KOWKOOOK.',
    '.KHOOOOOOOK',
    '.KHOOGEOOOK',
    'KHHOOOOOOOE',
    'KHOOWWOOOWW',
    '.KHOOWWWWWK',
  ],
  sniffTwitchUp: [
    '....T...T..',
    '...KTK.KTK.',
    '..KOWKKOWK.',
    '..KOWKOOOK.',
    '.KHOOOOOOOK',
    '.KHOOGEOOOE',
    'KHHOOOOOOOW',
    'KHOOWWOOOWK',
    '.KHOOWWWWWK',
  ],
  sniffAlert: [
    '.....T...T.',
    '....KTK.KTK',
    '...KOWKKOWK',
    '..KOWKOOOK.',
    '.KHOOOOOOOK',
    '.KHOOGEOOOK',
    'KHHOOOOOOOE',
    'KHOOWWOOOWW',
    '.KHOOWWWWWK',
  ],
  digFocus: [
    '...T...T...',
    '..KTK.KTK..',
    '..KOWKKOWK.',
    '..KOWKOOOK.',
    '.KHOOOOOOOK',
    '.KHOOGEOOOK',
    'KHHOOOOOOOE',
    'KHOOWWOOOWW',
    '.KHOOWWWWWK',
  ],
  sniffAirUp: [
    '.......K...',
    '...T..KTK..',
    '..KTKKOWK..',
    '.KOWKOOOKK.',
    '.KHOOOOOOKE',
    '.KHOOGEOOOW',
    'KHHOOOOOOWK',
    'KHOOWWOOWK.',
    '.KHOOWWWWK.',
  ],
  sniffAirHigh: [
    '........E..',
    '..T...KOOK.',
    '.KTK.KOOOWK',
    'KOWKKOGEOOK',
    'KOWKOOOOOWK',
    'KHOOOOOOWK.',
    'KHOOWWWWK..',
    '.KHOOWWWK..',
    '.KHOOWWK...',
  ],
  yawnMid: [
    '....T...T..',
    '...KTK.KTK.',
    '..KOWKKOWK.',
    '..KOWKOOOK.',
    '.KHOOOOOOOK',
    '.KHOOKKOOOK',
    'KHHOOOOOOKE',
    'KHOOWWOOPpK',
    '.KHOOWWWKK.',
  ],
  yawnWide: [
    '...T...T...',
    '..KTK.KTK..',
    '..KOWKKOWK.',
    '..KOWKOOOK.',
    '.KHOOOOOOKE',
    '.KHOOKKOOPK',
    'KHHOOOOOPpK',
    'KHOOWWWPppK',
    '.KHOOWWWKK.',
  ],
  yawnPeak: [
    '...T...T...',
    '..KTK.KTK..',
    '..KOWKKOWK.',
    '..KOWKOOOK.',
    '.KHOOOOOOKE',
    '.KHOOKKOOPK',
    'KHHOOOOOPpp',
    'KHOOWWWPpPK',
    '.KHOOWWWKK.',
  ],
  peaceful: [
    '....T...T..',
    '...KTK.KTK.',
    '..KOWKKOWK.',
    '..KOWKOOOK.',
    '.KHOOOOOOOK',
    '.KHOOSKOOOK',
    'KHHOOOOOOOE',
    'KHOOWWOOOWW',
    '.KHOOWWWWWK',
  ],
  crossEyed: [
    '....T...T..',
    '...KTK.KTK.',
    '..KOWKKOWK.',
    '..KOWKOOOK.',
    '.KHOOOOOOOK',
    '.KHOOOGEOOK',
    'KHHOOOOOOOE',
    'KHOOWWOOOWW',
    '.KHOOWWWWWK',
  ],
  sneezeScrunch: [
    '..T...T....',
    '.KTK.KTK...',
    '.KOWKKOWK..',
    '.KHOOOOOOK.',
    '.KHOOKKOOOK',
    'KHHOOOOOOKE',
    'KHOOWWOOOWK',
    '.KHOOWWWWK.',
  ],
  sneezeBlast: [
    '...T...T...',
    '..KTK.KTK..',
    '..KOWKKOWK.',
    '.KHOOOOOOOK',
    '.KHOOKKOOOE',
    'KHHOOOOOOPK',
    'KHOOWWOOPpK',
    '.KHOOWWWKK.',
  ],
  front34: [
    '..T.....T..',
    '.KTK...KTK.',
    '.KOWKKKWOK.',
    'KHOOOOOOOOK',
    'KHOOGEOOGOK',
    'KWWOHOOHOWK',
    '.KWWWOEOWWK',
    '..KSWWWWWSK',
    '...KKWWKKK.',
  ],
};

type TailKey = 'droop' | 'droopUp' | 'stream' | 'highUp' | 'lashLow' | 'lashMid' | 'lashWhip';

const TAIL_MODULES: Readonly<Record<TailKey, SpriteMatrix>> = {
  droop: [
    '......KKK.',
    '....KKHHO.',
    '...KHOOOH.',
    '..KHOOdKH.',
    '.KOddOKHO.',
    'KWWddOKHO.',
    'KWWWddOKd.',
    'KWWSSddKT.',
    '.KKKKKK...',
  ],
  droopUp: [
    '.....KKK..',
    '...KKHHHO.',
    '..KHOOOHO.',
    '.KHOOdOOH.',
    'KWWddOOOH.',
    'KWWWddOOK.',
    'KWWSSddK..',
    '.KKKKKK...',
  ],
  stream: [
    '...KKKKKKKK',
    '.KKWWHHHOOO',
    'KWWWHHOOOOO',
    'KWWSSOOdddO',
    '.KKKKddDDK.',
  ],
  highUp: [
    '.KK.......',
    'KWWK......',
    'KWWWK.....',
    'KWWSOK....',
    '.KHSOOK...',
    '..KHOOOK..',
    '...KHOOdK.',
    '....KOOddK',
    '.....KKddK',
  ],
  lashLow: [
    '.......KKK',
    '.....KKHHO',
    '....KHOOOH',
    '...KHOOdOH',
    '..KOddOOOK',
    '.KWWddOOK.',
    'KWWWSSdK..',
    'KWSSSKK...',
    '.KKKK.....',
  ],
  lashMid: [
    '....KKK...',
    '..KKWWWK..',
    '.KWWWSHOK.',
    '.KWSSOOOKK',
    '..KKOOOdOH',
    '....KKOddO',
    '......KKdK',
  ],
  lashWhip: [
    '....KKK...',
    '...KWWWK..',
    '...KWWWSK.',
    '...KHOOSK.',
    '....KHOOdK',
    '....KOOOdK',
    '.....KOOdK',
    '.....KKddK',
  ],
};

const TORSO_STANDARD: SpriteMatrix = [
  '..KKKKKKKKHHOOWWWK.',
  'KKHHLHOHOOOOWWWWSK.',
  'KHHOHOOOOOOOOWWWWSK',
  'KHOOOHOOOOOOOWWWWSK',
  'KHOOdHOOOOOOOWWSSK.',
  '.KOOdHOOOdWWWWKOOdK',
  '..KKdHOdOKKKKKKODK.',
];

const TORSO_CROUCH_FRONT: SpriteMatrix = [
  '.KKKKKKKKK.........',
  'KHHHLHOHOOOOKK.....',
  'KHHOHOOOOOOOOOKK...',
  'KHOOOHOOOOOOOOWWK..',
  '.KHOOdOOOOOOOWWWWK.',
  '..KOOdOOOdWWWWWWWK.',
  '...KKddOKKKKKWWSSK.',
];

const TORSO_DIG: SpriteMatrix = [
  '.KKKKKKK...........',
  'KHHHLHOOOKK........',
  'KHHOHOOOOOOKK......',
  'KHOOOHOOOOOOOKK....',
  '.KHOOdOOOOOOOWWK...',
  '..KOOdOOOdWWWWWWK..',
  '...KKddOKKKKKWWSK..',
];

const TORSO_STALK: SpriteMatrix = [
  '..KKKKKKKKKKHHOOWK.',
  'KKHHLHOHOOOOOOWWWSK',
  'KHHOHOOOOOOOOOWWWSK',
  '.KHOOdOOOOOOOWWSSK.',
  '..KOOdOOOdWWWWKOOK.',
  '...KKddOKKKKKKKODK.',
];

const TORSO_SPRINT: SpriteMatrix = [
  '..KKKKKKKKKKKHHOOWK.',
  'KKHHLHOHOOOOOOOWWWSK',
  'KHHOHOOOOOOOOOOWWWSK',
  '.KHOOdOOOOOOOOOWSSK.',
  '..KOOdOOOdWWWWWKOOdK',
  '...KKddOKKKKKKKKODK.',
];

const SEATED_BODY_BASE: SpriteMatrix = [
  '.............KHHOOWWK....',
  '............KHHLOOWWWK...',
  '...........KHHOOOOWWWSK..',
  '..........KHHOOOOOWWWSK..',
  '.........KHOOOOOOOWWSK...',
  '........KHOOOOOOOOWWSK...',
  '.....KKKHOOOOOOOdOWSK....',
  '...KKHHOHOOOOOOdOOWSK....',
  '..KHOOOHOOOOOOdOOTOK.....',
  '.KHOOdOHOOOOOdOOKTtK.....',
  '.KOddOOKHOOOdOK.KTtK.....',
  '.KOOddOWWWKKdK..KTtK.....',
  '..KddOOWWWWSSK..KKTK.....',
  '...KKKKKKKKKKK...KKtK....',
];

const SEATED_BODY_TAIL_SHIFT: SpriteMatrix = [
  '.............KHHOOWWK....',
  '............KHHLOOWWWK...',
  '...........KHHOOOOWWWSK..',
  '..........KHHOOOOOWWWSK..',
  '.........KHOOOOOOOWWSK...',
  '........KHOOOOOOOOWWSK...',
  '....KKKKHOOOOOOOdOWSK....',
  '..KKHHHOHOOOOOOdOOWSK....',
  '.KHOOOOHOOOOOOdOOTOK.....',
  '.KHOOdOHOOOOOdOOKTtK.....',
  '.KOddOOKHOOOdOK.KTtK.....',
  '..KOOdOWWWKKdK..KTtK.....',
  '...KddOWWWWSSK..KKTK.....',
  '....KKKKKKKKKK...KKtK....',
];

const BIPED_BODY_A: SpriteMatrix = [
  '........KHOOWWK....',
  '.......KHOOWWWKK...',
  '......KHHOOWWWWTKK.',
  '......KHOOWWWWWTTK.',
  '.....KHHOOWWWWSKK..',
  '.....KHOOOOWWWK....',
  '....KHHOOOOWWWK....',
  '...KHOOOOOOWWSK....',
  '.KKHOOOHOOOdOK.....',
  'KWWddOOKHOOdOK.....',
  'KWWWddOKTTKTTK.....',
  'KWSSddK.KTKKTK.....',
  '.KKKKK..KTKKTK.....',
  '........KKTKKTK....',
];

const BIPED_BODY_B: SpriteMatrix = [
  '........KHOOWWKK...',
  '.......KHOOWWWWTKK.',
  '......KHHOOWWWWTTK.',
  '......KHOOWWWWSKK..',
  '.....KHHOOWWWWK....',
  '.....KHOOOOWWWK....',
  '....KHHOOOOWWWK....',
  '..KKHOOOOOOWWSK....',
  'KWWHOOOHOOOdOK.....',
  'KWWWddOKHOOdOK.....',
  'KWSSddOKTTKTTK.....',
  '.KKKKKK.KTKKTK.....',
  '........KTKKTK.....',
  '........KKTKKTK....',
];

const REAR_MID_BODY: SpriteMatrix = [
  '..........KHOOWWK..',
  '.........KHOOWWWK..',
  '........KHHOOWWWWK.',
  '.......KHHOOOOWWWTK',
  '......KHOOOOOOWWTTK',
  '....KKHOOOOOOdWWKK.',
  '..KKHHOOOOOOOdOK...',
  '.KWWddOOOOOOdOK....',
  'KWWWddOKHOOdOK.....',
  'KWSSddK.KTKKTK.....',
  '.KKKKK..KTKKTK.....',
  '........KKTKKTK....',
];

// --- Limb & Composition Helpers ---

type LegTuple = readonly [number, number, number, number, number, number];

function drawLeg(
  grid: SpriteGrid,
  hipX: number,
  hipY: number,
  kneeX: number,
  kneeY: number,
  footX: number,
  footY: number,
  far: boolean,
  pawDir: number,
  upperRatio: number,
): void {
  const upperCh = far ? 'D' : 'd';
  const stockCh = far ? 't' : 'T';
  const seg1Steps = Math.max(1, Math.round(Math.hypot(kneeX - hipX, kneeY - hipY)));
  const seg2Steps = Math.max(1, Math.round(Math.hypot(footX - kneeX, footY - kneeY)));
  const totalSteps = seg1Steps + seg2Steps;

  let stepIdx = 0;
  const plotSeg = (x0: number, y0: number, x1: number, y1: number, steps: number): void => {
    for (let i = 0; i <= steps; i++) {
      const frac = i / steps;
      const x = Math.round(x0 + (x1 - x0) * frac);
      const y = Math.round(y0 + (y1 - y0) * frac);
      const tGlobal = stepIdx / Math.max(1, totalSteps);
      const ch = tGlobal < upperRatio ? upperCh : stockCh;
      grid.set(x, y, ch);
      if (!far && tGlobal < 0.35) {
        grid.set(x - 1, y, 'O');
      }
      stepIdx++;
    }
  };

  plotSeg(hipX, hipY, kneeX, kneeY, seg1Steps);
  plotSeg(kneeX, kneeY, footX, footY, seg2Steps);
  grid.set(Math.round(footX) + pawDir, Math.round(footY), stockCh);
}

function stampOutlinedLeg(
  target: SpriteGrid,
  leg: LegTuple,
  options: { far?: boolean; pawDir?: number; upperRatio?: number; hipBlendRows?: number } = {},
): void {
  const { far = false, pawDir = 1, upperRatio = 0.42, hipBlendRows = 1 } = options;
  const layer = new SpriteGrid();
  drawLeg(layer, leg[0], leg[1], leg[2], leg[3], leg[4], leg[5], far, pawDir, upperRatio);
  layer.applyOutline('K');
  const minOutlineY = Math.round(leg[1]) + hipBlendRows;
  for (let r = 0; r < FOX_CANVAS_HEIGHT; r++) {
    const srcRow = layer.cells[r]!;
    const dstRow = target.cells[r]!;
    for (let c = 0; c < FOX_CANVAS_WIDTH; c++) {
      const ch = srcRow[c]!;
      if (ch === '.') continue;
      if (!far && ch === 'K' && r < minOutlineY) continue;
      dstRow[c] = ch;
    }
  }
}

interface NeckBridge {
  readonly dx: number;
  readonly dy: number;
  readonly sprite: SpriteMatrix;
}

interface QuadrupedSpec {
  readonly bodyX?: number;
  readonly bodyY?: number;
  readonly torso?: SpriteMatrix;
  readonly tail?: TailKey | null;
  readonly tailDx?: number;
  readonly tailDy?: number;
  readonly head?: HeadKey | null;
  readonly headDx?: number;
  readonly headDy?: number;
  readonly neckBridge?: NeckBridge | null;
  readonly farHind?: LegTuple;
  readonly farFront?: LegTuple;
  readonly nearHind?: LegTuple;
  readonly nearFront?: LegTuple;
  readonly fx?: readonly FoxFxPixel[];
  readonly label?: string;
}

function composeQuadrupedFox(spec: QuadrupedSpec): FoxAnimationFrame {
  const {
    bodyX = 16,
    bodyY = 17,
    torso = TORSO_STANDARD,
    tail = 'droop',
    tailDx = 0,
    tailDy = 0,
    head = 'alert',
    headDx = 0,
    headDy = 0,
    neckBridge = null,
    farHind,
    farFront,
    nearHind,
    nearFront,
    fx = [],
    label,
  } = spec;

  const g = new SpriteGrid();
  if (farHind) stampOutlinedLeg(g, farHind, { far: true, upperRatio: 0.36 });
  if (farFront) stampOutlinedLeg(g, farFront, { far: true, upperRatio: 0.36 });
  if (tail) g.stamp(TAIL_MODULES[tail], bodyX - 7 + tailDx, bodyY + 1 + tailDy);
  g.stamp(torso, bodyX, bodyY);
  if (neckBridge) g.stamp(neckBridge.sprite, bodyX + neckBridge.dx, bodyY + neckBridge.dy);
  if (nearHind) stampOutlinedLeg(g, nearHind, { far: false, upperRatio: 0.42, hipBlendRows: 2 });
  if (nearFront) stampOutlinedLeg(g, nearFront, { far: false, upperRatio: 0.42, hipBlendRows: 2 });

  if (head) {
    const hx = bodyX + 9 + headDx;
    const hy = bodyY - 8 + headDy;
    g.stamp(HEAD_MODULES[head], hx, hy);
    if (torso === TORSO_STANDARD && headDx === 0 && headDy === 0) {
      g.set(hx + 4, hy + 8, 'W');
      g.set(hx + 5, hy + 8, 'W');
      g.set(hx + 6, hy + 8, 'W');
    }
  }

  return { sprite: g.toMatrix(), fx, label };
}

function makeApprovedStandFrame(
  opts: {
    eyeCh?: string;
    earShift?: boolean;
    tailLift?: boolean;
    breathe?: boolean;
    fx?: readonly FoxFxPixel[];
    label?: string;
  } = {},
): FoxAnimationFrame {
  const g = new SpriteGrid();
  const ox = 7;
  const oy = FOX_GROUND_ROW - APPROVED_STAND_30X20.length + 1;
  g.stamp(APPROVED_STAND_30X20, ox, oy);

  if (opts.eyeCh) {
    g.set(ox + 23, oy + 5, opts.eyeCh);
    g.set(ox + 24, oy + 5, opts.eyeCh);
  }
  if (opts.earShift) {
    g.set(ox + 22, oy + 0, '.');
    g.set(ox + 21, oy + 0, 'T');
    g.set(ox + 21, oy + 1, 'T');
    g.set(ox + 20, oy + 1, 'K');
  }
  if (opts.breathe) {
    g.set(ox + 13, oy + 8, 'H');
    g.set(ox + 14, oy + 8, 'L');
    g.set(ox + 15, oy + 8, 'H');
    g.set(ox + 13, oy + 7, 'K');
    g.set(ox + 14, oy + 7, 'K');
    g.set(ox + 15, oy + 7, 'K');
  }
  if (opts.tailLift) {
    for (let r = oy + 11; r <= oy + 17; r++) {
      for (let c = ox + 1; c <= ox + 9; c++) g.set(c, r, '.');
    }
    g.stamp(TAIL_MODULES.droopUp, ox + 2, oy + 10);
    g.set(ox + 10, oy + 12, 'H');
    g.set(ox + 10, oy + 13, 'H');
    g.set(ox + 10, oy + 14, 'H');
  }

  return { sprite: g.toMatrix(), fx: opts.fx ?? [], label: opts.label };
}

function composeSeatedFox(
  opts: {
    head?: HeadKey;
    headDx?: number;
    headDy?: number;
    body?: SpriteMatrix;
    breathe?: boolean;
    fx?: readonly FoxFxPixel[];
    label?: string;
  } = {},
): FoxAnimationFrame {
  const {
    head = 'alert',
    headDx = 0,
    headDy = 0,
    body = SEATED_BODY_BASE,
    breathe = false,
    fx = [],
    label,
  } = opts;
  const g = new SpriteGrid();
  const bx = 11;
  const by = FOX_GROUND_ROW - body.length + 1;
  g.stamp(body, bx, by);

  if (breathe) {
    g.set(bx + 21, by + 2, 'W');
    g.set(bx + 22, by + 2, 'S');
    g.set(bx + 23, by + 2, 'K');
  }

  const hx = bx + 12 + headDx;
  const hy = by - 7 + headDy;
  if (headDy < 0) {
    for (let nr = hy + 7; nr <= by + 1; nr++) {
      g.set(bx + 13, nr, 'K');
      g.set(bx + 14, nr, 'H');
      g.set(bx + 15, nr, 'O');
      g.set(bx + 16, nr, 'O');
      g.set(bx + 17, nr, 'W');
      g.set(bx + 18, nr, 'W');
      g.set(bx + 19, nr, 'K');
    }
  }
  g.stamp(HEAD_MODULES[head], hx, hy);
  if (headDx === 0 && headDy === 0) {
    g.set(hx + 4, hy + 8, 'W');
    g.set(hx + 5, hy + 8, 'W');
    g.set(hx + 6, hy + 8, 'W');
  }
  return { sprite: g.toMatrix(), fx, label };
}

function composeBipedFox(
  opts: {
    body?: SpriteMatrix;
    head?: HeadKey;
    bx?: number;
    liftY?: number;
    headDx?: number;
    headDy?: number;
    fx?: readonly FoxFxPixel[];
    label?: string;
  } = {},
): FoxAnimationFrame {
  const {
    body = BIPED_BODY_A,
    head = 'alert',
    bx = 13,
    liftY = 0,
    headDx = 7,
    headDy = -8,
    fx = [],
    label,
  } = opts;
  const g = new SpriteGrid();
  const by = FOX_GROUND_ROW - body.length + 1 - liftY;
  g.stamp(body, bx, by);
  const hx = bx + headDx;
  const hy = by + headDy;
  g.stamp(HEAD_MODULES[head], hx, hy);
  g.set(hx + 4, hy + 8, 'W');
  g.set(hx + 5, hy + 8, 'W');
  return { sprite: g.toMatrix(), fx, label };
}

function makeZzzPixels(
  col: number,
  row: number,
  size: 'small' | 'medium' | 'large',
  alpha: number,
  color = '#e0f2fe',
): FoxFxPixel[] {
  const glyphs: Record<'small' | 'medium' | 'large', readonly string[]> = {
    small: ['111', '010', '111'],
    medium: ['1111', '0010', '0100', '1111'],
    large: ['11111', '00010', '00100', '01000', '11111'],
  };
  const g = glyphs[size];
  const out: FoxFxPixel[] = [];
  for (let r = 0; r < g.length; r++) {
    const rowStr = g[r]!;
    for (let c = 0; c < rowStr.length; c++) {
      if (rowStr[c] === '1') {
        out.push({ c: col + c, r: row + r, color, a: alpha, windDrift: true });
      }
    }
  }
  return out;
}

function stampBottomFrame(
  mat: SpriteMatrix,
  x: number,
  bottomRow: number,
  fx: readonly FoxFxPixel[],
  label?: string,
): FoxAnimationFrame {
  const g = new SpriteGrid();
  g.stamp(mat, x, bottomRow - mat.length + 1);
  return { sprite: g.toMatrix(), fx, label };
}

// =========================================================================
// ALL 23 ANIMATION BUILDERS (346 CRISP 1:1 FRAMES @ 10-14 FPS)
// =========================================================================

function buildTrotAnimation(): FoxAnimationDefinition {
  const phases: readonly {
    bob: number;
    tail: TailKey;
    tailDy: number;
    headDy: number;
    nh: LegTuple;
    fh: LegTuple;
    nf: LegTuple;
    ff: LegTuple;
  }[] = [
    { bob: 0, tail: 'droopUp', tailDy: 0, headDy: 0, nh: [18, 22, 15, 25, 13, 28], fh: [21, 22, 23, 25, 24, 27], nf: [27, 22, 30, 25, 32, 27], ff: [29, 22, 27, 25, 25, 28] },
    { bob: 1, tail: 'droop', tailDy: 0, headDy: 1, nh: [18, 23, 15, 26, 14, 27], fh: [21, 23, 22, 26, 22, 28], nf: [27, 23, 29, 26, 31, 28], ff: [29, 23, 28, 26, 26, 27] },
    { bob: 0, tail: 'droop', tailDy: -1, headDy: 0, nh: [18, 22, 18, 25, 17, 26], fh: [21, 22, 20, 25, 19, 28], nf: [27, 22, 27, 25, 27, 28], ff: [29, 22, 29, 25, 28, 26] },
    { bob: -1, tail: 'droopUp', tailDy: -1, headDy: -1, nh: [18, 21, 20, 24, 22, 26], fh: [21, 21, 18, 24, 16, 27], nf: [27, 21, 26, 24, 24, 27], ff: [29, 21, 31, 24, 32, 26] },
    { bob: 0, tail: 'droopUp', tailDy: 0, headDy: 0, nh: [18, 22, 21, 25, 22, 27], fh: [21, 22, 18, 25, 15, 28], nf: [27, 22, 25, 25, 24, 28], ff: [29, 22, 31, 25, 33, 27] },
    { bob: 1, tail: 'droop', tailDy: 0, headDy: 1, nh: [18, 23, 20, 26, 21, 28], fh: [21, 23, 18, 26, 16, 27], nf: [27, 23, 26, 26, 25, 27], ff: [29, 23, 30, 26, 32, 28] },
    { bob: 0, tail: 'droop', tailDy: -1, headDy: 0, nh: [18, 22, 18, 25, 18, 28], fh: [21, 22, 20, 25, 19, 26], nf: [27, 22, 28, 25, 27, 26], ff: [29, 22, 29, 25, 29, 28] },
    { bob: -1, tail: 'droopUp', tailDy: -1, headDy: -1, nh: [18, 21, 16, 24, 14, 27], fh: [21, 21, 22, 24, 23, 26], nf: [27, 21, 29, 24, 31, 26], ff: [29, 21, 27, 24, 25, 27] },
  ];

  return {
    id: 'trot',
    category: 'core',
    name: 'Natural Trot',
    badgeLabel: 'Fox: Trotting',
    fps: 10,
    frames: phases.map((p) =>
      composeQuadrupedFox({
        bodyX: 16, bodyY: 17 + p.bob, torso: TORSO_STANDARD,
        tail: p.tail, tailDy: p.tailDy, head: 'alert', headDy: p.headDy,
        farHind: p.fh, farFront: p.ff, nearHind: p.nh, nearFront: p.nf,
      }),
    ),
  };
}

function buildIdleAnimation(): FoxAnimationDefinition {
  return {
    id: 'idle',
    category: 'core',
    name: 'Alert Stand',
    badgeLabel: 'Fox: Alert',
    fps: 10,
    frames: [
      makeApprovedStandFrame(),
      makeApprovedStandFrame(),
      makeApprovedStandFrame({ breathe: true }),
      makeApprovedStandFrame({ breathe: true }),
      makeApprovedStandFrame({ breathe: true, earShift: true }),
      makeApprovedStandFrame({ breathe: true }),
      makeApprovedStandFrame({ tailLift: true }),
      makeApprovedStandFrame({ tailLift: true }),
      makeApprovedStandFrame(),
      makeApprovedStandFrame({ eyeCh: 'K' }),
      makeApprovedStandFrame(),
      makeApprovedStandFrame(),
    ],
  };
}

function buildSniffGroundAnimation(): FoxAnimationDefinition {
  const nh: LegTuple = [16, 22, 16, 25, 16, 28];
  const fh: LegTuple = [20, 22, 20, 25, 20, 28];
  const neckMid: NeckBridge = { dx: 10, dy: 0, sprite: ['KKKK....', 'HOOWK...', 'OOWWWK..', '.OWWWWK.'] };
  const neckLow: NeckBridge = { dx: 11, dy: 1, sprite: ['KKKK....', 'HOOOK...', 'OOWWWK..', '.KWWWWK.'] };

  const makeSniff = (
    bodyY: number,
    head: HeadKey,
    headDx: number,
    headDy: number,
    tail: TailKey,
    tailDy: number,
    neck: NeckBridge,
    frontShift: number,
    fx: readonly FoxFxPixel[],
  ): FoxAnimationFrame =>
    composeQuadrupedFox({
      bodyX: 14, bodyY, torso: TORSO_CROUCH_FRONT,
      tail, tailDy, head, headDx, headDy, neckBridge: neck,
      nearHind: nh, farHind: fh,
      nearFront: [24, bodyY + 5, 24 - frontShift, bodyY + 8, 24 - frontShift, FOX_GROUND_ROW],
      farFront: [27, bodyY + 5, 27 - frontShift, bodyY + 8, 27 - frontShift, FOX_GROUND_ROW],
      fx,
    });

  return {
    id: 'sniff_ground',
    category: 'hunting',
    name: 'Sniffing Ground',
    badgeLabel: 'Fox: Sniffing',
    fps: 10,
    loopStartFrame: 3,
    loopEndFrame: 9,
    defaultLoopCycles: 2,
    frames: [
      makeApprovedStandFrame(),
      makeSniff(17, 'alert', 2, 2, 'droop', 0, neckMid, 0, []),
      makeSniff(18, 'alert', 3, 5, 'droop', 0, neckLow, 0, []),
      makeSniff(18, 'sniffAlert', 4, 8, 'droopUp', -1, neckLow, 1, []),
      makeSniff(18, 'sniffTwitchUp', 4, 9, 'droopUp', -1, neckLow, 1, [{ c: 39, r: 26, color: '#e0f2fe', a: 0.8, windDrift: true }]),
      makeSniff(18, 'sniffAlert', 4, 10, 'droopUp', -1, neckLow, 1, [{ c: 40, r: 25, color: '#bae6fd', a: 0.45, windDrift: true }]),
      makeSniff(18, 'sniffTwitchUp', 5, 9, 'stream', 0, neckLow, 1, [{ c: 40, r: 26, color: '#ffffff', a: 0.85, windDrift: true }]),
      makeSniff(18, 'sniffAlert', 5, 10, 'stream', 0, neckLow, 1, [{ c: 41, r: 25, color: '#e0f2fe', a: 0.5, windDrift: true }]),
      makeSniff(18, 'sniffTwitchUp', 4, 9, 'stream', 0, neckLow, 1, [{ c: 39, r: 26, color: '#e0f2fe', a: 0.8, windDrift: true }]),
      makeSniff(18, 'sniffAlert', 4, 9, 'droopUp', -1, neckLow, 1, []),
      makeSniff(18, 'alert', 3, 6, 'droop', 0, neckLow, 0, []),
      makeSniff(17, 'alert', 2, 3, 'droop', 0, neckMid, 0, []),
      makeApprovedStandFrame({ earShift: true }),
      makeApprovedStandFrame(),
    ],
  };
}

function buildPawGroundAnimation(): FoxAnimationDefinition {
  const neckWatch: NeckBridge = { dx: 10, dy: 0, sprite: ['KKKK....', 'HOOWK...', 'OOWWWK..', '.OWWWWK.'] };
  const nh: LegTuple = [16, 22, 16, 25, 16, 28];
  const fh: LegTuple = [20, 22, 20, 25, 20, 28];
  const ff: LegTuple = [27, 22, 27, 25, 27, 28];

  const steps: readonly { head: HeadKey; headDy: number; nf: LegTuple; tail: TailKey; fx: readonly FoxFxPixel[] }[] = [
    { head: 'alert', headDy: 2, nf: [24, 22, 24, 25, 24, 28], tail: 'droop', fx: [] },
    { head: 'sniffAlert', headDy: 3, nf: [24, 22, 26, 24, 28, 25], tail: 'droop', fx: [] },
    { head: 'sniffAlert', headDy: 3, nf: [24, 22, 28, 23, 32, 24], tail: 'droopUp', fx: [] },
    { head: 'sniffAlert', headDy: 4, nf: [24, 22, 29, 25, 33, 27], tail: 'droopUp', fx: [] },
    { head: 'sniffTwitchUp', headDy: 4, nf: [24, 22, 28, 26, 30, 28], tail: 'droop', fx: [{ c: 32, r: 27, color: '#ffffff', a: 0.95, w: 2, h: 1 }, { c: 30, r: 26, color: '#e0f2fe', a: 0.85 }] },
    { head: 'sniffAlert', headDy: 3, nf: [24, 22, 26, 26, 26, 28], tail: 'droop', fx: [{ c: 29, r: 26, color: '#e0f2fe', a: 0.75 }, { c: 27, r: 25, color: '#bae6fd', a: 0.5 }] },
    { head: 'sniffAlert', headDy: 3, nf: [24, 22, 25, 25, 25, 28], tail: 'droop', fx: [] },
    { head: 'sniffAlert', headDy: 3, nf: [24, 22, 27, 23, 31, 24], tail: 'droopUp', fx: [] },
    { head: 'sniffAlert', headDy: 3, nf: [24, 22, 29, 24, 33, 26], tail: 'droopUp', fx: [] },
    { head: 'sniffTwitchUp', headDy: 4, nf: [24, 22, 28, 26, 30, 28], tail: 'droop', fx: [{ c: 32, r: 27, color: '#ffffff', a: 0.95, w: 2, h: 1 }, { c: 29, r: 25, color: '#e0f2fe', a: 0.8 }, { c: 33, r: 26, color: '#ffffff', a: 0.65 }] },
    { head: 'sniffAlert', headDy: 3, nf: [24, 22, 26, 26, 25, 28], tail: 'droop', fx: [{ c: 28, r: 26, color: '#bae6fd', a: 0.55 }] },
    { head: 'alert', headDy: 2, nf: [24, 22, 24, 25, 24, 28], tail: 'droop', fx: [] },
    { head: 'alert', headDy: 1, nf: [24, 22, 24, 25, 24, 28], tail: 'droop', fx: [] },
  ];

  return {
    id: 'paw_ground',
    category: 'hunting',
    name: 'Pawing Ground',
    badgeLabel: 'Fox: Pawing',
    fps: 10,
    frames: [
      ...steps.map((p) =>
        composeQuadrupedFox({
          bodyX: 14, bodyY: 17, torso: TORSO_CROUCH_FRONT,
          tail: p.tail, head: p.head, headDx: 2, headDy: p.headDy,
          neckBridge: neckWatch,
          nearHind: nh, farHind: fh, nearFront: p.nf, farFront: ff,
          fx: p.fx,
        }),
      ),
      makeApprovedStandFrame(),
    ],
  };
}

function buildDigSnowAnimation(): FoxAnimationDefinition {
  const neckDig: NeckBridge = { dx: 10, dy: 1, sprite: ['KKKK....', 'HOOOK...', 'OOWWWK..', '.KWWWWK.'] };
  const nh: LegTuple = [16, 21, 15, 24, 14, 28];
  const fh: LegTuple = [20, 21, 19, 24, 18, 28];

  const trajectories = [
    { t0: 0.0, sx: 22, sy: 26, vx: -19, vy: -20, g: 26, w: 2, h: 2, color: '#ffffff' },
    { t0: 0.16, sx: 23, sy: 27, vx: -15, vy: -15, g: 22, w: 2, h: 1, color: '#e0f2fe' },
    { t0: 0.33, sx: 22, sy: 26, vx: -22, vy: -18, g: 23, w: 2, h: 2, color: '#ffffff' },
    { t0: 0.5, sx: 23, sy: 27, vx: -17, vy: -22, g: 28, w: 2, h: 1, color: '#ffffff' },
    { t0: 0.66, sx: 21, sy: 26, vx: -14, vy: -13, g: 19, w: 2, h: 1, color: '#bae6fd' },
    { t0: 0.82, sx: 22, sy: 27, vx: -20, vy: -19, g: 25, w: 2, h: 2, color: '#e0f2fe' },
    { t0: 0.42, sx: 23, sy: 27, vx: -12, vy: -10, g: 17, w: 2, h: 1, color: '#ffffff' },
    { t0: 0.24, sx: 20, sy: 25, vx: -18, vy: -16, g: 22, w: 1, h: 1, color: '#ffffff' },
    { t0: 0.74, sx: 21, sy: 26, vx: -21, vy: -14, g: 20, w: 1, h: 1, color: '#e0f2fe' },
  ];

  const makeDigSpray = (phase: number): FoxFxPixel[] => {
    const out: FoxFxPixel[] = [];
    for (const tr of trajectories) {
      const u = (phase + tr.t0) % 1.0;
      const cx = Math.round(tr.sx + tr.vx * u);
      const cy = Math.round(tr.sy + tr.vy * u + 0.5 * tr.g * u * u);
      if (cx >= 1 && cx < FOX_CANVAS_WIDTH - 2 && cy >= 4 && cy <= FOX_GROUND_ROW - 1) {
        out.push({
          c: cx, r: cy, w: tr.w, h: tr.h, color: tr.color,
          a: Number(Math.max(0.35, 1.0 - u * 0.55).toFixed(2)),
          windDrift: true,
        });
      }
    }
    return out;
  };

  const digCycle: readonly { bob: number; tailDx: number; tailDy: number; nf: LegTuple; ff: LegTuple; head: HeadKey }[] = [
    { bob: 0, tailDx: 1, tailDy: -6, nf: [25, 23, 28, 25, 30, 27], ff: [27, 23, 25, 26, 23, 28], head: 'digFocus' },
    { bob: 1, tailDx: 0, tailDy: -7, nf: [25, 24, 27, 26, 28, 28], ff: [27, 24, 24, 26, 22, 27], head: 'sniffTwitchUp' },
    { bob: 0, tailDx: 1, tailDy: -6, nf: [25, 23, 24, 26, 22, 27], ff: [27, 23, 29, 25, 31, 27], head: 'digFocus' },
    { bob: 1, tailDx: 2, tailDy: -6, nf: [25, 24, 23, 26, 21, 26], ff: [27, 24, 28, 26, 29, 28], head: 'digFocus' },
    { bob: 0, tailDx: 1, tailDy: -7, nf: [25, 23, 28, 24, 31, 26], ff: [27, 23, 25, 26, 23, 28], head: 'sniffTwitchUp' },
    { bob: 1, tailDx: 0, tailDy: -6, nf: [25, 24, 27, 26, 28, 28], ff: [27, 24, 24, 26, 21, 26], head: 'digFocus' },
    { bob: 0, tailDx: 1, tailDy: -6, nf: [25, 23, 24, 26, 22, 27], ff: [27, 23, 29, 25, 31, 27], head: 'digFocus' },
    { bob: 1, tailDx: 2, tailDy: -7, nf: [25, 24, 23, 26, 21, 26], ff: [27, 24, 28, 26, 29, 28], head: 'sniffTwitchUp' },
    { bob: 0, tailDx: 1, tailDy: -6, nf: [25, 23, 28, 24, 30, 26], ff: [27, 23, 25, 26, 23, 28], head: 'digFocus' },
    { bob: 1, tailDx: 0, tailDy: -7, nf: [25, 24, 27, 26, 28, 28], ff: [27, 24, 24, 26, 22, 27], head: 'digFocus' },
    { bob: 0, tailDx: 1, tailDy: -6, nf: [25, 23, 24, 26, 22, 27], ff: [27, 23, 29, 25, 30, 27], head: 'sniffTwitchUp' },
    { bob: 1, tailDx: 2, tailDy: -6, nf: [25, 24, 26, 26, 26, 28], ff: [27, 24, 28, 26, 28, 28], head: 'digFocus' },
  ];

  return {
    id: 'dig_snow',
    category: 'hunting',
    name: 'Digging in Snow',
    badgeLabel: 'Fox: Digging',
    fps: 12,
    defaultLoopCycles: 2,
    frames: digCycle.map((p, idx) =>
      composeQuadrupedFox({
        bodyX: 15, bodyY: 17 + p.bob, torso: TORSO_DIG,
        tail: 'highUp', tailDx: p.tailDx, tailDy: p.tailDy,
        head: p.head, headDx: 3, headDy: 7 + p.bob,
        neckBridge: neckDig,
        nearHind: nh, farHind: fh, nearFront: p.nf, farFront: p.ff,
        fx: makeDigSpray(idx / digCycle.length),
      }),
    ),
  };
}

function buildSniffAirAnimation(): FoxAnimationDefinition {
  const nh: LegTuple = [17, 22, 17, 25, 17, 28];
  const fh: LegTuple = [21, 22, 21, 25, 21, 28];
  const nf: LegTuple = [25, 22, 25, 25, 25, 28];
  const ff: LegTuple = [28, 22, 28, 25, 28, 28];
  const neckTall: NeckBridge = { dx: 10, dy: -3, sprite: ['..KHOOWK', '.KHOOWWK', 'KHOOWWWK', 'KHOOWWWK'] };

  const airFrame = (head: HeadKey, headDy: number, tail: TailKey, fx: readonly FoxFxPixel[]): FoxAnimationFrame =>
    composeQuadrupedFox({
      bodyX: 15, bodyY: 17, torso: TORSO_STANDARD, tail,
      head, headDx: 0, headDy, neckBridge: neckTall,
      nearHind: nh, farHind: fh, nearFront: nf, farFront: ff,
      fx,
    });

  return {
    id: 'sniff_air',
    category: 'hunting',
    name: 'Sniffing Air',
    badgeLabel: 'Fox: Air Sniff',
    fps: 10,
    frames: [
      makeApprovedStandFrame(),
      airFrame('sniffAirUp', -1, 'droop', []),
      airFrame('sniffAirUp', -2, 'droop', []),
      airFrame('sniffAirHigh', -2, 'droop', []),
      airFrame('sniffAirHigh', -3, 'droopUp', [{ c: 33, r: 5, color: '#e0f2fe', a: 0.85, windDrift: true }]),
      airFrame('sniffAirHigh', -3, 'droopUp', [{ c: 33, r: 5, color: '#e0f2fe', a: 0.85, w: 2, h: 1, windDrift: true }, { c: 34, r: 4, color: '#ffffff', a: 0.65, windDrift: true }]),
      airFrame('sniffAirHigh', -2, 'droopUp', [{ c: 34, r: 4, color: '#e0f2fe', a: 0.78, w: 2, h: 2, windDrift: true }, { c: 36, r: 3, color: '#bae6fd', a: 0.58, windDrift: true }]),
      airFrame('sniffAirHigh', -2, 'droop', [{ c: 35, r: 3, color: '#e0f2fe', a: 0.68, w: 2, h: 2, windDrift: true }, { c: 37, r: 2, color: '#bae6fd', a: 0.45, w: 2, h: 1, windDrift: true }, { c: 33, r: 5, color: '#e0f2fe', a: 0.78, windDrift: true }]),
      airFrame('sniffAirHigh', -3, 'droop', [{ c: 37, r: 2, color: '#e0f2fe', a: 0.45, w: 2, h: 1, windDrift: true }, { c: 34, r: 4, color: '#e0f2fe', a: 0.75, w: 2, h: 1, windDrift: true }, { c: 36, r: 3, color: '#bae6fd', a: 0.55, windDrift: true }]),
      airFrame('sniffAirHigh', -2, 'droop', [{ c: 38, r: 1, color: '#bae6fd', a: 0.25, windDrift: true }, { c: 36, r: 3, color: '#e0f2fe', a: 0.55, w: 2, h: 1, windDrift: true }, { c: 37, r: 2, color: '#bae6fd', a: 0.4, windDrift: true }]),
      airFrame('sniffAirUp', -2, 'droop', [{ c: 37, r: 2, color: '#e0f2fe', a: 0.32, w: 2, h: 1, windDrift: true }]),
      airFrame('sniffAirUp', -1, 'droop', [{ c: 39, r: 1, color: '#bae6fd', a: 0.18, windDrift: true }]),
      makeApprovedStandFrame(),
      makeApprovedStandFrame(),
    ],
  };
}

function buildLashTailAnimation(): FoxAnimationDefinition {
  const nh: LegTuple = [18, 22, 17, 25, 16, 28];
  const fh: LegTuple = [22, 22, 21, 25, 20, 28];
  const nf: LegTuple = [27, 22, 27, 25, 28, 28];
  const ff: LegTuple = [30, 22, 30, 25, 31, 28];

  const lashSeq: readonly { tail: TailKey; tailDx: number; tailDy: number; head: HeadKey }[] = [
    { tail: 'lashLow', tailDx: -1, tailDy: 0, head: 'focused' },
    { tail: 'droop', tailDx: 0, tailDy: 0, head: 'focused' },
    { tail: 'stream', tailDx: -3, tailDy: 1, head: 'focused' },
    { tail: 'lashMid', tailDx: -1, tailDy: -2, head: 'focused' },
    { tail: 'lashWhip', tailDx: 1, tailDy: -4, head: 'earTwitch' },
    { tail: 'lashMid', tailDx: -1, tailDy: -2, head: 'focused' },
    { tail: 'stream', tailDx: -3, tailDy: 1, head: 'focused' },
    { tail: 'droop', tailDx: 0, tailDy: 0, head: 'focused' },
  ];

  return {
    id: 'lash_tail',
    category: 'hunting',
    name: 'Lashing Tail',
    badgeLabel: 'Fox: Stalking',
    fps: 10,
    defaultLoopCycles: 2,
    frames: lashSeq.map((p) =>
      composeQuadrupedFox({
        bodyX: 16, bodyY: 18, torso: TORSO_STALK,
        tail: p.tail, tailDx: p.tailDx, tailDy: p.tailDy,
        head: p.head, headDx: 1, headDy: 1,
        nearHind: nh, farHind: fh, nearFront: nf, farFront: ff,
      }),
    ),
  };
}

function buildSitRestAnimation(): FoxAnimationDefinition {
  const lower1 = composeQuadrupedFox({
    bodyX: 15, bodyY: 18, torso: TORSO_STANDARD,
    tail: 'droop', head: 'alert',
    nearHind: [17, 23, 18, 26, 19, 28], farHind: [20, 23, 21, 26, 22, 28],
    nearFront: [27, 22, 27, 25, 27, 28], farFront: [29, 22, 29, 25, 29, 28],
  });
  const lower2 = composeQuadrupedFox({
    bodyX: 14, bodyY: 19, torso: TORSO_STANDARD,
    tail: 'droop', tailDx: 1, head: 'alert', headDx: -1, headDy: -1,
    nearHind: [16, 24, 19, 27, 21, 28], farHind: [19, 24, 22, 27, 23, 28],
    nearFront: [27, 22, 27, 25, 27, 28], farFront: [29, 22, 29, 25, 29, 28],
  });

  return {
    id: 'sit_rest',
    category: 'sleep',
    name: 'Sitting & Resting',
    badgeLabel: 'Fox: Resting',
    fps: 10,
    loopStartFrame: 3,
    loopEndFrame: 13,
    defaultLoopCycles: 2,
    frames: [
      makeApprovedStandFrame(),
      lower1,
      lower2,
      composeSeatedFox({ head: 'alert' }),
      composeSeatedFox({ head: 'alert' }),
      composeSeatedFox({ head: 'alert', breathe: true }),
      composeSeatedFox({ head: 'alert', breathe: true }),
      composeSeatedFox({ head: 'earTwitch', breathe: true }),
      composeSeatedFox({ head: 'peaceful', body: SEATED_BODY_TAIL_SHIFT }),
      composeSeatedFox({ head: 'peaceful', body: SEATED_BODY_TAIL_SHIFT }),
      composeSeatedFox({ head: 'alert', body: SEATED_BODY_TAIL_SHIFT }),
      composeSeatedFox({ head: 'alert' }),
      composeSeatedFox({ head: 'alert' }),
      composeSeatedFox({ head: 'alert' }),
    ],
  };
}

function buildYawnAnimation(): FoxAnimationDefinition {
  return {
    id: 'yawn',
    category: 'sleep',
    name: 'Big Yawn',
    badgeLabel: 'Fox: Yawning',
    fps: 10,
    frames: [
      composeSeatedFox({ head: 'alert' }),
      composeSeatedFox({ head: 'peaceful' }),
      composeSeatedFox({ head: 'yawnMid', headDx: 0, headDy: 0 }),
      composeSeatedFox({ head: 'yawnMid', headDx: 1, headDy: -1 }),
      composeSeatedFox({ head: 'yawnWide', headDx: 1, headDy: -1, breathe: true }),
      composeSeatedFox({ head: 'yawnWide', headDx: 2, headDy: -2, breathe: true }),
      composeSeatedFox({ head: 'yawnPeak', headDx: 2, headDy: -2, breathe: true }),
      composeSeatedFox({ head: 'yawnPeak', headDx: 2, headDy: -2, breathe: true }),
      composeSeatedFox({ head: 'yawnPeak', headDx: 2, headDy: -1, breathe: true }),
      composeSeatedFox({ head: 'yawnWide', headDx: 1, headDy: -1, breathe: true }),
      composeSeatedFox({ head: 'yawnMid', headDx: 1, headDy: -1 }),
      composeSeatedFox({ head: 'yawnMid', headDx: 0, headDy: 0 }),
      composeSeatedFox({ head: 'peaceful', body: SEATED_BODY_TAIL_SHIFT }),
      composeSeatedFox({ head: 'peaceful', body: SEATED_BODY_TAIL_SHIFT }),
      composeSeatedFox({ head: 'alert' }),
      composeSeatedFox({ head: 'alert' }),
    ],
  };
}

const SLEEP_CIRCLE_REAR: SpriteMatrix = [
  '....T......T....',
  '...KTK....KTK...',
  '...KOWKKKKOWK...',
  '..KHOOOOOOOOOK..',
  '.KHHLOHOOOOOOOK.',
  '.KHHOOOOOOOOOK..',
  '.KHOOOOKKKOOOK..',
  '.KHOOdKWWWKOOdK.',
  '.KOOdKWWWWWKdOK.',
  '..KOdKWWWWWKdK..',
  '..KddKWWWSSKdK..',
  '..KTTKKWWWKTTK..',
  '..KTTK.KKK.KTK..',
  '.KTK.......KTK..',
  '.KKT.......KKT..',
];

const SLEEP_TURN_LEFT_LOW: SpriteMatrix = [
  '..T...T.....................',
  '.KTK.KTK....................',
  '.KOWKKOWK...................',
  'KOOOOOOHK...................',
  'EOOOGEOOHK..................',
  'WWOOOWWOOHKKKKKKK...........',
  '.KKWWWWWOOHHLOHOHHKK...KKK..',
  '...KWWWWOOOOOOOOOOOHKKKWWWK.',
  '....KWWOOOOOOOOOOOOdOKWWWWWK',
  '.....KOOdWWWWdOOOOOdOKWWWSSK',
  '....KTTK.KKKKKKddOOOKKKKKK..',
  '....KTTK..KtK..KTTK..KtK....',
  '....KKT...KKt..KKT...KKt....',
];

const SLEEP_KNEEL_DOWN: SpriteMatrix = [
  '..T...T....................',
  '.KTK.KTK...................',
  '.KOWKKOWK..KKKKKKKK........',
  'KOOOOOOHKKKHHLHOOOOKK......',
  'EOOOOOOOHHHOOOOOOOOOOK.KKK.',
  'WWOOOOOOHHOOOOOOOOOOdOKWWWK',
  '.KKWWWWWOOOOOOOOOOOdOKWWWWK',
  '..KWWWSKOOOdOOOOOOOdOKWWSSK',
  '...KKTTKKOOddOOOOOOdOKKKKK.',
  '.....KKKKKKddOOOOOdOK......',
  '.........KKKKKKKKKKK.......',
];

const SLEEP_WRAP_TAIL_CLEAN: SpriteMatrix = [
  '............KKKKKKKK.......',
  '........KKKKHHLHOOOOKK.....',
  '..T...T.KHHHOOOOOOOOdOK....',
  '.KTK.KTKKHOOOOOOOOOOOdOK...',
  '.KOWKKOWKHOOOOOOOOKKKKdOK..',
  'KHOOOOOOKHOOOOOOOKOOOOdOK..',
  'KHOOOOOOOKHOOOOOdKOOOOdOK..',
  'KWWOOOOOWWKWWKOOdKOOOOddK..',
  '.KWWOEOWWKKWWWKddOOOOdddK..',
  '..KKWWWKKKWWWWWWSSdddddK...',
  '...KTTKKKKWWWWSSddddKKK....',
  '....KKKKKKKKKKKKKKKK.......',
];

const CURLED_SLEEP_BASE: SpriteMatrix = [
  '.............KKKKKKKK.....',
  '.........KKKKLHHHOOOOKK...',
  '..T...T.KHHHOOOOOOOHOdOK..',
  '.KTK.KTKKHOOOOOOOOOOOOdOK.',
  '.KOWKKOWKHOOOOOOOOKKKKKdOK',
  'KHOOOOOOKHOOOOOOOKOOOOOdOK',
  'KHOOOOOOOKHOOOOOOKOOOOOdOK',
  'KHOOOOOOOKHOOOOOdKOOOOOdOK',
  'KWWOOOOOWWKWWKOOdKOOOOddOK',
  '.KWWOEOWWKKWWWKddOOOOdddK.',
  '..KKWWWKKKWWWWWWOOdddddK..',
  '...KTTKKKWWWWWSSddddKKK...',
  '....KKKKKKKKKKKKKKKK......',
];

const CURLED_SLEEP_INHALE: SpriteMatrix = [
  '............KKKKKKKKKK....',
  '........KKKKLLHHOOOOOOKK..',
  '..T...T.KHHHOOOOOOOOHOdOK.',
  '.KTK.KTKKHOOOOOOOOOOOOdOK.',
  '.KOWKKOWKHOOOOOOOOKKKKKdOK',
  'KHOOOOOOKHOOOOOOOKOOOOOdOK',
  'KHOOOOOOOKHOOOOOOKOOOOOdOK',
  'KHOOOOOOOKHOOOOOdKOOOOOdOK',
  'KWWOOOOOWWKWWKOOdKOOOOddOK',
  '.KWWOEOWWKKWWWKddOOOOdddK.',
  '..KKWWWKKKWWWWWWOOdddddK..',
  '...KTTKKKWWWWWSSddddKKK...',
  '....KKKKKKKKKKKKKKKK......',
];

function buildSleepCurlAnimation(): FoxAnimationDefinition {
  const ox = 9;
  const turnStart = composeQuadrupedFox({
    bodyX: 16, bodyY: 17, torso: TORSO_STANDARD,
    tail: 'droop', head: 'front34', headDx: -1,
    nearHind: [18, 22, 18, 25, 18, 28], farHind: [21, 22, 21, 25, 21, 28],
    nearFront: [27, 22, 27, 25, 27, 28], farFront: [29, 22, 29, 25, 29, 28],
  });

  return {
    id: 'sleep_curl',
    category: 'sleep',
    name: 'Curled Sleep',
    badgeLabel: 'Fox: Sleeping',
    fps: 10,
    loopStartFrame: 7,
    loopEndFrame: 19,
    defaultLoopCycles: 3,
    frames: [
      composeSeatedFox({ head: 'peaceful' }),
      turnStart,
      stampBottomFrame(SLEEP_CIRCLE_REAR, 15, FOX_GROUND_ROW, []),
      stampBottomFrame(SLEEP_TURN_LEFT_LOW, 8, FOX_GROUND_ROW, []),
      stampBottomFrame(SLEEP_KNEEL_DOWN, 9, FOX_GROUND_ROW, []),
      stampBottomFrame(SLEEP_WRAP_TAIL_CLEAN, 9, FOX_GROUND_ROW, []),
      stampBottomFrame(CURLED_SLEEP_BASE, ox, FOX_GROUND_ROW, []),
      stampBottomFrame(CURLED_SLEEP_BASE, ox, FOX_GROUND_ROW, makeZzzPixels(16, 14, 'small', 0.45)),
      stampBottomFrame(CURLED_SLEEP_BASE, ox, FOX_GROUND_ROW, makeZzzPixels(17, 13, 'small', 0.72)),
      stampBottomFrame(CURLED_SLEEP_INHALE, ox, FOX_GROUND_ROW, makeZzzPixels(18, 11, 'small', 0.85)),
      stampBottomFrame(CURLED_SLEEP_INHALE, ox, FOX_GROUND_ROW, [...makeZzzPixels(19, 9, 'medium', 0.8), ...makeZzzPixels(16, 14, 'small', 0.4)]),
      stampBottomFrame(CURLED_SLEEP_INHALE, ox, FOX_GROUND_ROW, [...makeZzzPixels(20, 7, 'medium', 0.7), ...makeZzzPixels(17, 12, 'small', 0.72)]),
      stampBottomFrame(CURLED_SLEEP_BASE, ox, FOX_GROUND_ROW, [...makeZzzPixels(21, 5, 'large', 0.58), ...makeZzzPixels(18, 10, 'medium', 0.78)]),
      stampBottomFrame(CURLED_SLEEP_BASE, ox, FOX_GROUND_ROW, [...makeZzzPixels(22, 3, 'large', 0.36), ...makeZzzPixels(19, 8, 'medium', 0.72), ...makeZzzPixels(16, 14, 'small', 0.45)]),
      stampBottomFrame(CURLED_SLEEP_BASE, ox, FOX_GROUND_ROW, [...makeZzzPixels(23, 1, 'large', 0.18), ...makeZzzPixels(20, 6, 'large', 0.62), ...makeZzzPixels(17, 12, 'small', 0.75)]),
      stampBottomFrame(CURLED_SLEEP_INHALE, ox, FOX_GROUND_ROW, [...makeZzzPixels(21, 4, 'large', 0.45), ...makeZzzPixels(18, 10, 'medium', 0.78)]),
      stampBottomFrame(CURLED_SLEEP_INHALE, ox, FOX_GROUND_ROW, [...makeZzzPixels(22, 2, 'large', 0.25), ...makeZzzPixels(19, 8, 'medium', 0.68)]),
      stampBottomFrame(CURLED_SLEEP_INHALE, ox, FOX_GROUND_ROW, makeZzzPixels(20, 6, 'large', 0.52)),
      stampBottomFrame(CURLED_SLEEP_BASE, ox, FOX_GROUND_ROW, makeZzzPixels(21, 4, 'large', 0.34)),
      stampBottomFrame(CURLED_SLEEP_BASE, ox, FOX_GROUND_ROW, makeZzzPixels(22, 2, 'large', 0.18)),
    ],
  };
}

const ROLL_1_STRETCH: SpriteMatrix = [
  '.........KKKKKKKKKK...........',
  '.....KKKKHHLHOOOOOOKK....T..T.',
  '..KKKHHHOOOOOOOOOOOOdOK.KTKKTK',
  '.KWWKHOOOOOOOOOOOOOOOdOKOWKOWK',
  'KWWWdOOOOOOOWWWWWWWOOdOKOOOOOK',
  'KWSSdOOOOOOWWWWWWWWSSdOKOOOOEK',
  '.KKKKddOOOKWWWWWWWWSSOKKWWOWWK',
  '....KKddOOKKTTKKKKTTKKKWWWWKK.',
  '......KKKKKKTTK..KTTK..KKKK...',
  '............KK....KK..........',
];

const ROLL_2_SIDE: SpriteMatrix = [
  '............KK....KK..........',
  '...........KTTK..KTTK.........',
  '.......KKKKHHLHOOOOOOKK.......',
  '....KKHHLHOOOOOOOOOOOOdOK.T.T.',
  '..KKWWHOOOOOOWWWWWWWOOdOKKTKTK',
  '.KWWWdOOOOOOWWWWWWWWWWdOKOWOWK',
  'KWSSddOOOOOWWWWWWWWWWWdOKOOOOE',
  '.KKKdddOOOKWWWWWWWWWWdOKOOOWWK',
  '....KKdddOKHOOOOOOOOdOKKWWKK..',
  '......KKKKKKKKKKKKKKKKKKKK....',
];

const ROLL_3_TILT_UP: SpriteMatrix = [
  '...........KK......KK.........',
  '..........KTK.....KTK.........',
  '..........KDK..KK.KDK..KK.....',
  '.........KWWKKKTKKWWKKKTK.....',
  '.......KKWWWWWWdKWWWWWWdK.....',
  '....KKWWSSWWWWWWWWWWWWWWK..K..',
  '..KKWWWdOOKWWWWWWWWWWWWWKKKEK.',
  '.KWWWddOOKHHOOOOOOOWWWWWKOOWK.',
  'KWSSdddOOKHOOOOOOOOOOWWKOOOOK.',
  '.KKKddddOOKHOOOOOOOOdOKOOOKK..',
  '....KKKKKKKddddddddddKKOOOK...',
  '...........KKKKKKKKKKKKKKKK...',
];

const BELLY_UP_ANATOMIC: SpriteMatrix = [
  '...........KK..KK..............',
  '..........KTK.KtK....KK..KK....',
  '..........KTK.KtK...KTK..KtK...',
  '..........KDK.KDK...KTK..KtK...',
  '..........KWWKWWKK..KDK..KDK...',
  '.........KWWWWWWWWKKWWKKKKWWK..',
  '........KWWWWWWWWWWWWWWWWWWWWK.',
  '..KKKK..KSSWWWWWWWWWWWWWWWWWKK.',
  '.KWWWOOKKHOOOOOOOOOWWWWWWWWOOOK',
  'KWWWddOOKHHOOOOOOOOOOWWWWWOOOEK',
  'KWSSddOOKHOOOOOOOOOOOdOKOOOOOWK',
  '.KKKdddOOKHddddddddddKKKOOOOWK.',
  '....KKKKKKKKKKKKKKKKKKKKKKKKK..',
];

const BELLY_UP_INHALE: SpriteMatrix = [
  '..........KK...KK..............',
  '.........KTK..KtK.....KK..KK...',
  '..........KTK.KtK....KTK..KtK..',
  '..........KDK.KDK...KTK..KtK...',
  '.........KWWWKWWKK..KDK..KDK...',
  '........KWWWWWWWWWKKWWKKKKWWK..',
  '........KWWWWWWWWWWWWWWWWWWWWK.',
  '..KKKK..KSSWWWWWWWWWWWWWWWWWKK.',
  '.KWWWOOKKHOOOOOOOOOWWWWWWWWOOOK',
  'KWWWddOOKHHOOOOOOOOOOWWWWWOOOpE',
  'KWSSddOOKHOOOOOOOOOOOdOKOOOOOWK',
  '.KKKdddOOKHddddddddddKKKOOOOWK.',
  '....KKKKKKKKKKKKKKKKKKKKKKKKK..',
];

const BELLY_UP_DREAM: SpriteMatrix = [
  '...........KK...KK.............',
  '..........KTK..KtK...KK..KK....',
  '..........KTK..KtK..KTK..KtK...',
  '..........KDK..KDK...KDK.KDK...',
  '..........KWWKWWKK..KWWKKWWK...',
  '.........KWWWWWWWWWWWWWWWWWWK..',
  '........KWWWWWWWWWWWWWWWWWWWWK.',
  '..KKKK..KSSWWWWWWWWWWWWWWWWWKK.',
  '.KWWWOOKKHOOOOOOOOOWWWWWWWWOOOK',
  'KWWWddOOKHHOOOOOOOOOOWWWWWOOOpE',
  'KWSSddOOKHOOOOOOOOOOOdOKOOOOOWK',
  '.KKKdddOOKHddddddddddKKKOOOOWK.',
  '....KKKKKKKKKKKKKKKKKKKKKKKKK..',
];

function buildSleepBellyAnimation(): FoxAnimationDefinition {
  const ox = 6;
  return {
    id: 'sleep_belly',
    category: 'sleep',
    name: 'Belly-Up Sleep',
    badgeLabel: 'Fox: Belly Nap',
    fps: 10,
    loopStartFrame: 7,
    loopEndFrame: 19,
    defaultLoopCycles: 3,
    frames: [
      stampBottomFrame(CURLED_SLEEP_BASE, 9, FOX_GROUND_ROW, []),
      stampBottomFrame(ROLL_1_STRETCH, 7, FOX_GROUND_ROW, []),
      stampBottomFrame(ROLL_2_SIDE, 7, FOX_GROUND_ROW, []),
      stampBottomFrame(ROLL_3_TILT_UP, 6, FOX_GROUND_ROW, []),
      stampBottomFrame(ROLL_3_TILT_UP, 6, FOX_GROUND_ROW, [{ c: 15, r: 27, color: '#e0f2fe', a: 0.6 }]),
      stampBottomFrame(BELLY_UP_DREAM, ox, FOX_GROUND_ROW, []),
      stampBottomFrame(BELLY_UP_ANATOMIC, ox, FOX_GROUND_ROW, []),
      stampBottomFrame(BELLY_UP_ANATOMIC, ox, FOX_GROUND_ROW, makeZzzPixels(30, 14, 'small', 0.45)),
      stampBottomFrame(BELLY_UP_ANATOMIC, ox, FOX_GROUND_ROW, makeZzzPixels(31, 13, 'small', 0.72)),
      stampBottomFrame(BELLY_UP_INHALE, ox, FOX_GROUND_ROW, makeZzzPixels(32, 11, 'small', 0.85)),
      stampBottomFrame(BELLY_UP_INHALE, ox, FOX_GROUND_ROW, [...makeZzzPixels(33, 9, 'medium', 0.8), ...makeZzzPixels(30, 14, 'small', 0.4)]),
      stampBottomFrame(BELLY_UP_DREAM, ox, FOX_GROUND_ROW, [...makeZzzPixels(34, 7, 'medium', 0.72), ...makeZzzPixels(31, 12, 'small', 0.72)]),
      stampBottomFrame(BELLY_UP_DREAM, ox, FOX_GROUND_ROW, [...makeZzzPixels(35, 5, 'large', 0.58), ...makeZzzPixels(32, 10, 'medium', 0.78)]),
      stampBottomFrame(BELLY_UP_ANATOMIC, ox, FOX_GROUND_ROW, [...makeZzzPixels(36, 3, 'large', 0.36), ...makeZzzPixels(33, 8, 'medium', 0.72), ...makeZzzPixels(30, 14, 'small', 0.45)]),
      stampBottomFrame(BELLY_UP_ANATOMIC, ox, FOX_GROUND_ROW, [...makeZzzPixels(37, 1, 'large', 0.18), ...makeZzzPixels(34, 6, 'large', 0.62), ...makeZzzPixels(31, 12, 'small', 0.75)]),
      stampBottomFrame(BELLY_UP_INHALE, ox, FOX_GROUND_ROW, [...makeZzzPixels(35, 4, 'large', 0.45), ...makeZzzPixels(32, 10, 'medium', 0.78)]),
      stampBottomFrame(BELLY_UP_INHALE, ox, FOX_GROUND_ROW, [...makeZzzPixels(36, 2, 'large', 0.25), ...makeZzzPixels(33, 8, 'medium', 0.68)]),
      stampBottomFrame(BELLY_UP_DREAM, ox, FOX_GROUND_ROW, makeZzzPixels(34, 6, 'large', 0.52)),
      stampBottomFrame(BELLY_UP_ANATOMIC, ox, FOX_GROUND_ROW, makeZzzPixels(35, 4, 'large', 0.34)),
      stampBottomFrame(BELLY_UP_ANATOMIC, ox, FOX_GROUND_ROW, makeZzzPixels(36, 2, 'large', 0.18)),
    ],
  };
}

const BIPED_CROUCH_HOP: SpriteMatrix = [
  '........KHOOWWK....',
  '.......KHOOWWWKK...',
  '......KHHOOWWWWTKK.',
  '......KHOOWWWWWTTK.',
  '.....KHHOOWWWWSKK..',
  '.....KHOOOOWWWK....',
  '....KHHOOOOWWWK....',
  '..KKHOOOOOOWWSK....',
  '.KWWddOOKHOOdOK....',
  'KWWWddOKTTKKTTK....',
  'KWSSddK.KTK.KTK....',
  '.KKKKK..KKT.KKT....',
];

const BIPED_JUMP_AIR: SpriteMatrix = [
  '........KHOOWWKK...',
  '.......KHOOWWWWTKK.',
  '......KHHOOWWWWTTK.',
  '......KHOOWWWWSKK..',
  '.....KHHOOWWWWK....',
  '.....KHOOOOWWWK....',
  '....KHHOOOOWWWK....',
  '...KHOOOOOOWWSK....',
  '..KHOOOHOOOdOK.....',
  '.KWWddOOKHOOdOK....',
  'KWWWddOKTTKTTK.....',
  'KWSSddK.KTKKTK.....',
  '.KKKKK..KTKKTK.....',
  '........KK..KK.....',
];

function buildStandHindAnimation(): FoxAnimationDefinition {
  return {
    id: 'stand_hind',
    category: 'play',
    name: 'Standing on Hind Legs + Hop',
    badgeLabel: 'Fox: Hind Hop',
    fps: 10,
    frames: [
      makeApprovedStandFrame(),
      composeBipedFox({ body: REAR_MID_BODY, head: 'alert', bx: 13, headDx: 8, headDy: -7 }),
      composeBipedFox({ body: BIPED_BODY_A, head: 'alert' }),
      composeBipedFox({ body: BIPED_BODY_B, head: 'happyGrin' }),
      composeBipedFox({ body: BIPED_BODY_B, head: 'earTwitch' }),
      composeBipedFox({ body: BIPED_CROUCH_HOP, head: 'happyGrin' }),
      composeBipedFox({ body: BIPED_JUMP_AIR, head: 'happyGrin', liftY: 2, fx: [{ c: 21, r: 28, color: '#ffffff', a: 0.9, w: 2, h: 1 }, { c: 25, r: 27, color: '#e0f2fe', a: 0.7 }] }),
      composeBipedFox({ body: BIPED_JUMP_AIR, head: 'happyGrin', liftY: 4, fx: [{ c: 22, r: 27, color: '#bae6fd', a: 0.45 }] }),
      composeBipedFox({ body: BIPED_JUMP_AIR, head: 'happyGrin', liftY: 2 }),
      composeBipedFox({ body: BIPED_CROUCH_HOP, head: 'happyGrin', liftY: 0, fx: [{ c: 20, r: 28, color: '#ffffff', a: 0.9 }, { c: 26, r: 28, color: '#e0f2fe', a: 0.85 }] }),
      composeBipedFox({ body: BIPED_BODY_B, head: 'happyGrin' }),
      composeBipedFox({ body: BIPED_BODY_A, head: 'alert' }),
      composeBipedFox({ body: BIPED_BODY_A, head: 'earTwitch' }),
      composeBipedFox({ body: REAR_MID_BODY, head: 'alert', bx: 13, headDx: 8, headDy: -7 }),
      makeApprovedStandFrame(),
      makeApprovedStandFrame(),
    ],
  };
}

const CIRCLE_FRONT_TOWARD: SpriteMatrix = [
  '...T..........T...',
  '..KTK........KTK..',
  '..KOWKKKKKKKKOWK..',
  '.KHOOOOOOOOOOOOOK.',
  '.KHOOGEOOOOGEOOOK.',
  'KWWOHOOOOOOOHOOWWK',
  '.KWWWSOOOEWOOOSWWK',
  '..KSSWWWWWWWWWWSSK',
  '...KHOOWWWWWWWOHK.',
  '...KHOOWWWWWWWOHK.',
  '...KHOOWWWWWWWOHK.',
  '...KOOOWWWWWWSOOK.',
  '...KOOdKWWWWKdOOK.',
  '..KTTdK.KKKK.KdTTK',
  '..KTTK........KTTK',
  '.KTTK..........KTK',
  '.KKT............KK',
];

const CIRCLE_FAR_LEFT: SpriteMatrix = [
  '..T...T....................',
  '.KTK.KTK...................',
  '.KOWKKOWK..................',
  'KOOOOOOHK..................',
  'EOOOGEOOHK.................',
  'WWOOOWWOOHKKKKKKKK.........',
  '.KKWWWWWOOHHOHOHHKK....KKK.',
  '...KWWWWOOOOOOOOOOHK.KKWWWK',
  '....KWWOOOOOOOOOOOdOKKWWWWK',
  '.....KOOdWWWWdOOOOdOKWWSSK.',
  '....KTTK.KKKKKKddOOKKKKK...',
  '...KTTK...KtK..KTTK..KtK...',
  '..KTTK....KtK...KTTK..KtK..',
  '..KKT.....KKt....KKT..KKt..',
];

function flipAnimationFrame(frameObj: FoxAnimationFrame): FoxAnimationFrame {
  const g = new SpriteGrid();
  for (let r = 0; r < FOX_CANVAS_HEIGHT; r++) {
    const row = frameObj.sprite[r]!;
    for (let c = 0; c < FOX_CANVAS_WIDTH; c++) {
      const ch = row[FOX_CANVAS_WIDTH - 1 - c]!;
      if (ch !== '.') g.set(c, r, ch);
    }
  }
  return { sprite: g.toMatrix(), fx: frameObj.fx, label: frameObj.label };
}

function buildRunCirclesFrames(): FoxAnimationFrame[] {
  const stampCentered = (mat: SpriteMatrix, cx: number, bottomRow: number, fx: readonly FoxFxPixel[]): FoxAnimationFrame => {
    const w = mat[0]?.length ?? 0;
    return stampBottomFrame(mat, Math.round(cx - w / 2), bottomRow, fx);
  };

  const boundRight = composeQuadrupedFox({
    bodyX: 16, bodyY: 16, torso: TORSO_STANDARD,
    tail: 'stream', tailDx: -2, head: 'happyGrin', headDy: -1,
    nearHind: [18, 21, 15, 24, 13, 27], farHind: [21, 21, 18, 24, 16, 26],
    nearFront: [27, 21, 30, 24, 33, 26], farFront: [29, 21, 32, 24, 34, 27],
    fx: [{ c: 12, r: 27, color: '#ffffff', a: 0.85 }, { c: 10, r: 26, color: '#e0f2fe', a: 0.6 }],
  });

  const bankRightBack = composeQuadrupedFox({
    bodyX: 19, bodyY: 16, torso: TORSO_STANDARD,
    tail: 'highUp', tailDx: 1, tailDy: -6, head: 'alert', headDx: -2, headDy: -1,
    nearHind: [21, 21, 19, 24, 18, 27], farHind: [24, 21, 23, 24, 22, 26],
    nearFront: [29, 21, 31, 24, 32, 26], farFront: [31, 21, 33, 24, 33, 27],
    fx: [{ c: 17, r: 27, color: '#e0f2fe', a: 0.75 }],
  });

  const boundLeft = flipAnimationFrame(
    composeQuadrupedFox({
      bodyX: 17, bodyY: 16, torso: TORSO_STANDARD,
      tail: 'stream', tailDx: -2, head: 'happyGrin', headDy: -1,
      nearHind: [19, 21, 16, 24, 14, 27], farHind: [22, 21, 19, 24, 17, 26],
      nearFront: [28, 21, 31, 24, 34, 26], farFront: [30, 21, 33, 24, 35, 27],
      fx: [{ c: 32, r: 27, color: '#ffffff', a: 0.85 }, { c: 34, r: 26, color: '#e0f2fe', a: 0.6 }],
    }),
  );

  const bankFrontLeft = flipAnimationFrame(
    composeQuadrupedFox({
      bodyX: 18, bodyY: 17, torso: TORSO_STANDARD,
      tail: 'highUp', tailDx: 1, tailDy: -6, head: 'front34', headDx: -1,
      nearHind: [20, 22, 18, 25, 17, 28], farHind: [23, 22, 22, 25, 21, 27],
      nearFront: [28, 22, 30, 25, 31, 28], farFront: [30, 22, 32, 25, 32, 27],
      fx: [{ c: 28, r: 28, color: '#e0f2fe', a: 0.75 }],
    }),
  );

  const bankFrontRight = composeQuadrupedFox({
    bodyX: 15, bodyY: 17, torso: TORSO_STANDARD,
    tail: 'highUp', tailDx: 1, tailDy: -6, head: 'front34',
    nearHind: [17, 22, 16, 25, 15, 28], farHind: [20, 22, 19, 25, 18, 27],
    nearFront: [26, 22, 28, 25, 29, 28], farFront: [28, 22, 30, 25, 30, 27],
    fx: [{ c: 14, r: 28, color: '#ffffff', a: 0.8 }],
  });

  return [
    boundRight,
    bankRightBack,
    stampCentered(SLEEP_CIRCLE_REAR, 26, 26, [{ c: 25, r: 26, color: '#ffffff', a: 0.8 }]),
    stampCentered(CIRCLE_FAR_LEFT, 21, 26, [{ c: 31, r: 25, color: '#e0f2fe', a: 0.7 }]),
    boundLeft,
    bankFrontLeft,
    stampCentered(CIRCLE_FRONT_TOWARD, 20, 28, [{ c: 15, r: 28, color: '#ffffff', a: 0.85 }, { c: 25, r: 28, color: '#e0f2fe', a: 0.7 }]),
    bankFrontRight,
  ];
}

function buildRunCirclesAnimation(): FoxAnimationDefinition {
  return {
    id: 'run_circles',
    category: 'play',
    name: 'Running in Circles',
    badgeLabel: 'Fox: Zoomies',
    fps: 10,
    defaultLoopCycles: 2,
    frames: buildRunCirclesFrames(),
  };
}

function buildPlayBowAnimation(): FoxAnimationDefinition {
  const TORSO_PLAY_BOW: SpriteMatrix = [
    '.KKKKKK............',
    'KHHHLHOKK..........',
    'KHHOHOOOOKK........',
    'KHOOOHOOOOOKK......',
    '.KHOOdOOOOOOOKK....',
    '..KOOdOOOOOOOWWK...',
    '...KKdOOOdWWWWWWK..',
    '.....KKdOKKKKKWWSK.',
  ];

  const makeBowFrame = (
    tailKey: TailKey,
    tailDx: number,
    tailDy: number,
    bounceY: number,
    headKey: HeadKey,
    fx: readonly FoxFxPixel[] = [],
  ): FoxAnimationFrame => {
    const g = new SpriteGrid();
    const bx = 14;
    const by = 15 + bounceY;
    stampOutlinedLeg(g, [bx + 6, by + 6, bx + 5, by + 9, bx + 4, FOX_GROUND_ROW], { far: true });
    stampOutlinedLeg(g, [bx + 13, by + 8, bx + 14, FOX_GROUND_ROW, bx + 18, FOX_GROUND_ROW], { far: true, upperRatio: 0.25 });
    g.stamp(TAIL_MODULES[tailKey], bx - 4 + tailDx, by - 7 + tailDy);
    g.stamp(TORSO_PLAY_BOW, bx, by);
    stampOutlinedLeg(g, [bx + 3, by + 5, bx + 2, by + 9, bx + 1, FOX_GROUND_ROW], { far: false, hipBlendRows: 2 });
    stampOutlinedLeg(g, [bx + 11, by + 8, bx + 12, FOX_GROUND_ROW, bx + 16, FOX_GROUND_ROW], { far: false, upperRatio: 0.28, hipBlendRows: 1 });
    g.stamp(HEAD_MODULES[headKey], bx + 13, by + 1);
    g.set(bx + 17, by + 9, 'W');
    g.set(bx + 18, by + 9, 'W');
    return { sprite: g.toMatrix(), fx };
  };

  return {
    id: 'play_bow',
    category: 'play',
    name: 'Play Bow',
    badgeLabel: 'Fox: Play Bow',
    fps: 10,
    loopStartFrame: 2,
    loopEndFrame: 7,
    defaultLoopCycles: 2,
    frames: [
      makeApprovedStandFrame(),
      makeBowFrame('highUp', 0, 1, 0, 'happyGrin'),
      makeBowFrame('lashWhip', 2, 0, 1, 'happyGrin', [{ c: 32, r: 28, color: '#ffffff', a: 0.75 }]),
      makeBowFrame('highUp', -2, 1, 0, 'happyGrin'),
      makeBowFrame('lashWhip', 2, 0, 1, 'happyGrin', [{ c: 33, r: 27, color: '#e0f2fe', a: 0.7 }]),
      makeBowFrame('highUp', -2, 1, 0, 'earTwitch'),
      makeBowFrame('lashWhip', 2, 0, 1, 'happyGrin'),
      makeBowFrame('highUp', -1, 1, 0, 'happyGrin'),
      makeApprovedStandFrame(),
      makeApprovedStandFrame(),
    ],
  };
}

function buildJumpAnimation(): FoxAnimationDefinition {
  return {
    id: 'jump',
    category: 'play',
    name: 'Playful Jump',
    badgeLabel: 'Fox: Jumping',
    fps: 10,
    frames: [
      composeQuadrupedFox({
        bodyX: 15, bodyY: 19, torso: TORSO_STANDARD, tail: 'droop', head: 'focused', headDy: 1,
        nearHind: [17, 24, 15, 26, 17, 28], farHind: [20, 24, 19, 26, 20, 28],
        nearFront: [26, 24, 27, 26, 26, 28], farFront: [29, 24, 30, 26, 29, 28],
      }),
      composeQuadrupedFox({
        bodyX: 15, bodyY: 14, torso: TORSO_STANDARD, tail: 'droop', tailDx: -1, tailDy: 2, head: 'happyGrin', headDy: -1,
        nearHind: [17, 20, 15, 24, 13, 28], farHind: [20, 20, 18, 24, 16, 28],
        nearFront: [26, 19, 30, 20, 33, 21], farFront: [29, 19, 32, 21, 35, 22],
        fx: [{ c: 12, r: 27, color: '#ffffff', a: 0.95, w: 2, h: 1 }, { c: 15, r: 26, color: '#e0f2fe', a: 0.75 }],
      }),
      composeQuadrupedFox({
        bodyX: 16, bodyY: 11, torso: TORSO_STANDARD, tail: 'stream', tailDx: -2, tailDy: 2, head: 'happyGrin',
        nearHind: [18, 17, 15, 20, 13, 23], farHind: [21, 17, 18, 20, 16, 22],
        nearFront: [27, 16, 31, 18, 34, 19], farFront: [29, 16, 33, 18, 36, 20],
        fx: [{ c: 13, r: 26, color: '#bae6fd', a: 0.45 }],
      }),
      composeQuadrupedFox({
        bodyX: 16, bodyY: 9, torso: TORSO_STANDARD, tail: 'stream', tailDx: -3, tailDy: 1, head: 'alert',
        nearHind: [18, 15, 14, 17, 11, 19], farHind: [21, 15, 17, 17, 14, 18],
        nearFront: [27, 15, 31, 17, 34, 19], farFront: [29, 15, 33, 17, 36, 20],
      }),
      composeQuadrupedFox({
        bodyX: 16, bodyY: 12, torso: TORSO_STANDARD, tail: 'lashMid', tailDx: -1, tailDy: -3, head: 'alert', headDy: 1,
        nearHind: [18, 18, 15, 20, 13, 21], farHind: [21, 18, 18, 20, 16, 20],
        nearFront: [27, 18, 30, 22, 32, 26], farFront: [29, 18, 32, 22, 34, 25],
      }),
      composeQuadrupedFox({
        bodyX: 16, bodyY: 16, torso: TORSO_STANDARD, tail: 'highUp', tailDx: 1, tailDy: -6, head: 'alert', headDy: 1,
        nearHind: [18, 22, 16, 25, 15, 27], farHind: [21, 22, 19, 25, 18, 28],
        nearFront: [27, 22, 29, 25, 30, 28], farFront: [29, 22, 31, 25, 32, 28],
        fx: [{ c: 31, r: 27, color: '#ffffff', a: 0.95, w: 2, h: 1 }, { c: 28, r: 26, color: '#e0f2fe', a: 0.8 }, { c: 34, r: 26, color: '#ffffff', a: 0.7 }],
      }),
      composeQuadrupedFox({
        bodyX: 15, bodyY: 19, torso: TORSO_STANDARD, tail: 'droopUp', tailDy: -1, head: 'alert', headDy: 1,
        nearHind: [17, 24, 16, 26, 17, 28], farHind: [20, 24, 19, 26, 20, 28],
        nearFront: [26, 24, 27, 26, 27, 28], farFront: [29, 24, 30, 26, 30, 28],
        fx: [{ c: 32, r: 26, color: '#bae6fd', a: 0.45 }],
      }),
      makeApprovedStandFrame(),
    ],
  };
}

function buildSprintAnimation(): FoxAnimationDefinition {
  const gallopPhases: readonly {
    y: number;
    headDx: number;
    headDy: number;
    tail: TailKey;
    tailDx: number;
    tailDy: number;
    nh: LegTuple;
    fh: LegTuple;
    nf: LegTuple;
    ff: LegTuple;
    fx: readonly FoxFxPixel[];
  }[] = [
    { y: 15, headDx: 2, headDy: 0, tail: 'stream', tailDx: -3, tailDy: 0, nh: [17, 20, 12, 22, 8, 24], fh: [20, 20, 15, 23, 11, 25], nf: [28, 20, 33, 22, 37, 24], ff: [30, 20, 35, 23, 38, 26], fx: [{ c: 8, r: 27, color: '#e0f2fe', a: 0.55 }] },
    { y: 16, headDx: 2, headDy: 1, tail: 'stream', tailDx: -3, tailDy: 0, nh: [17, 21, 14, 24, 11, 26], fh: [20, 21, 17, 24, 15, 26], nf: [28, 21, 32, 24, 35, 28], ff: [30, 21, 33, 24, 34, 27], fx: [{ c: 35, r: 27, color: '#ffffff', a: 0.9 }] },
    { y: 17, headDx: 1, headDy: 1, tail: 'droopUp', tailDx: -1, tailDy: -1, nh: [17, 22, 19, 25, 22, 26], fh: [20, 22, 22, 25, 24, 25], nf: [28, 22, 28, 25, 28, 28], ff: [30, 22, 29, 25, 27, 27], fx: [{ c: 30, r: 27, color: '#e0f2fe', a: 0.75 }] },
    { y: 15, headDx: 1, headDy: 0, tail: 'stream', tailDx: -2, tailDy: 1, nh: [17, 20, 21, 23, 25, 24], fh: [20, 20, 23, 23, 26, 25], nf: [28, 20, 25, 23, 22, 25], ff: [30, 20, 27, 23, 24, 26], fx: [{ c: 23, r: 27, color: '#bae6fd', a: 0.5 }] },
    { y: 17, headDx: 1, headDy: 1, tail: 'stream', tailDx: -3, tailDy: 0, nh: [17, 22, 21, 25, 24, 28], fh: [20, 22, 22, 25, 25, 27], nf: [28, 22, 26, 25, 25, 26], ff: [30, 22, 29, 25, 29, 26], fx: [{ c: 23, r: 27, color: '#ffffff', a: 0.9 }] },
    { y: 16, headDx: 2, headDy: 0, tail: 'stream', tailDx: -3, tailDy: 0, nh: [17, 21, 16, 25, 15, 28], fh: [20, 21, 19, 25, 18, 28], nf: [28, 21, 31, 24, 34, 25], ff: [30, 21, 33, 24, 36, 26], fx: [{ c: 14, r: 27, color: '#ffffff', a: 0.95, w: 2, h: 1 }, { c: 11, r: 26, color: '#e0f2fe', a: 0.75 }] },
    { y: 15, headDx: 2, headDy: 0, tail: 'stream', tailDx: -3, tailDy: 0, nh: [17, 20, 14, 24, 11, 27], fh: [20, 20, 16, 24, 13, 28], nf: [28, 20, 32, 22, 36, 24], ff: [30, 20, 34, 23, 37, 25], fx: [{ c: 11, r: 27, color: '#ffffff', a: 0.95, w: 2, h: 1 }, { c: 8, r: 25, color: '#e0f2fe', a: 0.8 }, { c: 6, r: 24, color: '#bae6fd', a: 0.55 }] },
    { y: 14, headDx: 2, headDy: 0, tail: 'stream', tailDx: -3, tailDy: 0, nh: [17, 19, 13, 22, 9, 24], fh: [20, 19, 15, 22, 12, 25], nf: [28, 19, 32, 21, 36, 23], ff: [30, 19, 34, 22, 38, 24], fx: [{ c: 9, r: 26, color: '#e0f2fe', a: 0.55 }] },
  ];

  return {
    id: 'sprint',
    category: 'play',
    name: 'Full-Speed Sprint',
    badgeLabel: 'Fox: Sprinting',
    fps: 14,
    frames: gallopPhases.map((p) =>
      composeQuadrupedFox({
        bodyX: 15, bodyY: p.y, torso: TORSO_SPRINT,
        tail: p.tail, tailDx: p.tailDx, tailDy: p.tailDy,
        head: 'focused', headDx: p.headDx, headDy: p.headDy,
        nearHind: p.nh, farHind: p.fh, nearFront: p.nf, farFront: p.ff,
        fx: p.fx,
      }),
    ),
  };
}

// --- EASTER EGGS (17 - 23) ---

const WOODEN_CHAIR_CLEAN: SpriteMatrix = [
  'KKK........',
  'KBK........',
  'KbK........',
  'KBBK.......',
  'KbK........',
  'KBK........',
  'KbK........',
  'KBBBBBBBBKK',
  'KbbbbbbbbmK',
  'KKmKKKKKmKK',
  '.KbK...KbK.',
  '.KmK...KmK.',
  '.KbK...KbK.',
  '.KKK...KKK.',
];

const NEWSPAPER_FOLDED: SpriteMatrix = ['KKKKK', 'KNNNK', 'KNuuK', 'KNnnK', 'KKKKK'];
const NEWSPAPER_HALF: SpriteMatrix = ['.KKKKK.', 'KNNNNNK', 'KNuuuNK', 'KNNNNNK', 'KNnnNuK', '.KKKKK.'];
const NEWSPAPER_OPEN: SpriteMatrix = ['.KKKKKKK.', 'KNNNNNNNK', 'KNuuuunNK', 'KNNNNNNNK', 'KNuuNuuNK', 'KNnnNnnNK', 'KNuuNuuNK', '.KKKKKKK.'];
const NEWSPAPER_TILT: SpriteMatrix = ['..KKKKKKK', '.KNNNNNNK', '.KNuuuunK', 'KNNNNNNNK', 'KNuuNuuNK', 'KNnnNnnNK', 'KNNNNNNNK', '.KKKKKKK.'];
const COCOA_MUG: SpriteMatrix = ['KCCWK.', 'KRRRK.', 'KRcRKK', 'KRcR.K', 'KKKKK.'];

function buildEggNewspaperAnimation(): FoxAnimationDefinition {
  const CHAIR_FOX_TORSO: SpriteMatrix = [
    '..KHOOWWK..',
    '.KHHLOOWWK.',
    '.KHHOOWWWK.',
    '.KHOOOOWWK.',
    '.KHOOOOWWK.',
    '.KHOOOOWSK.',
    '.KHOOdOOOK.',
    '..KKddOOTKK',
    '.......KTKK',
    '.......KTK.',
    '.......KKTK',
  ];

  const makeChairFox = (opts: {
    sitOffsetY?: number;
    paper?: 'none' | 'folded' | 'half' | 'open' | 'tilt';
    cigar?: boolean;
    emberBright?: boolean;
    headKey?: HeadKey;
    fx?: readonly FoxFxPixel[];
  }): FoxAnimationFrame => {
    const chairX = 14;
    const sitOffsetY = opts.sitOffsetY ?? 0;
    const paper = opts.paper ?? 'none';
    const g = new SpriteGrid();

    g.stamp(TAIL_MODULES.droop, chairX - 8, 19 + sitOffsetY);
    g.stamp(WOODEN_CHAIR_CLEAN, chairX, FOX_GROUND_ROW - WOODEN_CHAIR_CLEAN.length + 1);
    g.stamp(CHAIR_FOX_TORSO, chairX + 2, 16 + sitOffsetY);

    const hx = chairX + 3;
    const hy = 8 + sitOffsetY;
    g.stamp(HEAD_MODULES[opts.headKey ?? 'alert'], hx, hy);
    g.set(hx + 4, hy + 8, 'W');
    g.set(hx + 5, hy + 8, 'W');

    if (paper === 'folded') {
      g.stamp(NEWSPAPER_FOLDED, chairX + 12, 19 + sitOffsetY);
      g.set(chairX + 11, 21 + sitOffsetY, 'T');
      g.set(chairX + 12, 21 + sitOffsetY, 'T');
    } else if (paper === 'half') {
      g.stamp(NEWSPAPER_HALF, chairX + 12, 18 + sitOffsetY);
      g.set(chairX + 11, 20 + sitOffsetY, 'T');
      g.set(chairX + 12, 20 + sitOffsetY, 'T');
      g.set(chairX + 19, 20 + sitOffsetY, 'T');
    } else if (paper === 'open') {
      g.stamp(NEWSPAPER_OPEN, chairX + 13, 17 + sitOffsetY);
      g.set(chairX + 12, 20 + sitOffsetY, 'K');
      g.set(chairX + 13, 20 + sitOffsetY, 'T');
      g.set(chairX + 14, 20 + sitOffsetY, 'T');
      g.set(chairX + 21, 20 + sitOffsetY, 'T');
      g.set(chairX + 22, 20 + sitOffsetY, 'K');
    } else if (paper === 'tilt') {
      g.stamp(NEWSPAPER_TILT, chairX + 13, 17 + sitOffsetY);
      g.set(chairX + 12, 20 + sitOffsetY, 'K');
      g.set(chairX + 13, 20 + sitOffsetY, 'T');
      g.set(chairX + 21, 19 + sitOffsetY, 'T');
    } else {
      g.set(chairX + 11, 20 + sitOffsetY, 'T');
      g.set(chairX + 12, 20 + sitOffsetY, 'T');
      g.set(chairX + 13, 20 + sitOffsetY, 'K');
    }

    if (opts.cigar) {
      g.set(hx + 10, hy + 7, 'b');
      g.set(hx + 11, hy + 7, 'B');
      g.set(hx + 12, hy + 7, 'b');
      g.set(hx + 13, hy + 7, 'B');
      g.set(hx + 14, hy + 7, opts.emberBright ? 'y' : 'r');
      g.set(hx + 11, hy + 8, 'K');
      g.set(hx + 12, hy + 8, 'K');
      g.set(hx + 13, hy + 8, 'K');
    }

    return { sprite: g.toMatrix(), fx: opts.fx ?? [] };
  };

  const pullChairFrame = (chairX: number, body: SpriteMatrix): FoxAnimationFrame => {
    const g = new SpriteGrid();
    g.stamp(WOODEN_CHAIR_CLEAN, chairX, FOX_GROUND_ROW - WOODEN_CHAIR_CLEAN.length + 1);
    const biped = composeBipedFox({ body, head: 'alert', bx: 17 });
    g.stamp(biped.sprite, 0, 0);
    return { sprite: g.toMatrix(), fx: [] };
  };

  return {
    id: 'egg_newspaper',
    category: 'easter',
    name: 'Chair, Newspaper & Cigar',
    badgeLabel: 'Fox: News & Cigar',
    fps: 10,
    loopStartFrame: 14,
    loopEndFrame: 21,
    defaultLoopCycles: 3,
    frames: [
      makeApprovedStandFrame(),
      composeBipedFox({ body: REAR_MID_BODY, head: 'alert', bx: 15, headDx: 8, headDy: -7 }),
      composeBipedFox({ body: BIPED_BODY_A, head: 'alert', bx: 17 }),
      pullChairFrame(6, BIPED_BODY_A),
      pullChairFrame(9, BIPED_BODY_B),
      pullChairFrame(12, BIPED_BODY_A),
      pullChairFrame(14, BIPED_BODY_A),
      makeChairFox({ sitOffsetY: -2, paper: 'none' }),
      makeChairFox({ sitOffsetY: 0, paper: 'none' }),
      makeChairFox({ paper: 'folded' }),
      makeChairFox({ paper: 'half' }),
      makeChairFox({ paper: 'open' }),
      makeChairFox({ paper: 'open' }),
      makeChairFox({ paper: 'open', cigar: true, emberBright: true, fx: [{ c: 32, r: 14, color: '#fde047', a: 0.9 }] }),
      makeChairFox({ paper: 'open', cigar: true, emberBright: true, fx: [{ c: 32, r: 14, color: '#f1f5f9', a: 0.85, windDrift: true }] }),
      makeChairFox({ paper: 'open', cigar: true, emberBright: true, fx: [{ c: 32, r: 13, color: '#f1f5f9', a: 0.8, windDrift: true }, { c: 33, r: 12, color: '#e2e8f0', a: 0.65, windDrift: true }] }),
      makeChairFox({ paper: 'open', cigar: true, emberBright: false, fx: [{ c: 33, r: 11, color: '#e2e8f0', a: 0.68, w: 2, h: 1, windDrift: true }, { c: 32, r: 10, color: '#cbd5e1', a: 0.55, windDrift: true }] }),
      makeChairFox({ paper: 'open', cigar: true, emberBright: false, headKey: 'peaceful', fx: [{ c: 32, r: 10, color: '#e2e8f0', a: 0.58, w: 2, h: 1, windDrift: true }, { c: 33, r: 8, color: '#cbd5e1', a: 0.45, w: 2, h: 1, windDrift: true }, { c: 32, r: 7, color: '#94a3b8', a: 0.3, windDrift: true }] }),
      makeChairFox({ paper: 'tilt', cigar: true, emberBright: false, headKey: 'alert', fx: [{ c: 33, r: 8, color: '#cbd5e1', a: 0.45, w: 2, h: 1, windDrift: true }, { c: 34, r: 6, color: '#94a3b8', a: 0.28, windDrift: true }] }),
      makeChairFox({ paper: 'open', cigar: true, emberBright: true, fx: [{ c: 34, r: 6, color: '#94a3b8', a: 0.2, windDrift: true }, { c: 32, r: 14, color: '#f1f5f9', a: 0.85, windDrift: true }] }),
      makeChairFox({ paper: 'open', cigar: true, emberBright: true, fx: [{ c: 32, r: 13, color: '#f1f5f9', a: 0.8, windDrift: true }, { c: 33, r: 11, color: '#e2e8f0', a: 0.65, w: 2, h: 1, windDrift: true }] }),
      makeChairFox({ paper: 'open', cigar: true, emberBright: false, fx: [{ c: 33, r: 10, color: '#cbd5e1', a: 0.55, w: 2, h: 1, windDrift: true }, { c: 32, r: 8, color: '#94a3b8', a: 0.38, windDrift: true }] }),
      makeChairFox({ paper: 'half', cigar: false, fx: [{ c: 33, r: 8, color: '#94a3b8', a: 0.3, windDrift: true }] }),
      makeChairFox({ paper: 'folded', cigar: false, fx: [{ c: 34, r: 6, color: '#94a3b8', a: 0.18, windDrift: true }] }),
      makeChairFox({ sitOffsetY: -2, paper: 'none' }),
      pullChairFrame(12, BIPED_BODY_A),
      pullChairFrame(8, BIPED_BODY_A),
      composeBipedFox({ body: REAR_MID_BODY, head: 'alert', bx: 15, headDx: 8, headDy: -7 }),
    ],
  };
}

function buildEggSnowDiveAnimation(): FoxAnimationDefinition {
  const FOX_PLUNGE: SpriteMatrix = [
    '....KKK.......',
    '...KWWWK......',
    '..KWWWSOK.....',
    '...KHOOOOK....',
    '....KHOOdOK...',
    '....KTTKHOdK..',
    '.....KTKHOOdK.',
    '......KHHLOdK.',
    '......KHOOOdK.',
    '.......KHOOWK.',
    '......KHOOWWK.',
    '.....KTTKOWWWK',
    '......KTKOOOWK',
    '.......KKOOGEK',
    '........KOOOOE',
    '........KTKOWK',
    '.........T..K.',
  ];
  const STUCK_KICK_A: SpriteMatrix = [
    '......KK........',
    '.....KWWK.......',
    '....KWWWWK......',
    '....KWWWSOK.....',
    '.....KHOOOOK....',
    '.....KHOOOdK....',
    '.KK...KHOOdK..KK',
    'KTTK..KOOOdKKTTK',
    '.KTTKKHHLOOdKTK.',
    '..KTTKHOOOOdTK..',
    '...KDKHOOOOdK...',
    '...KKHOOOOOdK...',
    '...KKKKKKKKKK...',
  ];
  const STUCK_KICK_B: SpriteMatrix = [
    '.......KK.......',
    '......KWWK......',
    '.....KWWWWK.....',
    '.....KWWWSOK....',
    '......KHOOOOK...',
    '..KK..KHOOOdK...',
    '.KTTK..KHOOdK...',
    '..KTTK.KOOOdKKK.',
    '...KTTKHHLOdKTTK',
    '...KDKHOOOOdKTK.',
    '....KKHOOOOdKK..',
    '...KKHOOOOOdK...',
    '...KKKKKKKKKK...',
  ];
  const STUCK_KICK_C: SpriteMatrix = [
    '.....KK.........',
    '....KWWK........',
    '....KWWWWK......',
    '....KWWWSOK.....',
    '.....KHOOOOK....',
    '.....KHOOOdK.KK.',
    '.KK...KHOOdKKTTK',
    'KTTK..KOOOdKKTK.',
    '.KTTKKHHLOOdTK..',
    '..KDKHOOOOOdK...',
    '...KKHOOOOOdK...',
    '...KKHOOOOOdK...',
    '...KKKKKKKKKK...',
  ];

  return {
    id: 'egg_snow_dive',
    category: 'easter',
    name: 'Snow-Dive Faceplant',
    badgeLabel: 'Fox: Snow Dive!',
    fps: 10,
    loopStartFrame: 8,
    loopEndFrame: 11,
    defaultLoopCycles: 2,
    frames: [
      makeApprovedStandFrame(),
      makeApprovedStandFrame({ earShift: true }),
      composeQuadrupedFox({
        bodyX: 15, bodyY: 19, torso: TORSO_STANDARD, tail: 'stream', tailDx: -2, head: 'focused', headDy: 1,
        nearHind: [17, 24, 15, 26, 17, 28], farHind: [20, 24, 19, 26, 20, 28],
        nearFront: [26, 24, 27, 26, 26, 28], farFront: [29, 24, 30, 26, 29, 28],
      }),
      composeQuadrupedFox({
        bodyX: 15, bodyY: 12, torso: TORSO_STANDARD, tail: 'droop', tailDy: 2, head: 'focused', headDy: -1,
        nearHind: [17, 18, 15, 23, 14, 28], farHind: [20, 18, 18, 23, 17, 28],
        nearFront: [26, 17, 30, 18, 33, 19], farFront: [29, 17, 32, 18, 35, 20],
        fx: [{ c: 13, r: 27, color: '#ffffff', a: 0.95, w: 2, h: 1 }],
      }),
      composeQuadrupedFox({
        bodyX: 16, bodyY: 8, torso: TORSO_STANDARD, tail: 'highUp', tailDy: -6, head: 'focused', headDx: 1, headDy: 1,
        nearHind: [18, 14, 15, 16, 12, 17], farHind: [21, 14, 18, 16, 15, 17],
        nearFront: [27, 14, 30, 18, 32, 22], farFront: [29, 14, 32, 18, 34, 21],
      }),
      stampBottomFrame(FOX_PLUNGE, 16, 25, []),
      stampBottomFrame(FOX_PLUNGE, 16, 28, [{ c: 22, r: 27, color: '#ffffff', a: 0.9, w: 2, h: 1 }]),
      stampBottomFrame(STUCK_KICK_A, 16, FOX_GROUND_ROW, [
        { c: 12, r: 25, color: '#ffffff', a: 1.0, w: 2, h: 2 },
        { c: 10, r: 23, color: '#e0f2fe', a: 0.85, w: 2, h: 1 },
        { c: 31, r: 25, color: '#ffffff', a: 1.0, w: 2, h: 2 },
        { c: 34, r: 23, color: '#e0f2fe', a: 0.85, w: 2, h: 1 },
        { c: 14, r: 21, color: '#ffffff', a: 0.75 },
        { c: 30, r: 21, color: '#ffffff', a: 0.75 },
      ]),
      stampBottomFrame(STUCK_KICK_B, 16, FOX_GROUND_ROW, [{ c: 11, r: 22, color: '#bae6fd', a: 0.55 }, { c: 33, r: 22, color: '#bae6fd', a: 0.55 }]),
      stampBottomFrame(STUCK_KICK_C, 16, FOX_GROUND_ROW, [{ c: 15, r: 24, color: '#ffffff', a: 0.8 }, { c: 30, r: 24, color: '#e0f2fe', a: 0.7 }]),
      stampBottomFrame(STUCK_KICK_B, 16, FOX_GROUND_ROW, [{ c: 14, r: 25, color: '#e0f2fe', a: 0.6 }]),
      stampBottomFrame(STUCK_KICK_C, 16, FOX_GROUND_ROW, []),
      composeQuadrupedFox({
        bodyX: 15, bodyY: 16, torso: TORSO_STANDARD, tail: 'highUp', tailDx: 1, tailDy: -6, head: 'alert', headDy: -1,
        nearHind: [17, 22, 16, 25, 16, 28], farHind: [20, 22, 19, 25, 19, 28],
        nearFront: [26, 22, 28, 25, 29, 28], farFront: [29, 22, 31, 25, 31, 28],
        fx: [{ c: 35, r: 13, color: '#ffffff', a: 1.0 }, { c: 28, r: 26, color: '#ffffff', a: 0.85, w: 2, h: 1 }],
      }),
      makeApprovedStandFrame({
        earShift: true, eyeCh: 'K',
        fx: [
          { c: 27, r: 8, color: '#ffffff', a: 0.9 },
          { c: 36, r: 9, color: '#e0f2fe', a: 0.85 },
          { c: 22, r: 12, color: '#ffffff', a: 0.75 },
          { c: 38, r: 14, color: '#bae6fd', a: 0.7 },
        ],
      }),
      makeApprovedStandFrame({ tailLift: true, fx: [{ c: 25, r: 7, color: '#bae6fd', a: 0.5 }, { c: 38, r: 10, color: '#e0f2fe', a: 0.45 }] }),
      makeApprovedStandFrame(),
    ],
  };
}

function buildEggTailChaseAnimation(): FoxAnimationDefinition {
  const circleFrames = buildRunCirclesFrames();
  const TUMBLE_FALL: SpriteMatrix = [
    '.............KKKKKKK........',
    '.........KKKKHHLHOOOOK......',
    '.....KKKKHHHOOOOOOOOOOK..T.T',
    '...KKWWHOOOOOOOOOOOOOdOKKTKT',
    '..KWWWdOOOOOOOWWWWWWOdOKOWOW',
    '.KWSSddOOOOOOWWWWWWWSSOKOOOK',
    '..KKKdddOOOKKTTKKKKTTKKOOOpE',
    '.....KKKKKK.KTTK..KTTKKWWWWK',
    '............KTK....KTK.KKKK.',
    '............KK......KK......',
  ];
  const DIZZY_FLOP_CLEAR: SpriteMatrix = [
    '..........................T..T..',
    '.........................KTKKTK.',
    '............KKKKKKK.....KOWKOWK.',
    '........KKKKHHLHOOOKK..KHOOOOOOK',
    '..KKK.KKHHOOOOOOOOOdOK.KHOOGKGEK',
    '.KWWWKHOOOOOOOOOOOOOdOKKHOOOOOOE',
    'KWWWWdOOOOOOWWWWWWWOOdOKHOOWWOpK',
    'KWSSddOOOOOWWWWWWWWWSSOKKWWWWKK.',
    '.KKKddOOOKKTTKKKKKTTKKKK.KKKK...',
    '....KKKKK.KTTK...KTTK...........',
    '...........KK.....KK............',
  ];

  const makeClearDizzyStars = (phase: number, cx = 31, cy = 12): FoxFxPixel[] => {
    const stars: FoxFxPixel[] = [];
    for (let i = 0; i < 3; i++) {
      const ang = phase + (i * Math.PI * 2) / 3;
      const sx = Math.round(cx + Math.cos(ang) * 6);
      const sy = Math.round(cy + Math.sin(ang) * 2.5);
      const col = i === 0 ? '#fde047' : '#fbbf24';
      stars.push({ c: sx, r: sy, color: col, a: 1.0 });
      stars.push({ c: sx - 1, r: sy, color: '#ffffff', a: 0.7 });
      stars.push({ c: sx + 1, r: sy, color: '#ffffff', a: 0.7 });
      stars.push({ c: sx, r: sy - 1, color: col, a: 0.85 });
      stars.push({ c: sx, r: sy + 1, color: col, a: 0.85 });
    }
    return stars;
  };

  return {
    id: 'egg_tail_chase',
    category: 'easter',
    name: 'Tail-Chase Dizzy Flop',
    badgeLabel: 'Fox: Dizzy!',
    fps: 11,
    loopStartFrame: 12,
    loopEndFrame: 15,
    defaultLoopCycles: 2,
    frames: [
      makeApprovedStandFrame({ tailLift: true, earShift: true }),
      circleFrames[0]!,
      circleFrames[1]!,
      circleFrames[2]!,
      circleFrames[3]!,
      circleFrames[4]!,
      circleFrames[5]!,
      circleFrames[6]!,
      circleFrames[7]!,
      circleFrames[1]!,
      composeQuadrupedFox({
        bodyX: 15, bodyY: 18, torso: TORSO_STANDARD, tail: 'droop', head: 'crossEyed', headDy: 1,
        nearHind: [17, 23, 15, 26, 14, 28], farHind: [20, 23, 21, 26, 22, 28],
        nearFront: [26, 23, 28, 26, 29, 28], farFront: [29, 23, 30, 26, 31, 28],
        fx: makeClearDizzyStars(0.2, 30, 8),
      }),
      stampBottomFrame(TUMBLE_FALL, 8, FOX_GROUND_ROW, [...makeClearDizzyStars(0.9, 31, 11), { c: 12, r: 27, color: '#ffffff', a: 0.9, w: 2, h: 1 }]),
      stampBottomFrame(DIZZY_FLOP_CLEAR, 7, FOX_GROUND_ROW, makeClearDizzyStars(1.6, 31, 12)),
      stampBottomFrame(DIZZY_FLOP_CLEAR, 7, FOX_GROUND_ROW, makeClearDizzyStars(2.5, 31, 12)),
      stampBottomFrame(DIZZY_FLOP_CLEAR, 7, FOX_GROUND_ROW, makeClearDizzyStars(3.4, 31, 12)),
      stampBottomFrame(DIZZY_FLOP_CLEAR, 7, FOX_GROUND_ROW, makeClearDizzyStars(4.3, 31, 12)),
      makeApprovedStandFrame({ earShift: true, eyeCh: 'K' }),
      makeApprovedStandFrame(),
    ],
  };
}

function buildEggCocoaStashAnimation(): FoxAnimationDefinition {
  const neckLow: NeckBridge = { dx: 10, dy: 1, sprite: ['KKKK....', 'HOOOK...', 'OOWWWK..', '.KWWWWK.'] };

  const sniffSpot = (head: HeadKey, headDy: number, fx: readonly FoxFxPixel[]): FoxAnimationFrame =>
    composeQuadrupedFox({
      bodyX: 14, bodyY: 18, torso: TORSO_CROUCH_FRONT,
      tail: 'droopUp', tailDy: -1, head, headDx: 3, headDy, neckBridge: neckLow,
      nearHind: [16, 22, 16, 25, 16, 28], farHind: [20, 22, 20, 25, 20, 28],
      nearFront: [24, 23, 24, 26, 24, 28], farFront: [27, 23, 27, 26, 27, 28],
      fx,
    });

  const digFrame = (step: number, fx: readonly FoxFxPixel[]): FoxAnimationFrame =>
    composeQuadrupedFox({
      bodyX: 14, bodyY: 17 + (step % 2), torso: TORSO_DIG,
      tail: 'highUp', tailDx: 1, tailDy: -6,
      head: step % 2 === 0 ? 'digFocus' : 'sniffTwitchUp', headDx: 3, headDy: 7 + (step % 2),
      neckBridge: neckLow,
      nearHind: [16, 21, 15, 24, 14, 28], farHind: [19, 21, 18, 24, 17, 28],
      nearFront: step % 2 === 0 ? [24, 23, 27, 25, 29, 27] : [24, 23, 23, 26, 21, 27],
      farFront: step % 2 === 0 ? [27, 23, 24, 26, 22, 28] : [27, 23, 28, 25, 30, 27],
      fx,
    });

  const makeCocoaBiped = (head: HeadKey, mugX: number, mugY: number, steamPhase: number): FoxAnimationFrame => {
    const base = composeBipedFox({ body: BIPED_BODY_A, head, bx: 13 });
    const g = new SpriteGrid();
    g.stamp(base.sprite, 0, 0);
    g.stamp(COCOA_MUG, mugX, mugY);
    const fx: FoxFxPixel[] = [
      { c: mugX + 1 + (steamPhase % 2), r: mugY - 2, color: '#ffffff', a: 0.82, windDrift: true },
      { c: mugX + 2 - (steamPhase % 2), r: mugY - 4, color: '#e0f2fe', a: 0.6, windDrift: true },
      { c: mugX + 1 + (steamPhase % 2), r: mugY - 6, color: '#cbd5e1', a: 0.35, windDrift: true },
    ];
    return { sprite: g.toMatrix(), fx };
  };

  const stashMugFrame = (mugY: number): FoxAnimationFrame => {
    const base = composeQuadrupedFox({
      bodyX: 14, bodyY: 18, torso: TORSO_CROUCH_FRONT,
      tail: 'droop', head: 'alert', headDx: 3, headDy: 5, neckBridge: neckLow,
      nearHind: [16, 22, 16, 25, 16, 28], farHind: [20, 22, 20, 25, 20, 28],
      nearFront: [24, 22, 27, 25, 29, 28], farFront: [27, 22, 27, 25, 27, 28],
    });
    const g = new SpriteGrid();
    g.stamp(base.sprite, 0, 0);
    g.stamp(COCOA_MUG, 33, mugY);
    return { sprite: g.toMatrix(), fx: [{ c: 34, r: mugY - 2, color: '#ffffff', a: 0.65, windDrift: true }] };
  };

  return {
    id: 'egg_cocoa_stash',
    category: 'easter',
    name: 'Buried Hot Cocoa Stash',
    badgeLabel: 'Fox: Hot Cocoa',
    fps: 10,
    frames: [
      makeApprovedStandFrame(),
      sniffSpot('sniffAlert', 7, []),
      sniffSpot('sniffTwitchUp', 8, [{ c: 38, r: 26, color: '#e0f2fe', a: 0.8 }]),
      digFrame(0, [{ c: 17, r: 24, color: '#ffffff', a: 1.0, w: 2, h: 1 }, { c: 11, r: 21, color: '#e0f2fe', a: 0.8 }]),
      digFrame(1, [{ c: 16, r: 22, color: '#ffffff', a: 1.0, w: 2, h: 2 }, { c: 9, r: 19, color: '#ffffff', a: 0.75 }]),
      digFrame(2, [{ c: 18, r: 24, color: '#ffffff', a: 1.0, w: 2, h: 1 }, { c: 12, r: 20, color: '#e0f2fe', a: 0.8, w: 2, h: 1 }]),
      digFrame(3, [{ c: 15, r: 21, color: '#ffffff', a: 0.9, w: 2, h: 1 }, { c: 8, r: 22, color: '#bae6fd', a: 0.6 }]),
      stashMugFrame(22),
      makeCocoaBiped('alert', 28, 19, 0),
      makeCocoaBiped('front34', 28, 18, 1),
      makeCocoaBiped('front34', 28, 18, 2),
      makeCocoaBiped('alert', 29, 16, 3),
      makeCocoaBiped('peaceful', 29, 14, 4),
      makeCocoaBiped('peaceful', 29, 14, 5),
      makeCocoaBiped('happyGrin', 28, 18, 6),
      makeCocoaBiped('happyGrin', 28, 17, 7),
      makeCocoaBiped('peaceful', 29, 14, 8),
      makeCocoaBiped('peaceful', 29, 14, 9),
      makeCocoaBiped('front34', 28, 18, 10),
      stashMugFrame(22),
      stashMugFrame(24),
      digFrame(0, [{ c: 32, r: 26, color: '#ffffff', a: 0.95, w: 2, h: 1 }, { c: 35, r: 25, color: '#e0f2fe', a: 0.75 }]),
      digFrame(1, [{ c: 33, r: 27, color: '#ffffff', a: 0.85, w: 2, h: 1 }]),
      makeApprovedStandFrame(),
    ],
  };
}

function buildEggSneezeAnimation(): FoxAnimationDefinition {
  return {
    id: 'egg_sneeze',
    category: 'easter',
    name: 'Snowflake-on-Nose Sneeze',
    badgeLabel: 'Fox: Achoo!',
    fps: 10,
    frames: [
      composeSeatedFox({ head: 'alert', fx: [{ c: 36, r: 3, color: '#ffffff', a: 0.95 }] }),
      composeSeatedFox({ head: 'alert', fx: [{ c: 35, r: 6, color: '#ffffff', a: 0.98 }] }),
      composeSeatedFox({ head: 'alert', fx: [{ c: 34, r: 9, color: '#ffffff', a: 1.0 }] }),
      composeSeatedFox({ head: 'alert', fx: [{ c: 33, r: 12, color: '#ffffff', a: 1.0 }] }),
      composeSeatedFox({ head: 'alert', fx: [{ c: 33, r: 13, color: '#ffffff', a: 1.0 }] }),
      composeSeatedFox({ head: 'crossEyed', fx: [{ c: 33, r: 13, color: '#ffffff', a: 1.0 }] }),
      composeSeatedFox({ head: 'crossEyed', fx: [{ c: 33, r: 13, color: '#ffffff', a: 1.0 }] }),
      composeSeatedFox({ head: 'sneezeScrunch', headDx: -1, headDy: -1, fx: [{ c: 32, r: 12, color: '#ffffff', a: 1.0 }] }),
      composeSeatedFox({ head: 'sneezeScrunch', headDx: -2, headDy: -2, breathe: true, fx: [{ c: 31, r: 11, color: '#ffffff', a: 1.0 }] }),
      composeSeatedFox({ head: 'sneezeScrunch', headDx: -2, headDy: -2, breathe: true, fx: [{ c: 31, r: 11, color: '#ffffff', a: 1.0 }] }),
      composeSeatedFox({
        head: 'sneezeBlast', headDx: 1, headDy: 1,
        fx: [
          { c: 35, r: 14, color: '#ffffff', a: 1.0, w: 2, h: 1, windDrift: true },
          { c: 37, r: 13, color: '#ffffff', a: 0.95, w: 2, h: 1, windDrift: true },
          { c: 37, r: 15, color: '#e0f2fe', a: 0.9, w: 2, h: 1, windDrift: true },
          { c: 40, r: 12, color: '#e0f2fe', a: 0.85, windDrift: true },
          { c: 40, r: 16, color: '#bae6fd', a: 0.8, windDrift: true },
          { c: 41, r: 14, color: '#ffffff', a: 0.9, windDrift: true },
        ],
      }),
      composeSeatedFox({
        head: 'sneezeBlast', headDx: 0, headDy: 1,
        fx: [
          { c: 38, r: 13, color: '#ffffff', a: 0.78, w: 2, h: 1, windDrift: true },
          { c: 39, r: 15, color: '#e0f2fe', a: 0.72, windDrift: true },
          { c: 42, r: 11, color: '#bae6fd', a: 0.55, windDrift: true },
          { c: 42, r: 16, color: '#e0f2fe', a: 0.5, windDrift: true },
        ],
      }),
      composeSeatedFox({ head: 'peaceful', headDx: -1, fx: [{ c: 40, r: 12, color: '#e0f2fe', a: 0.45, windDrift: true }, { c: 42, r: 14, color: '#bae6fd', a: 0.32, windDrift: true }] }),
      composeSeatedFox({ head: 'blink' }),
      composeSeatedFox({ head: 'alert' }),
      composeSeatedFox({ head: 'alert' }),
    ],
  };
}

function buildEggSnowSculptorAnimation(): FoxAnimationDefinition {
  const MINI_S1: SpriteMatrix = ['.KKK.', 'KWWWK', 'KKKKK'];
  const MINI_S2: SpriteMatrix = ['..KKK..', '.KWWWK.', 'KWWIIWK', 'KKKKKKK'];
  const MINI_S3: SpriteMatrix = ['....KKK..', '...KWWWK.', '.KKWIIWWK', 'KWWIIWWIK', '.KKKKKKKK'];
  const MINI_S4: SpriteMatrix = ['....KKKK.', '....KWWWK', 'KK..KWWWK', 'KWWKWWIIK', '.KWWIIIWK', '..KKKKKKK'];

  const withSculpture = (
    baseFrame: FoxAnimationFrame,
    stageMat: SpriteMatrix | null,
    extraFx: readonly FoxFxPixel[] = [],
  ): FoxAnimationFrame => {
    const g = new SpriteGrid();
    g.stamp(baseFrame.sprite, 0, 0);
    if (stageMat) g.stamp(stageMat, 33, FOX_GROUND_ROW - stageMat.length + 1);
    return { sprite: g.toMatrix(), fx: [...baseFrame.fx, ...extraFx] };
  };

  const patFrame = (pawY: number, pawX: number, stageMat: SpriteMatrix, fx: readonly FoxFxPixel[]): FoxAnimationFrame => {
    const fox = composeQuadrupedFox({
      bodyX: 11, bodyY: 17, torso: TORSO_CROUCH_FRONT,
      tail: pawY <= 23 ? 'droopUp' : 'droop',
      head: 'happyGrin', headDx: 2, headDy: 2,
      neckBridge: { dx: 10, dy: 0, sprite: ['KKKK....', 'HOOWK...', 'OOWWWK..', '.OWWWWK.'] },
      nearHind: [13, 22, 13, 25, 13, 28], farHind: [17, 22, 17, 25, 17, 28],
      nearFront: [21, 22, 26, Math.round((22 + pawY) / 2), pawX, pawY],
      farFront: [24, 22, 25, 25, 25, 28],
    });
    return withSculpture(fox, stageMat, fx);
  };

  const sitAdmire = (headKey: HeadKey, extraFx: readonly FoxFxPixel[]): FoxAnimationFrame => {
    const g = new SpriteGrid();
    const bx = 7;
    const by = FOX_GROUND_ROW - SEATED_BODY_BASE.length + 1;
    g.stamp(SEATED_BODY_BASE, bx, by);
    g.stamp(HEAD_MODULES[headKey], bx + 12, by - 7);
    g.set(bx + 16, by + 1, 'W');
    g.set(bx + 17, by + 1, 'W');
    g.stamp(MINI_SNOW_FOX_SPRITE, 33, FOX_GROUND_ROW - MINI_SNOW_FOX_SPRITE.length + 1);
    return { sprite: g.toMatrix(), fx: extraFx };
  };

  const standLeft = (stageMat: SpriteMatrix | null = MINI_SNOW_FOX_SPRITE): FoxAnimationFrame => {
    const g = new SpriteGrid();
    const std = makeApprovedStandFrame();
    for (let r = 0; r < FOX_CANVAS_HEIGHT; r++) {
      const row = std.sprite[r]!;
      for (let c = 4; c < FOX_CANVAS_WIDTH; c++) {
        const ch = row[c]!;
        if (ch !== '.') g.set(c - 4, r, ch);
      }
    }
    if (stageMat) g.stamp(stageMat, 33, FOX_GROUND_ROW - stageMat.length + 1);
    return { sprite: g.toMatrix(), fx: [] };
  };

  const lowerSitMid = (): FoxAnimationFrame =>
    withSculpture(
      composeQuadrupedFox({
        bodyX: 11, bodyY: 18, torso: TORSO_STANDARD, tail: 'droop', head: 'happyGrin',
        nearHind: [13, 23, 15, 26, 16, 28], farHind: [16, 23, 18, 26, 19, 28],
        nearFront: [22, 22, 22, 25, 22, 28], farFront: [24, 22, 24, 25, 24, 28],
      }),
      MINI_SNOW_FOX_SPRITE,
    );

  return {
    id: 'egg_snow_sculptor',
    category: 'easter',
    name: 'Mini Snow-Fox Sculptor',
    badgeLabel: 'Fox: Sculptor',
    fps: 10,
    frames: [
      standLeft(null),
      patFrame(27, 30, MINI_S1, [{ c: 32, r: 26, color: '#ffffff', a: 0.9 }]),
      patFrame(25, 31, MINI_S1, [{ c: 34, r: 25, color: '#e0f2fe', a: 0.8 }]),
      patFrame(27, 31, MINI_S2, [{ c: 33, r: 24, color: '#ffffff', a: 0.95 }]),
      patFrame(24, 31, MINI_S2, [{ c: 35, r: 23, color: '#e0f2fe', a: 0.8 }]),
      patFrame(26, 31, MINI_S3, [{ c: 34, r: 23, color: '#ffffff', a: 0.9 }]),
      patFrame(23, 31, MINI_S3, [{ c: 36, r: 22, color: '#e0f2fe', a: 0.85 }]),
      patFrame(25, 31, MINI_S4, [{ c: 36, r: 21, color: '#ffffff', a: 0.9 }]),
      patFrame(22, 31, MINI_S4, [{ c: 37, r: 20, color: '#e0f2fe', a: 0.85 }]),
      patFrame(24, 31, MINI_SNOW_FOX_SPRITE, [{ c: 38, r: 20, color: '#ffffff', a: 0.95 }]),
      patFrame(22, 30, MINI_SNOW_FOX_SPRITE, [{ c: 38, r: 19, color: '#e0f2fe', a: 0.75 }]),
      lowerSitMid(),
      sitAdmire('alert', [{ c: 37, r: 19, color: '#fde047', a: 0.7 }]),
      sitAdmire('happyGrin', [{ c: 37, r: 18, color: '#fde047', a: 1.0 }, { c: 36, r: 19, color: '#ffffff', a: 0.9 }, { c: 38, r: 19, color: '#ffffff', a: 0.9 }, { c: 37, r: 20, color: '#fde047', a: 0.9 }]),
      sitAdmire('happyGrin', [{ c: 37, r: 17, color: '#ffffff', a: 0.8 }, { c: 35, r: 19, color: '#fde047', a: 0.8 }, { c: 39, r: 19, color: '#fde047', a: 0.8 }, { c: 37, r: 21, color: '#ffffff', a: 0.8 }, { c: 37, r: 19, color: '#ffffff', a: 1.0 }]),
      sitAdmire('happyGrin', [{ c: 37, r: 19, color: '#fde047', a: 0.65 }]),
      sitAdmire('happyGrin', []),
      sitAdmire('earTwitch', []),
      sitAdmire('peaceful', []),
      lowerSitMid(),
      standLeft(),
      standLeft(),
    ],
  };
}

function buildEggRobinHoodAnimation(): FoxAnimationDefinition {
  const ROBIN_CAP: SpriteMatrix = ['..R.......', '.KRRKKKK..', 'KggffffKK.', 'KfffvvfffK', 'KKKKKKKKKK'];
  const SCARF_A: SpriteMatrix = ['KKKKKKK...', 'KRRRRRK...', 'KccRRcKK..', '...KKRRRK.', '.....KccK.'];
  const SCARF_B: SpriteMatrix = ['KKKKKKK...', 'KRRRRRK...', 'KccRRcKKK.', '...KKRRcRK', '......KKK.'];
  const SCARF_C: SpriteMatrix = ['KKKKKKK...', 'KRRRRRK...', 'KccRRcKK..', '....KRRcK.', '.....KKK..'];
  const HERO_BODY: SpriteMatrix = [
    '........KHOOWWK....',
    '.......KHOOWWWKK...',
    '.....KKHHOOWWWWTKK.',
    '....KTTKHOOWWWWTTK.',
    '.....KKHHOOWWWWSK..',
    '.....KHOOOOWWWK....',
    '....KHHOOOOWWWK....',
    '...KHOOOOOOWWSK....',
    '.KKHOOOHOOOdOK.....',
    'KWWddOOKHOOdOK.....',
    'KWWWddOKTTKTTK.....',
    'KWSSddK.KTKKTK.....',
    '.KKKKK..KTKKTK.....',
    '........KKTKKTK....',
  ];

  const makeHeroFrame = (opts: {
    body?: SpriteMatrix;
    head?: HeadKey;
    capDx?: number;
    capDy?: number;
    scarf?: SpriteMatrix | null;
    fx?: readonly FoxFxPixel[];
  }): FoxAnimationFrame => {
    const base = composeBipedFox({ body: opts.body ?? HERO_BODY, head: opts.head ?? 'happyGrin', bx: 13 });
    const g = new SpriteGrid();
    g.stamp(base.sprite, 0, 0);
    if (opts.scarf) g.stamp(opts.scarf, 19, 15);
    g.stamp(ROBIN_CAP, 20 + (opts.capDx ?? 0), 4 + (opts.capDy ?? 0));
    return { sprite: g.toMatrix(), fx: opts.fx ?? [] };
  };

  return {
    id: 'egg_robin_hood',
    category: 'easter',
    name: 'Robin Hood Hat Strike',
    badgeLabel: 'Fox: Robin Hood',
    fps: 10,
    frames: [
      makeApprovedStandFrame(),
      composeBipedFox({ body: REAR_MID_BODY, head: 'alert', bx: 13, headDx: 8, headDy: -7 }),
      composeBipedFox({ body: BIPED_BODY_A, head: 'alert' }),
      makeHeroFrame({ body: BIPED_BODY_B, head: 'alert', capDx: -2, capDy: -4, scarf: SCARF_C }),
      makeHeroFrame({ body: BIPED_BODY_B, head: 'alert', capDx: -1, capDy: -2, scarf: SCARF_A }),
      makeHeroFrame({ body: HERO_BODY, head: 'happyGrin', scarf: SCARF_A }),
      makeHeroFrame({ body: HERO_BODY, head: 'happyGrin', scarf: SCARF_B }),
      makeHeroFrame({ body: HERO_BODY, head: 'happyGrin', scarf: SCARF_B, fx: [{ c: 22, r: 3, color: '#fde047', a: 0.85 }] }),
      makeHeroFrame({
        body: HERO_BODY, head: 'happyGrin', scarf: SCARF_C,
        fx: [
          { c: 22, r: 2, color: '#fde047', a: 1.0 },
          { c: 21, r: 3, color: '#ffffff', a: 0.95 },
          { c: 23, r: 3, color: '#ffffff', a: 0.95 },
          { c: 22, r: 4, color: '#fde047', a: 0.95 },
          { c: 22, r: 3, color: '#ffffff', a: 1.0 },
        ],
      }),
      makeHeroFrame({ body: HERO_BODY, head: 'happyGrin', scarf: SCARF_A, fx: [{ c: 22, r: 3, color: '#fde047', a: 0.6 }] }),
      makeHeroFrame({ body: HERO_BODY, head: 'earTwitch', scarf: SCARF_B }),
      makeHeroFrame({ body: HERO_BODY, head: 'happyGrin', scarf: SCARF_A }),
      makeHeroFrame({ body: BIPED_BODY_B, head: 'happyGrin', capDx: 1, capDy: -1, scarf: SCARF_A }),
      makeHeroFrame({ body: BIPED_BODY_B, head: 'happyGrin', capDx: 2, capDy: -2, scarf: SCARF_C }),
      makeHeroFrame({ body: BIPED_BODY_A, head: 'alert', capDx: 4, capDy: -3, scarf: SCARF_B, fx: [{ c: 28, r: 4, color: '#e0f2fe', a: 0.7 }] }),
      makeHeroFrame({ body: BIPED_BODY_A, head: 'alert', capDx: 8, capDy: -4, scarf: null, fx: [{ c: 32, r: 3, color: '#e0f2fe', a: 0.5 }] }),
      composeBipedFox({ body: BIPED_BODY_A, head: 'alert' }),
      composeBipedFox({ body: REAR_MID_BODY, head: 'alert', bx: 13, headDx: 8, headDy: -7 }),
      makeApprovedStandFrame(),
      makeApprovedStandFrame(),
    ],
  };
}

// --- Lazy Immutable Module-Level Animation Registry ---

let cachedAnimations: Readonly<Record<FoxAnimationId, FoxAnimationDefinition>> | null = null;

export function getFoxAnimations(): Readonly<Record<FoxAnimationId, FoxAnimationDefinition>> {
  if (cachedAnimations) return cachedAnimations;
  const list: readonly FoxAnimationDefinition[] = [
    buildTrotAnimation(),
    buildIdleAnimation(),
    buildSniffGroundAnimation(),
    buildPawGroundAnimation(),
    buildDigSnowAnimation(),
    buildSniffAirAnimation(),
    buildLashTailAnimation(),
    buildSitRestAnimation(),
    buildYawnAnimation(),
    buildSleepCurlAnimation(),
    buildSleepBellyAnimation(),
    buildStandHindAnimation(),
    buildRunCirclesAnimation(),
    buildPlayBowAnimation(),
    buildJumpAnimation(),
    buildSprintAnimation(),
    buildEggNewspaperAnimation(),
    buildEggSnowDiveAnimation(),
    buildEggTailChaseAnimation(),
    buildEggCocoaStashAnimation(),
    buildEggSneezeAnimation(),
    buildEggSnowSculptorAnimation(),
    buildEggRobinHoodAnimation(),
  ];
  const record = {} as Record<FoxAnimationId, FoxAnimationDefinition>;
  for (const anim of list) {
    record[anim.id] = anim;
  }
  cachedAnimations = record;
  return cachedAnimations;
}

/** Backwards-compatible canonical frame slice (8 smooth trot frames + alert stand). */
export const WINTER_FOX_FRAMES: readonly SpriteMatrix[] = [
  ...getFoxAnimations().trot.frames.map((f) => f.sprite),
  getFoxAnimations().idle.frames[0]!.sprite,
];

// --- Memory-Efficient Lazy LRU Offscreen Canvas Baker ---

const MAX_CACHED_BAKED_ANIMS = 8;

/**
 * Lazily bakes requested `(animId, facingDir)` frame arrays into offscreen canvases
 * at the active `pixelSize`, evicting least-recently-used animations beyond the cap
 * so 4K/WebView2 GPU memory stays lean (< ~10 MB) while rendering runs at 1 drawImage/frame.
 */
export class FoxSpriteCache {
  private pixelSize: number;
  private readonly cache = new Map<string, readonly HTMLCanvasElement[]>();
  private miniSnowFoxCanvas: HTMLCanvasElement | null = null;

  constructor(pixelSize: number) {
    this.pixelSize = pixelSize;
  }

  public setPixelScale(nextPixelSize: number): void {
    if (this.pixelSize === nextPixelSize) return;
    this.pixelSize = nextPixelSize;
    this.cache.clear();
    this.miniSnowFoxCanvas = null;
  }

  public getFrameCanvas(
    animId: FoxAnimationId,
    dir: -1 | 1,
    frameIdx: number,
  ): HTMLCanvasElement | null {
    if (typeof document === 'undefined') return null;
    const key = `${animId}:${dir}`;
    let frames = this.cache.get(key);
    if (!frames) {
      const def = getFoxAnimations()[animId];
      const flipHorizontal = dir < 0;
      frames = def.frames.map((f) =>
        bakeSpriteCanvas(f.sprite, WINTER_FOX_COLORS, this.pixelSize, flipHorizontal),
      );
      this.cache.set(key, frames);
      // Pin trot + evict oldest non-trot entry if over cap
      if (this.cache.size > MAX_CACHED_BAKED_ANIMS) {
        for (const existingKey of this.cache.keys()) {
          if (!existingKey.startsWith('trot:') && existingKey !== key) {
            this.cache.delete(existingKey);
            break;
          }
        }
      }
    } else {
      // Refresh LRU position
      this.cache.delete(key);
      this.cache.set(key, frames);
    }

    const clamped = Math.max(0, Math.min(frames.length - 1, frameIdx));
    return frames[clamped] ?? null;
  }

  public getMiniSnowFoxCanvas(): HTMLCanvasElement | null {
    if (typeof document === 'undefined') return null;
    if (!this.miniSnowFoxCanvas) {
      this.miniSnowFoxCanvas = bakeSpriteCanvas(
        MINI_SNOW_FOX_SPRITE,
        WINTER_FOX_COLORS,
        this.pixelSize,
        false,
      );
    }
    return this.miniSnowFoxCanvas;
  }
}
