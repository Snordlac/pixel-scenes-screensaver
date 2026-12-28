import { bakeSpriteCanvas } from '../../engine/spriteBaker.ts';
import type { ColorPalette, SpriteMatrix } from '../../engine/types.ts';
import {
  bakeWinterSkySprites,
  type BakedWinterSkySprites,
} from '../shared/winter/sprites.ts';

export * from '../shared/winter/sprites.ts';

// 78x26 Pixel Art Grand Storybook Santa, Victorian Sleigh & Slim Rudolph (4 galloping animation frames)
export const SANTA_SPRITE_FRAMES: readonly SpriteMatrix[] = [
  // Frame 0: Full soaring leap (sparkling ruby nose & antler baubles)
  [
    '..........................................................a..a.....a..a.......',
    '.........................................................A.A.A....A.A.A.W.....',
    '......................KKKK...............................n.AA.A...AA.AA.G.....',
    '..............WW..KKKKRRRRK................................b..AA..AA..b.......',
    '.............KWWKRRRKRRRRrRK...................s...............AAAA...........',
    '..............KK.KKRKWWWWWWWWK............................KK.KKKK.............',
    '..z.......KK..KKK....KWWPPEPPK...........z................KLLOOOOOKKK..n......',
    '.........KRWKKGGyK...KWWPPPpPK.............................KOOOEOLOOOOKNWz....',
    '........KWRWKKGyGGK..KSSWWWWWWK.............................KOOOOOOOtttnn.....',
    '.......KUUUUUUKbByK...KWWWWWWWKKKK...........................KKOOOKttKK.......',
    '.....KKKUdUUUUUbBBK...KSWWWWWRRWkKyYYYyYYYyYYYyYYYyYYYyYYYyY.KRRRRRK..........',
    '....KYyYKUUYYYYUUUK..KRRRRWWWKKK....KKKK....................KOOORRyOK.........',
    '....KRYKUdUUUUUUUUK.KRRRRRkkYkK....KYYyYK..................KLOOOOOOtK.........',
    '....sKRYKUUUUdUUUUK.KRRRRRRRRRK....KRYYYK.......KK........KLOOOOOOOtK.........',
    '.....KRRRYKUUUUUUuK.KrrrrrrrrrK...KRRYYK........KWWK...KKKKKKKKK..............',
    '......KRRRYKKKKKKKKKKKKKKKKKKKKKKKRRRYK..........KWWKKKLLLLLOOOOOK............',
    '......KRRRRRYYYYYYYYYYYYYYYYYYYYYYYYYK............KOOOOOOOOOOLOOOtK...........',
    '.......KcRRRRRRyRRRRRRRRyRRRRRRRRRRYYK............KOOOKoKOOOtttttKOOOKoK......',
    '.......KccRRRRyYyRRRRRRyYyRRRRRRRRYYK...........KOOOKoKOOttttOOK...KOOOKoK....',
    '.z......KcccRRRyRRRRRRRRyRRRRRRRRYYK..........KOOOKoKKKKKKKKKKK......KOOOKoK..',
    '.........KCCCCRRRRRRRRRRRRRRRRRRYYK..........KOOOKkk..................KOOOKkk.',
    '..........KKKKKKKKKKKKKKKKKKKKKKKK...........KkkK.......................KkkK..',
    '............YY..............YY.......YY.......................................',
    '...........YY..............YY.......YY........................................',
    '.....s.YYYYYYYYYYYYYYYYYYYYYYYYYYYYY...................................z......',
    '......YY........................YYYY..........................................',
  ],
  // Frame 1: Mid-stride sweep down (bouncing pom-pom & slight rein ripple)
  [
    '..........................................................a..a.....a..a.......',
    '.........................................................A.A.A....A.A.A.y.....',
    '..............WW..KKK.KKKK...............................R.AA.A...AA.AA.G.....',
    '.............KWWKRRRRKRRRRK................................b..AA..AA..b.......',
    '..............KK.KKRKRRRRrRK...................................AAAA...........',
    '....................KWWWWWWWWK.............s..............KK.KKKK.............',
    '..........KK..KKK....KWWPPEPPK............................KLLOOOOOKKK.........',
    '.........KRWKKGGyK...KWWPPPpPK...................z.........KOOOEOLOOOOKNn.....',
    '....s...KWRWKKGyGGK..KSSWWWWWWK.............................KOOOOOOOtttNn.....',
    '.......KUUUUUUKbByK...KWWWWWWWKKKK........yYYYyYYYyY.........KKOOOKttKK.......',
    '.....KKKUdUUUUUbBBK...KSWWWWWRRWkKyYYYyYYY..........YYyYYYyY.KRRRRRK..........',
    '....KYyYKUUYYYYUUUK..KRRRRWWWKKK....KKKK....................KOOORRyOK.........',
    '....KRYKUdUUUUUUUUK.KRRRRRkkYkK....KYYyYK..................KLOOOOOOtK.........',
    '.....KRYKUUUUdUUUUK.KRRRRRRRRRK....KRYYYK.......KK........KLOOOOOOOtK.........',
    '.z...KRRRYKUUUUUUuK.KrrrrrrrrrK...KRRYYK........KWWK...KKKKKKKKK..............',
    '......KRRRYKKKKKKKKKKKKKKKKKKKKKKKRRRYK..........KWWKKKLLLLLOOOOOK............',
    '......KRRRRRYYYYYYYYYYYYYYYYYYYYYYYYYK............KOOOOOOOOOOLOOOtK...........',
    '.......KcRRRRRRyRRRRRRRRyRRRRRRRRRRYYK............KKOOOKoKOOtttttKOOOKoK......',
    '.......KccRRRRyYyRRRRRRyYyRRRRRRRRYYK.............KOOOKoKttttOOK..KOOOKoK.....',
    '........KcccRRRyRRRRRRRRyRRRRRRRRYYK.............KOOOKoKKKKKKKK...KOOOKoK.....',
    '...s.....KCCCCRRRRRRRRRRRRRRRRRRYYK..............KOOOKkk.........KOOOKkk......',
    '..........KKKKKKKKKKKKKKKKKKKKKKKK...............KkkK............KkkK.........',
    '............YY..............YY.......YY.......................................',
    '...........YY..............YY.......YY...................................s....',
    '.......YYYYYYYYYYYYYYYYYYYYYYYYYYYYY..........................................',
    '......YY........................YYYY..........................................',
  ],
  // Frame 2: Gathered athletic stag tuck (sparkling nose & twinkling baubles)
  [
    '..........................................................a..a.....a..a.......',
    '.........................................................A.A.A....A.A.A.W.....',
    '..............WW..KKK.KKKK...............................n.AA.A...AA.AA.G.....',
    '.............KWWKRRRRKRRRRK...................s............b..AA..AA..b.......',
    '..............KK.KKRKRRRRrRK...................................AAAA...........',
    '.z..................KWWWWWWWWK............................KK.KKKK.............',
    '..........KK..KKK....KWWPPEPPK............................KLLOOOOOKKK..n......',
    '.........KRWKKGGyK...KWWPPPpPK..........z..................KOOOEOLOOOOKNWz....',
    '........KWRWKKGyGGK..KSSWWWWWWK.............................KOOOOOOOtttnn.....',
    '.......KUUUUUUKbByK...KWWWWWWWKKKK...........................KKOOOKttKK.......',
    '.....KKKUdUUUUUbBBK...KSWWWWWRRWkKyYYYyYYYyYYYyYYYyYYYyYYYyY.KRRRRRK..........',
    '....KYyYKUUYYYYUUUK..KRRRRWWWKKK....KKKK....................KOOORRyOK.........',
    '...sKRYKUdUUUUUUUUK.KRRRRRkkYkK....KYYyYK..................KLOOOOOOtK.........',
    '.....KRYKUUUUdUUUUK.KRRRRRRRRRK....KRYYYK.......KK........KLOOOOOOOtK.........',
    '.....KRRRYKUUUUUUuK.KrrrrrrrrrK...KRRYYK........KWWK...KKKKKKKKK..............',
    '......KRRRYKKKKKKKKKKKKKKKKKKKKKKKRRRYK..........KWWKKKLLLLLOOOOOK............',
    '......KRRRRRYYYYYYYYYYYYYYYYYYYYYYYYYK............KOOOOOOOOOOLOOOtK...........',
    '.......KcRRRRRRyRRRRRRRRyRRRRRRRRRRYYK............KooKOOOKoKttKOOOKoK.........',
    '..z....KccRRRRyYyRRRRRRyYyRRRRRRRRYYK..............KooKOOOKoKKOOOKoK..........',
    '........KcccRRRyRRRRRRRRyRRRRRRRRYYK................KKKKOOOKoKOOOKoK..........',
    '.........KCCCCRRRRRRRRRRRRRRRRRRYYK....................KOOOKkkOOOKk...........',
    '..........KKKKKKKKKKKKKKKKKKKKKKKK.....................KkkK...KkkK............',
    '............YY..............YY.......YY.......................................',
    '....s......YY..............YY.......YY........................................',
    '.......YYYYYYYYYYYYYYYYYYYYYYYYYYYYY.................................z........',
    '......YY........................YYYY..........................................',
  ],
  // Frame 3: Springing forward reach into the next leap
  [
    '..........................................................a..a.....a..a.......',
    '.........................................................A.A.A....A.A.A.y.....',
    '......................KKKK...............................R.AA.A...AA.AA.G.....',
    '..............WW..KKKKRRRRK................................b..AA..AA..b.......',
    '.............KWWKRRRKRRRRrRK................s..................AAAA...........',
    '..............KK.KKRKWWWWWWWWK............................KK.KKKK.............',
    '..........KK..KKK....KWWPPEPPK....................z.......KLLOOOOOKKK.........',
    '.........KRWKKGGyK...KWWPPPpPK.............................KOOOEOLOOOOKNn.....',
    '........KWRWKKGyGGK..KSSWWWWWWK.............................KOOOOOOOtttNn.....',
    '...s...KUUUUUUKbByK...KWWWWWWWKKKK........yYYYyYYYyY.........KKOOOKttKK.......',
    '.....KKKUdUUUUUbBBK...KSWWWWWRRWkKyYYYyYYY..........YYyYYYyY.KRRRRRK..........',
    '....KYyYKUUYYYYUUUK..KRRRRWWWKKK....KKKK....................KOOORRyOK.........',
    '....KRYKUdUUUUUUUUK.KRRRRRkkYkK....KYYyYK..................KLOOOOOOtK.........',
    '.....KRYKUUUUdUUUUK.KRRRRRRRRRK....KRYYYK.......KK........KLOOOOOOOtK.........',
    '.....KRRRYKUUUUUUuK.KrrrrrrrrrK...KRRYYK........KWWK...KKKKKKKKK..............',
    '.....zKRRRYKKKKKKKKKKKKKKKKKKKKKKKRRRYK..........KWWKKKLLLLLOOOOOK............',
    '......KRRRRRYYYYYYYYYYYYYYYYYYYYYYYYYK............KOOOOOOOOOOLOOOtK...........',
    '.......KcRRRRRRyRRRRRRRRyRRRRRRRRRRYYK............KKOOOKoKOOttttKOOOKoK.......',
    '.......KccRRRRyYyRRRRRRyYyRRRRRRRRYYK............KOOOKoKOttttOOK..KOOOKoK.....',
    '........KcccRRRyRRRRRRRRyRRRRRRRRYYK............KOOOKoKKKKKKKKK....KOOOKoK....',
    '.........KCCCCRRRRRRRRRRRRRRRRRRYYK............KOOOKkk..............KOOOKkk...',
    '.s........KKKKKKKKKKKKKKKKKKKKKKKK.............KkkK..................KkkK.....',
    '............YY..............YY.......YY.................................s.....',
    '...........YY..............YY.......YY........................................',
    '....z..YYYYYYYYYYYYYYYYYYYYYYYYYYYYY..........................................',
    '......YY........................YYYY..........................................',
  ],
];

