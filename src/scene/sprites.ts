import { bakeSpriteCanvas } from '../engine/spriteBaker.ts';
import type { ColorPalette, SpriteMatrix } from '../engine/types.ts';

// Subtle snow shades for falling snowflakes in the night sky
export const SNOW_COLORS: readonly string[] = [
  '#ffffff', '#ffffff', '#ffffff', '#ffffff', '#ffffff', '#ffffff',
  '#fdfefe', // Whisper white
  '#fbfdfe', // Crisp powder white
  '#f8fbfd', // Soft alabaster snow
  '#f5f9fc', // Faintest frost highlight
];

/**
 * Ultra-subtle 5-step snowdrift shading ramp for settled snow (sunlit crest -> whisper hollow crease).
 * Stays within ~15 RGB steps of pure white so deep full-screen drifts feel airy, powdery, and
 * softly sculpted rather than stripey.
 */
export const SNOW_DRIFT_SHADES = {
  crest: '#ffffff',    // Pure crisp white sunlit ridge crest & open snowbank face
  whisper: '#fcfdfe',  // Ultra-delicate frost grain & whisper transition
  soft: '#f7f9fa',     // Very soft off-white drift slope
  shadow: '#f3f5f7',   // Subtle silver-white snowdrift contour
  crease: '#eef1f4',   // Whisper-subtle ridge-hollow crease accent
} as const;

// 15x15 Pixel Art Moon
export const MOON_SPRITE: SpriteMatrix = [
  '.....KKKKK.....',
  '...KKLDDLLKK...',
  '..KLMMMMLWWWK..',
  '.KLMMLWWWWWWWK.',
  '.KLLLLWWLWWWWK.',
  'KLLLLLWLMLWLMWK',
  'KLMMLWWWLWWLMWK',
  'KMDDMWWWWWWLMWK',
  'KMDDMWWWWWWWWWK',
  'KLMMLWWLLLWWWK.',
  '.KLLLLWLMMLWWK.',
  '.KLDDLLWMMLWWK.',
  '..KMMDLLLLWWK..',
  '...KKMDLLLKK...',
  '.....KKKKK.....',
];

export const MOON_COLORS: ColorPalette = {
  K: '#000000', // Outline
  W: '#f5f5f5', // Bright lunar highlight
  L: '#d4d4d4', // Light grey surface
  M: '#9e9e9e', // Medium grey crater rim
  D: '#7a7a7a', // Dark grey crater floor
};

// 21x15 Pixel Art Log Cabin (bare roof & chimney so snow accumulates naturally)
export const CABIN_SPRITE: SpriteMatrix = [
  '..............KK.....',
  '.............CCCC....',
  '.........PPP..hh.....',
  '........PPPPP.hh.....',
  '.......PPRRPPPch.....',
  '......PPRllRPPPch....',
  '.....PPRlFFlRPPPch...',
  '....PPRlFYYFlRPPP....',
  '..PPPRllFYYFllRPPPP..',
  '.PPNLLLLFFFFLLLLLLNPP',
  '...NllDDDDllFFFFFFN..',
  '...NllDYYDllFYYYYFN..',
  '...NllDDDDllFYYYYFN..',
  '...NllDDdDllFFFFFFN..',
  '..BBSSSSSSllLLLLLLBB.',
];

export const CABIN_COLORS: ColorPalette = {
  K: '#2b1d16', // Chimney flue cap
  C: '#7c3520', // Chimney crown rim
  h: '#632917', // Chimney brick shaft
  c: '#4d1f11', // Chimney shaded brick edge
  P: '#6e3518', // Bare wooden roof shingles
  R: '#52260f', // Underside roof eaves shadow
  N: '#6b381d', // Notched log ends
  L: '#3b1d0e', // Dark horizontal log course
  l: '#4f2814', // Medium horizontal log course
  F: '#633216', // Wooden window frame
  Y: '#ffd84d', // Warm glowing window pane
  D: '#592b12', // Wooden cabin door
  d: '#fbbf24', // Golden doorknob
  S: '#783f1e', // Front wooden porch step
  B: '#2e160a', // Cabin base foundation
};

// 17x17 Pixel Art Snowman (single-pixel coal eyes & coal smile)
export const SNOWMAN_SPRITE: SpriteMatrix = [
  '.....KKKKKKK.....',
  '.....KHHhHHK.....',
  '.....KRRRRRK.....',
  '...KKKKKKKKKKK...',
  '....KSWWWWWSK....',
  '...KSWEWWWEWSK...',
  '...KWWWWWWWWWK...',
  '...KSWCWWWCWSK...',
  '....KSWCCCWSK....',
  '.T..KRRRRRRRK..T.',
  '.TTKSWWWWrrWSKTT.',
  '..TKWWWWCWrrWKT..',
  '...KWWWWWWWWWK...',
  '..KSWWWWCWWWWSK..',
  '..KSWWWWWWWWWSK..',
  '..KSSWWWCWWWSSK..',
  '...KKKKKKKKKKK...',
];