export const SANTA_COLORS: ColorPalette = {
  K: '#1e293b', k: '#090d16', W: '#ffffff', S: '#cbd5e1',
  R: '#ef4444', r: '#dc2626', c: '#991b1b', C: '#7f1d1d',
  Y: '#f59e0b', y: '#fde047', z: '#fef08a', d: '#b45309',
  U: '#8b4513', u: '#5c2d0c', G: '#22c55e', b: '#38bdf8',
  B: '#0284c7', P: '#fed7aa', p: '#fb7185', E: '#09090b',
  A: '#78350f', a: '#b47635', O: '#c2591a', L: '#df833d',
  o: '#8f3d12', t: '#ffedd5', N: '#ff1e42', n: '#fda4af',
  s: '#bae6fd',
};

// 9x9 Pixel Art Wrapped Present & Festive Color Palettes
export const PRESENT_SPRITE: SpriteMatrix = [
  '..KK.KK..',
  '.KWRKRWK.',
  'KKKKRKKKK',
  'KBSKRKSBK',
  'KKKKRKKKK',
  '.KBKRKSK.',
  '.KSKWKBK.',
  '.KBKRKSK.',
  '.KKKKKKK.',
];

export const PRESENT_PALETTES: readonly ColorPalette[] = [
  { K: '#1e293b', R: '#bae6fd', W: '#ffffff', B: '#38bdf8', S: '#4f6ef7' }, // Sky Blue
  { K: '#1e293b', R: '#fde047', W: '#ffffff', B: '#ef4444', S: '#b91c1c' }, // Crimson Red
  { K: '#1e293b', R: '#f87171', W: '#ffffff', B: '#22c55e', S: '#15803d' }, // Emerald Green
  { K: '#1e293b', R: '#fcd34d', W: '#ffffff', B: '#a855f7', S: '#7e22ce' }, // Royal Purple
  { K: '#1e293b', R: '#ef4444', W: '#ffffff', B: '#fbbf24', S: '#d97706' }, // Golden Amber
  { K: '#1e293b', R: '#6ee7b7', W: '#ffffff', B: '#f472b6', S: '#db2777' }, // Candy Pink
];

// 29x37 Pixel Art SkiFree Abominable Snowman (Yeti)
export const YETI_SPRITE_FRAMES: readonly SpriteMatrix[] = [
  [
    '..K.K........................',
    '.K.K.........................',
    '.K.K.K....KKKKK..............',
    '.KKKKK..KKKGGGKKKK...........',
    '...KK....KGKKGKKGK........K..',
    '..K......KGGGGGGGK......KK.K.',
    '..K......KGGRGRGGK........KK.',
    '..K......KGGGGGGGK......K.KK.',
    '.K.......KYMYMYMYK......KKKK.',
    '.K.......KMMMMMMMK.......KK..',
    'K........KMMRRRMMK.......K...',
    'K.......KKYMRRRMYK......K....',
    '.KK....KGKYMYMYMYK......K....',
    '...KKKKGGKGGGGGGGKKKKKK.K....',
    '......KGGGKKKKKKKGGK..KKK....',
    '......KGGGGGGGGGGGGK.........',
    '.....KGGGGGGGGGGGGGGK........',
    '.....KGGGGGGGGGGGGGGK........',
    '.....KGGGGGGGGGGGGGGK........',
    '.....KGGGGGGGGGGGGGGK........',
    '.....KGGGGGGGGGGGGGGK........',
    '.....KGGGGGGGGGGGGGGK........',
    '.....KGGGGGGGGGGGGGGK........',
    '......KGGGGGGGGGGGGK.........',
    '......KGGGGGGGGGGGGK.........',
    '.......KGGGGGGGGGGK..........',
    '.......KGGGGGGGGGGK..........',
    '.......KKGGGGGGGGKK..........',
    '.......K.KGGGGGGK.K..........',
    '.......K..KKKKKK...K.........',
    '.......K...........K.........',
    '.......K...........K.........',
    '.......K............K........',
    '......K.............K........',
    '......K.............K........',
    '......K..............K.......',
    '......K..............KK......',
  ],
  [
    '.............................',
    '..K.K.....KKKKK..............',
    '.K.K....KKKGGGKKKK........K..',
    '.K.K.K...KGKKGKKGK......KK.K.',
    '.KKKKK...KGGGGGGGK........KK.',
    '...KK....KGGRGRGGK......K.KK.',
    '..K......KGGGGGGGK......KKKK.',
    '..K......KYMYMYMYK.......KK..',
    '..K......KMMMMMMMK.......K...',
    '.K.......KMMRRRMMK......K....',
    '.K......KKYMRRRMYK......K....',
    'K......KGKYMYMYMYK......K....',
    '.KK....KGGKGGGGGGGKKKKKK.K...',
    '...KKKKGGGKKKKKKKGGK..KKK....',
    '......KGGGGGGGGGGGGK.........',
    '......KGGGGGGGGGGGGK.........',
    '.....KGGGGGGGGGGGGGGK........',
    '.....KGGGGGGGGGGGGGGK........',
    '.....KGGGGGGGGGGGGGGK........',
    '.....KGGGGGGGGGGGGGGK........',
    '.....KGGGGGGGGGGGGGGK........',
    '.....KGGGGGGGGGGGGGGK........',
    '.....KGGGGGGGGGGGGGGK........',
    '......KGGGGGGGGGGGGK.........',
    '......KGGGGGGGGGGGGK.........',
    '.......KGGGGGGGGGGK..........',
    '.......KGGGGGGGGGGK..........',
    '.......KKGGGGGGGGKK..........',
    '.......K.KGGGGGGK.K..........',
    '........K.KKKKKK..K..........',
    '........K.........K..........',
    '........K........K...........',
    '.......K.........K...........',
    '.......K........K............',
    '......K.........K............',
    '.....KK.........K............',
    '................KK...........',
  ],
];