export const SNOWMAN_COLORS = {
  K: '#1e293b', // Crisp dark slate outline
  H: '#334155', // Top hat charcoal body
  h: '#475569', // Top hat highlight
  R: '#dc2626', // Festive red hat band & scarf
  r: '#b91c1c', // Shaded scarf fringe
  W: '#ffffff', // Pure white snow body & head
  S: '#cbd5e1', // Soft icy-grey contour shading
  E: '#111827', // Single coal pixel eyes
  C: '#111827', // Coal smile & belly buttons
  T: '#5c3a21', // Brown twig arms
} as const;

export interface TreeTemplate {
  readonly trunkRows: number;
  readonly trunkWidth: number;
  readonly foliageWidths: readonly number[];
}

// 12 Procedural Christmas Tree Silhouettes (from tiny saplings to towering 5-tier spruces)
export const TREE_TEMPLATES: readonly TreeTemplate[] = [
  { trunkRows: 1, trunkWidth: 1, foliageWidths: [1, 3, 5, 3, 5] },
  { trunkRows: 1, trunkWidth: 1, foliageWidths: [1, 3, 5, 3, 5, 7] },
  { trunkRows: 1, trunkWidth: 3, foliageWidths: [1, 3, 7, 5, 9, 11] },
  { trunkRows: 2, trunkWidth: 3, foliageWidths: [1, 3, 5, 7, 5, 9, 11] },
  { trunkRows: 2, trunkWidth: 1, foliageWidths: [1, 3, 3, 5, 3, 5, 5, 7, 5, 7] },
  { trunkRows: 2, trunkWidth: 3, foliageWidths: [1, 3, 5, 3, 5, 7, 5, 7, 9] },
  { trunkRows: 2, trunkWidth: 3, foliageWidths: [1, 3, 5, 5, 7, 9, 7, 11, 13, 15] },
  { trunkRows: 3, trunkWidth: 1, foliageWidths: [1, 3, 3, 5, 3, 5, 7, 5, 7, 7, 9, 7, 9] },
  { trunkRows: 3, trunkWidth: 3, foliageWidths: [1, 3, 5, 7, 5, 7, 9, 7, 9, 11, 13] },
  { trunkRows: 3, trunkWidth: 3, foliageWidths: [1, 3, 5, 3, 5, 7, 5, 7, 9, 7, 9, 11, 13] },
  { trunkRows: 3, trunkWidth: 3, foliageWidths: [1, 3, 5, 7, 5, 7, 9, 11, 9, 11, 13, 15] },
  { trunkRows: 4, trunkWidth: 3, foliageWidths: [1, 3, 5, 3, 5, 7, 5, 7, 9, 11, 9, 11, 13, 11, 13, 15, 17] },
];

export const TREE_FOLIAGE_SHADES: readonly string[] = [
  '#4b6e2a',
  '#3f6122',
  '#527830',
  '#38571e',
];

export interface OrnamentStyle {
  readonly base: string;
  readonly bright: string;
  readonly glow: string;
  readonly dim: string;
}

export const TREE_ORNAMENT_STYLES: readonly OrnamentStyle[] = [
  { base: '#e63312', bright: '#ff6b4a', glow: '#ffd6cc', dim: '#9e1c05' }, // Red
  { base: '#009fe3', bright: '#5cd6ff', glow: '#d6f5ff', dim: '#005f8a' }, // Blue
  { base: '#f2c12e', bright: '#ffe169', glow: '#fff8cc', dim: '#a67b0b' }, // Gold
];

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

// 9x9 Pixel Art Shooting Star Head & Celestial Palettes
export const SHOOTING_STAR_HEAD: SpriteMatrix = [
  '....t....',
  '...gWg...',
  '..gdWdg..',
  '.ggcWcgg.',
  'tWWWWWWWt',
  '.ggcWcgg.',
  '..gdWdg..',
  '...gWg...',
  '....t....',
];

export interface ShootingStarPalette {
  readonly trailRgb: string;
  readonly head: {
    readonly W: string;
    readonly c: string;
    readonly d: string;
    readonly t: string;
    readonly g: string;
  };
}

export const SHOOTING_STAR_PALETTES: readonly ShootingStarPalette[] = [
  {
    trailRgb: '125, 211, 252', // Celestial Ice Blue
    head: {
      W: 'rgba(255,255,255,0.98)',
      c: 'rgba(224,242,254,0.92)',
      d: 'rgba(186,230,253,0.80)',
      t: 'rgba(125,211,252,0.48)',
      g: 'rgba(56,189,248,0.26)',
    },
  },
  {
    trailRgb: '253, 224, 71', // Warm Golden Amber
    head: {
      W: 'rgba(255,255,255,0.98)',
      c: 'rgba(254,249,195,0.92)',
      d: 'rgba(253,224,71,0.80)',
      t: 'rgba(250,204,21,0.48)',
      g: 'rgba(234,179,8,0.26)',
    },
  },
  {
    trailRgb: '244, 114, 182', // Rose Pink & Magenta
    head: {
      W: 'rgba(255,255,255,0.98)',
      c: 'rgba(252,231,243,0.92)',
      d: 'rgba(249,168,212,0.80)',
      t: 'rgba(244,114,182,0.48)',
      g: 'rgba(236,72,153,0.26)',
    },
  },
  {
    trailRgb: '110, 231, 183', // Aurora Emerald & Mint
    head: {
      W: 'rgba(255,255,255,0.98)',
      c: 'rgba(209,250,229,0.92)',
      d: 'rgba(110,231,183,0.80)',
      t: 'rgba(52,211,153,0.48)',
      g: 'rgba(16,185,129,0.26)',
    },
  },
  {
    trailRgb: '196, 181, 253', // Cosmic Lavender & Violet
    head: {
      W: 'rgba(255,255,255,0.98)',
      c: 'rgba(237,233,254,0.92)',
      d: 'rgba(196,181,253,0.80)',
      t: 'rgba(167,139,250,0.48)',
      g: 'rgba(139,92,246,0.26)',
    },
  },
  {
    trailRgb: '252, 165, 165', // Festive Coral & Crimson
    head: {
      W: 'rgba(255,255,255,0.98)',
      c: 'rgba(254,226,226,0.92)',
      d: 'rgba(252,165,165,0.80)',
      t: 'rgba(248,113,113,0.48)',
      g: 'rgba(239,68,68,0.26)',
    },
  },
];

export interface AuroraRibbon {
  readonly baseRowRatio: number;
  readonly freq1: number;
  readonly freq2: number;
  readonly speed1: number;
  readonly speed2: number;
  readonly amp1: number;
  readonly amp2: number;
  readonly maxHeight: number;
  readonly baseIntensity: number;
  readonly colors: readonly string[];
}

// Two Layered Aurora Borealis Curtains
export const AURORA_RIBBONS: readonly AuroraRibbon[] = [
  {
    baseRowRatio: 0.16,
    freq1: 0.042,
    freq2: 0.019,
    speed1: 1.0,
    speed2: -0.65,
    amp1: 2.6,
    amp2: 2.0,
    maxHeight: 9,
    baseIntensity: 0.22,
    colors: [
      '74, 222, 128',
      '52, 211, 153',
      '45, 212, 191',
      '56, 189, 248',
      '167, 139, 250',
      '192, 132, 252',
    ],
  },
  {
    baseRowRatio: 0.12,
    freq1: 0.031,
    freq2: 0.052,
    speed1: -0.75,
    speed2: 0.55,
    amp1: 2.2,
    amp2: 1.6,
    maxHeight: 7,
    baseIntensity: 0.14,
    colors: [
      '45, 212, 191',
      '56, 189, 248',
      '129, 140, 248',
      '192, 132, 252',
      '232, 121, 249',
    ],
  },
];

export interface BakedChristmasSprites {
  readonly moon: HTMLCanvasElement;
  readonly santaFrames: readonly HTMLCanvasElement[];
  readonly presentPalettes: readonly HTMLCanvasElement[];
  readonly yetiRightFrames: readonly HTMLCanvasElement[];
  readonly yetiLeftFrames: readonly HTMLCanvasElement[];
  readonly shootingStarHeads: readonly HTMLCanvasElement[];
}

export function bakeChristmasSprites(pixelSize: number): BakedChristmasSprites {
  return {
    moon: bakeSpriteCanvas(MOON_SPRITE, MOON_COLORS, pixelSize),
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
    shootingStarHeads: SHOOTING_STAR_PALETTES.map((palette) =>
      bakeSpriteCanvas(SHOOTING_STAR_HEAD, palette.head, pixelSize),
    ),
  };
}