export const YETI_COLORS: ColorPalette = {
  K: '#475569', // Visible charcoal-slate outline, arms, claws & legs
  M: '#111111', // Deep black inner mouth
  G: '#a8a8a8', // Classic grey fur body
  R: '#ef4444', // Red eyes & tongue
  Y: '#facc15', // Yellow teeth
};

export interface BakedChristmasSprites extends BakedWinterSkySprites {
  readonly santaFrames: readonly HTMLCanvasElement[];
  readonly presentPalettes: readonly HTMLCanvasElement[];
  readonly yetiRightFrames: readonly HTMLCanvasElement[];
  readonly yetiLeftFrames: readonly HTMLCanvasElement[];
}

export function bakeChristmasSprites(pixelSize: number): BakedChristmasSprites {
  const sky = bakeWinterSkySprites(pixelSize);
  return {
    ...sky,
    santaFrames: SANTA_SPRITE_FRAMES.map((frame) =>
      bakeSpriteCanvas(frame, SANTA_COLORS, pixelSize),
    ),
    presentPalettes: PRESENT_PALETTES.map((palette) =>
      bakeSpriteCanvas(PRESENT_SPRITE, palette, pixelSize),
    ),
    yetiRightFrames: YETI_SPRITE_FRAMES.map((frame) =>
      bakeSpriteCanvas(frame, YETI_COLORS, pixelSize, false),
    ),
    yetiLeftFrames: YETI_SPRITE_FRAMES.map((frame) =>
      bakeSpriteCanvas(frame, YETI_COLORS, pixelSize, true),
    ),
  };
}
