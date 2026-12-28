import { bakeSpriteCanvas } from '../../../engine/spriteBaker.ts';
import type { ColorPalette, SpriteMatrix } from '../../../engine/types.ts';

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

export type CabinVariantId = 'frontier' | 'aframe';

export interface CabinDoorSpec {
  readonly originCol: number;
  readonly originRow: number;
  readonly width: number;
  readonly height: number;
  readonly style: CabinVariantId;
}

export interface CabinVariantSpec {
  readonly id: CabinVariantId;
  readonly name: string;
  readonly sprite: SpriteMatrix;
  readonly colors: ColorPalette;
  readonly smokeOriginOffset: { readonly col: number; readonly row: number };
  readonly door: CabinDoorSpec;
  readonly atticWindowMaxRow: number;
  readonly doorWindowColRange: readonly [number, number];
}

// Style 1: 46x29 Classic Frontier Log Cabin (~19.2% W x 21.5% H on 16:9 @ 8px)
// Bare roof & chimney so falling snow settles naturally via surfaceLedges
export const CABIN_FRONTIER_SPRITE: SpriteMatrix = [
  '................................KKKK..........',
  '...............................CCCCCC.........',
  '................................ChhC..........',
  '......................pp........hchh..........',
  '....................ppPPpp......Chhc..........',
  '..................ppPPPPPPpp....hchc..........',
  '................ppPPPpPPpPPPpp..Chhc..........',
  '..............ppPPPPRRRRRRPPPPp.hchc..........',
  '............ppPPPPRRllllllRRPPPPphhc..........',
  '..........ppPPPPRRllwwwwwwllRRPPPPpc..........',
  '........ppPPPPRRllwFFFFFFFFwllRRPPPPp.........',
  '......ppPPPPRRllwwlFYYFFYYFlwwllRRPPPPp.......',
  '....ppPPPPRRllwwlllFFFFFFFFlllwwllRRPPPPp.....',
  '..ppPPPPRRllwwlllllFYYFFYYFlllllwwllRRPPPPp...',
  '.pPPPPPPRRrrrrrrrrrffffffffrrrrrrrrrRRPPPPPp..',
  'PPPRRRRRNNllllllllllllllllllllllllllNNRRRRRPPP',
  '...nNLLLwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwLLLNn...',
  '...nNlllwwllFFFFFFFlllllFFFFFFFFFFllllllLNn...',
  '...nNLLLwwwwFDDDDDFwwwwwFYYFYYFYYFwwwwwwLNn...',
  '...nNlllwwKlFDYYDDFlllllFYYFYYFYYFllllllLNn...',
  '...nNLLLwwGwFDYYDDFwwwwwFFFFFFFFFFwwwwwwLNn...',
  '...nNlllwwwwFDDDDDFlllllFYYFYYFYYFllllllLNn...',
  '...nNLLLwwwwFDddGDFwwwwwFYYFYYFYYFwwwwwwLNn...',
  '...nNlllwwwwFDddDDFlllllffffffffffllllllLNn...',
  '...nNLLLwwwwFDDDDDFwwwwwwwwwwwwwwwwwwwwwLNntWt',
  '...nNlllwwwwFDDDDDFlllllllllllllllllllllLNtWtW',
  '...nNLLLwwwSSSSSSSSSLLLLLLLLLLLLLLLLLLLLLNtWtW',
  '..bBmBmmBmBsssssssssmBmBmmBmBmmBmBmmBmBmmbtWtW',
  '.bBBbBBbBBbSSSSSSSSSbBBbBBbBBbBBbBBbBBbBBbtttt',
];

export const CABIN_FRONTIER_COLORS: ColorPalette = {
  K: '#22140d', // Chimney flue cap & iron sconce bracket
  C: '#8e4026', // Brick chimney crown highlight
  h: '#702f1b', // Brick chimney main
  c: '#4e1f11', // Brick mortar shadow
  P: '#7a3c1c', // Bare wooden roof shingles
  p: '#954e27', // Lit roof shingle ridge highlight
  R: '#562710', // Shaded shingle / inner gable eaves
  r: '#371709', // Deep under-eave shadow
  N: '#7e4726', // Notched protruding log ends (lit)
  n: '#572d16', // Notched protruding log ends (shaded)
  L: '#42200e', // Dark horizontal log chinking seam
  l: '#5d3118', // Medium warm horizontal log course
  w: '#744021', // Lit horizontal log ridge
  F: '#2c1409', // Dark timber window & door frame
  f: '#8a5029', // Warm wooden window sill / lintel
  Y: '#f2d472', // Warm glowing hearth window pane (dynamically flickered)
  D: '#5d2d13', // Wooden cabin door plank
  d: '#431e0b', // Recessed wooden door panel shadow
  G: '#fbbf24', // Brass doorknob & warm iron porch sconce
  S: '#8a4c26', // Front wooden porch step top
  s: '#603116', // Front wooden porch step riser shadow
  B: '#4b5563', // Cut foundation stone mid
  b: '#334155', // Cut foundation stone dark slate
  m: '#64748b', // Cut foundation stone moonlit highlight
  W: '#b27849', // Stacked split firewood end grain
  t: '#5c3218', // Firewood bark & shadow
};

// Style 4: 44x31 Steep Nordic A-Frame Timber Lodge (~18.3% W x 23.0% H on 16:9 @ 8px)
// Bare steeply-pitched shingle slopes & riverstone chimney so snow settles naturally
export const CABIN_AFRAME_SPRITE: SpriteMatrix = [
  '.....................pp.....................',
  '....................pPPp....................',
  '...................pPPPPp...................',
  '..................pPPRRPPp........KKKK......',
  '.................pPPRllRPPp......SSSSSS.....',
  '................pPPRlFFlRPPp......sSqs......',
  '...............pPPRlFYYFlRPPp.....SsSq......',
  '..............pPPRlFYYYYFlRPPp....qSsS......',
  '.............pPPRlFYYFFYYFlRPPp...SsSq......',
  '............pPPRlFYYYFFYYYFlRPPp..qSsS......',
  '...........pPPRlFYYYYFFYYYYFlRPPp.SsSq......',
  '..........pPPRlFFFFFFFFFFFFFFlRPPpqSsS......',
  '.........pPPRlTTTTTTTTTTTTTTTTlRPPpSsS......',
  '........pPPRlrrwwwwwwwwwwwwwwrrlRPPpqS......',
  '.......pPPRlwwllllllllllllllllwwlRPPp.......',
  '......pPPRlwwwwwwwwwwwwwwwwwwwwwwlRPPp......',
  '.....pPPRlwwlFFFFFFFFwwFFFFFFFlwwwlRPPp.....',
  '....pPPRlwwllFYYFFYYFwwFDDDDDFllwwwlRPPp....',
  '...pPPRlwwwwwFYYFFYYFwwFDYYDDFwwwwwwlRPPp...',
  '..pPPRlwwllllFFFFFFFFwwFDYYDDFllllwwwlRPPp..',
  '.pPPRlwwwwwwwFYYFFYYFwwFDDDDDFwwwwwwwwlRPPp.',
  'pPPRlwwllllllFYYFFYYFwwFDddGDFllllllwwwlRPPp',
  'PPRlwwwwwwwwwffffffffwwFDddDDFwwwwwwwwwwlRPP',
  'PRlTTTTTTTTTTTTTTTTTTttFDDDDDFttTTTTTTTTTlRP',
  'PrTrTrTrTrTrTrTrTrTrTrtFDDDDDFtrTrTrTrTrTrrP',
  'PrEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEEErP',
  'rrteeeeeeeeeeeeeeeeeeeeEEEEEEEeeeeeeeeeeeetr',
  '..qSsSqSsSqSsSqSsSqSsSqeeeeeeeSsSqSsSqSsSq..',
  '..qSSqSSqSSqSSqSSqSSqSSEEEEEEEqSSqSSqSSqSS..',
  '.qSSqqSSqqSSqqSSqqSSqqSeeeeeeeqSSqqSSqqSSqq.',
  '.qSSqqSSqqSSqqSSqqSSqqSEEEEEEEqSSqqSSqqSSqq.',
];

export const CABIN_AFRAME_COLORS: ColorPalette = {
  K: '#1e2229', // Deep timber / stone chimney flue cap
  S: '#64748b', // Riverstone chimney & pier foundation light grey
  s: '#475569', // Riverstone mid slate
  q: '#334155', // Riverstone dark mortar/shadow
  P: '#6e361a', // Steep wooden roof shingle main
  p: '#8c4925', // Lit outer shingle edge highlight
  R: '#4f2410', // Inner roof shingle shade
  r: '#291208', // Deep recessed deck shadow & eave underside
  T: '#90542c', // Heavy A-frame loft timber beam & deck handrail
  t: '#643619', // Shaded timber post & baluster
  L: '#432110', // Dark horizontal cedar seam
  l: '#603319', // Warm timber wall plank
  w: '#794323', // Lit cedar log course
  F: '#291308', // Dark timber window & door frame
  f: '#8c522b', // Warm wooden window sill trim
  Y: '#f2d472', // Warm glowing hearth window pane (dynamically flickered)
  D: '#5b2b12', // Nordic lodge wooden door
  d: '#421e0b', // Recessed door panel
  G: '#fbbf24', // Brass doorknob
  E: '#8b4e27', // Elevated wooden deck & stair tread top
  e: '#5c3016', // Deck fascia & stair riser shadow
};

/** 50/50 pool of redesigned cozy village cabins shared across Pixel Christmas and Pixel Winter. */
export const CABIN_VARIANTS: readonly CabinVariantSpec[] = [
  {
    id: 'frontier',
    name: 'Classic Frontier Log Cabin',
    sprite: CABIN_FRONTIER_SPRITE,
    colors: CABIN_FRONTIER_COLORS,
    smokeOriginOffset: { col: 33.5, row: -1 },
    door: { originCol: 13, originRow: 18, width: 5, height: 8, style: 'frontier' },
    atticWindowMaxRow: 14,
    doorWindowColRange: [12, 18],
  },
  {
    id: 'aframe',
    name: 'Steep Nordic A-Frame Lodge',
    sprite: CABIN_AFRAME_SPRITE,
    colors: CABIN_AFRAME_COLORS,
    smokeOriginOffset: { col: 35.5, row: 2 },
    door: { originCol: 24, originRow: 17, width: 5, height: 8, style: 'aframe' },
    atticWindowMaxRow: 11,
    doorWindowColRange: [23, 29],
  },
];

/** Default heritage cabin alias (Classic Frontier Log Cabin). */
export const CABIN_SPRITE: SpriteMatrix = CABIN_FRONTIER_SPRITE;
export const CABIN_COLORS: ColorPalette = CABIN_FRONTIER_COLORS;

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

export interface SnowmanPalette extends ColorPalette {
  readonly K: string;
  readonly H: string;
  readonly h: string;
  readonly R: string;
  readonly r: string;
  readonly W: string;
  readonly S: string;
  readonly E: string;
  readonly C: string;
  readonly T: string;
}

export const SNOWMAN_COLORS: SnowmanPalette = {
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
};

/** Non-Christmas Winter Snowman palette with cozy arctic blue/slate knitted scarf & hat band. */
export const SNOWMAN_WINTER_COLORS: SnowmanPalette = {
  K: '#1e293b', // Crisp dark slate outline
  H: '#334155', // Top hat charcoal body
  h: '#475569', // Top hat highlight
  R: '#0284c7', // Cozy glacier-blue knitted scarf & hat band
  r: '#0369a1', // Deep slate-blue shaded scarf fringe
  W: '#ffffff', // Pure white snow body & head
  S: '#cbd5e1', // Soft icy-grey contour shading
  E: '#111827', // Single coal pixel eyes
  C: '#111827', // Coal smile & belly buttons
  T: '#5c3a21', // Brown twig arms
};

export interface TreeTemplate {
  readonly trunkRows: number;
  readonly trunkWidth: number;
  readonly foliageWidths: readonly number[];
}

// 12 Procedural Evergreen Tree Silhouettes (from tiny saplings to towering 5-tier spruces)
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

/** Cooler blue-spruce & alpine winter pine foliage shades for the non-Christmas Winter scene. */
export const WINTER_EVERGREEN_SHADES: readonly string[] = [
  '#2d5444', // Deep alpine pine
  '#345e50', // Frosted spruce
  '#26483e', // Northern hemlock
  '#3c6659', // Blue spruce
];

export type WinterTreeCategory = 'bare' | 'frosted' | 'evergreen';

export interface WinterTreeSpec {
  readonly id: string;
  readonly name: string;
  readonly category: WinterTreeCategory;
  readonly sprite: SpriteMatrix;
  readonly colors: ColorPalette;
}

/** Backwards-compatible alias for bare winter tree specs. */
export type BareWinterTreeSpec = WinterTreeSpec;

const WINTER_BARE_WARM_COLORS: ColorPalette = {
  D: '#3c2214', // Deep shaded bark
  B: '#5b3520', // Core warm umber bark
  M: '#7a4b2e', // Lit medium bark
  L: '#a16e4a', // Moonlit bark highlight & trunk grain
  T: '#6f482e', // Fine 1px upper twigs (crisp on #000000 sky and white snow)
};

const WINTER_BARE_WEATHERED_COLORS: ColorPalette = {
  D: '#473426', // Deep weathered bark edge
  B: '#69503c', // Weathered grey-brown core
  M: '#8e7358', // Dappled warm taupe bark
  L: '#b49879', // Moonlit pale driftwood highlight
  T: '#7e644c', // Fine weathered upper twigs
};

const WINTER_FROSTED_TREE_COLORS: ColorPalette = {
  W: '#f0f8fb', // Luminous moonlit frosted crest (inset inside canopy domes)
  I: '#d1e7f0', // Main icy frosted leaves
  C: '#a2c6d6', // Cool frosted-blue contour & puffy cluster midtone
  S: '#749eb3', // Shaded frost-slate puff underside
  U: '#51768a', // Deep recessed underside shadow where branches enter
  K: '#4b2416', // Deep bark shadow / fork crease
  R: '#743a24', // Warm russet-chestnut trunk & slender limbs
  H: '#99553a', // Subtle lit warm bark highlight
};

const WINTER_GREEN_PINE_COLORS: ColorPalette = {
  O: '#102b1c', // Deepest pine shadow crease & scalloped undercut
  D: '#17452c', // Deep forest shadow
  G: '#1f643e', // Rich classic emerald-pine green
  M: '#2d8251', // Vibrant evergreen needle clusters
  H: '#47a368', // Fresh sunlit/moonlit needle-tip accent (zero white snow pixels)
  t: '#472512', // Shaded conifer trunk
  T: '#6e3b1c', // Warm pine trunk
  l: '#8d522c', // Lit bark highlight
};

const WINTER_GREEN_SPRUCE_COLORS: ColorPalette = {
  O: '#0f281f', // Deepest alpine spruce shadow crease
  D: '#164233', // Deep northern spruce shadow
  G: '#1f6048', // Lush alpine spruce green
  M: '#2d7e5e', // Lit spruce bough needle clusters
  H: '#459e77', // Crisp spruce needle-tip accent (zero white snow pixels)
  t: '#472512', // Shaded conifer trunk
  T: '#6e3b1c', // Warm pine trunk
  l: '#8d522c', // Lit bark highlight
};

/**
 * Type 1: Full bare winter trees (branches only, zero leaves) in 5 size & silhouette variants
 * spanning 18–32 rows tall (all strictly <= 25% of 1080p @ pixelSize=8).
 */
export const BARE_WINTER_TREES: readonly WinterTreeSpec[] = [
  // B1: Young Forked Sapling (17x18, Small)
  {
    id: 'B1',
    name: 'Young Forked Sapling',
    category: 'bare',
    colors: WINTER_BARE_WARM_COLORS,
    sprite: [
      '.........T.......',
      '....T....T...T...',
      '.....T..T...T....',
      '.T...T..T..T...T.',
      '..T...T.M..T..T..',
      '...T..M.M.T..T...',
      '....T.M.B.M.T....',
      '.....TM.B.MT.....',
      '......MMBMM......',
      '.......LBD.......',
      '.......MBD.......',
      '.......LBD.......',
      '.......MBD.......',
      '.......LBD.......',
      '......MLBD.......',
      '......MBBD.......',
      '.....DMBBDD......',
      '....DDMBBDDD.....',
    ],
  },
  // B2: Leaning Wind-Bent Elm (21x23, Medium)
  {
    id: 'B2',
    name: 'Leaning Wind-Bent Elm',
    category: 'bare',
    colors: WINTER_BARE_WEATHERED_COLORS,
    sprite: [
      '..........T..........',
      '........T..T....T....',
      '.........T.T...T.T...',
      '.........TT...T......',
      '.TT.....TM...T..T....',
      '...T...T.M...T.T...T.',
      '..T.T....M...MT...T..',
      '.T..T....M...M..T.T..',
      '....T....M...M.T.T...',
      '.....T..BM..MBMTT....',
      '.....MMBBM.MBD.......',
      '.......LMBMBD........',
      '........LMBLD........',
      '.........LMBBD.......',
      '..........LMBBD......',
      '...........LMBBD.....',
      '...........MLMBD.....',
      '............LMBBD....',
      '............MLMBD....',
      '...........BMLMBD....',
      '..........DBMLMBD....',
      '.........DDBMLMBD....',
      '........DDDBBMMBDD...',
    ],
  },
  // B3: Twin-Trunk Winter Grove (23x26, Medium-Tall)
  {
    id: 'B3',
    name: 'Twin-Trunk Winter Grove',
    category: 'bare',
    colors: WINTER_BARE_WARM_COLORS,
    sprite: [
      '................T..T...',
      '...............T..T....',
      '...............T.T.....',
      '............T...TM...T.',
      '.............T..M...T..',
      '.....T...T...T..M..T...',
      '..T..T..T.....T.M.T....',
      '...T.T..T.....TM.MT..T.',
      '....TM.T.......MBMT.T..',
      '.T..TM.T...T...MBD.T...',
      '..T..MT...T....MBDT....',
      '...T.M.T..T...TMBD.....',
      '....TMB..T....LBD..T...',
      '.....MBMT....TLBD.T....',
      '......MBD...T.LBDT.....',
      '......LBD..T..MBD......',
      '......MBD.T...LBD......',
      '......LBDT....MBD......',
      '......MBD.....LBD......',
      '......LBD.....MBD......',
      '......MBD.....LBD......',
      '......LBD.....MBD......',
      '.....MLBD....MLBD......',
      '.....MBBD....MBBD......',
      '....DMBBDD..DMBBDD.....',
      '...DDMBBDDDDMBBDDD.....',
    ],
  },
  // B4: Gnarled Ancient Oak (29x29, Tall)
  {
    id: 'B4',
    name: 'Gnarled Ancient Oak',
    category: 'bare',
    colors: WINTER_BARE_WARM_COLORS,
    sprite: [
      '...................T.........',
      '.....T........T....T.........',
      '....T..........T..T....T.....',
      '.T..T.....T....T..T...T...T..',
      '..T..T.....T..T....T..T..T...',
      '..T...T....T..T....T.T..T....',
      '...T..T.T...T.M...T..M.T...T.',
      '....T..TT....TM...T..M.T..T..',
      '.....T..M....MBM.T..TM..TT...',
      '.T...T..MB...MBD.T..BMTTT....',
      '..T..T...MB..MBDT..BMT.......',
      '...T..T...MB.LBD..BMT....T...',
      '....T..T..BMDLBDBMT.....T....',
      'T....T..T..BMLBDMD.....T.....',
      '.T....TM...BMLBDM....TM......',
      '..TM...MM...LMBD....MM.......',
      '...MMM..MM..LMBD...MM........',
      '.....MMMMM.LMBBDMMM..........',
      '.......DDMMMLMBBMMD..........',
      '..........DLMBBBDD...........',
      '..........LMBBBD.............',
      '.........DLMBBD..............',
      '........DLMBBBD..............',
      '........LMMBBBD..............',
      '........LMMBBBDD.............',
      '........DLMBBBBDD............',
      '.........DLMBBBBDD...........',
      '........DDLMBBBBBDD..........',
      '.......DDDMMBBBBBBDDD........',
    ],
  },
  // B5: Towering Crown Ash (27x32, Tall Hero)
  {
    id: 'B5',
    name: 'Towering Crown Ash',
    category: 'bare',
    colors: WINTER_BARE_WEATHERED_COLORS,
    sprite: [
      '...........T.....T.........',
      '........T..T....T..........',
      '.....T...T..T...T....T.....',
      '......T..T...T..T...T......',
      '..T...T...T..T.T...T...T...',
      '...T...T..T...TT..T...T....',
      '....T..T.T....M...T..T.....',
      '.T...T..TM...TM..T..T...T..',
      '..T..T...M...BM..T.T...T...',
      '...T..T..M...BM..T.T..T....',
      '....T..T.M..BMD.T.M..T.....',
      '.T...T..BM..BMD.T.M.T......',
      '..T...T.BMD.BMD.BMTT.......',
      '...T...TBMD.LBD.BMT..T.....',
      '....T...MBMDLBDMBD..T......',
      '.....T...MBMLBDMD..T.......',
      '......TM..MBLBDM..T........',
      '.......MM..LMBBM.T.........',
      '........MMLMBBMMM..........',
      '.........DLMBBMD...........',
      '..........DLMBBD...........',
      '...........LMBBD...........',
      '...........MLMBD...........',
      '...........LMBBD...........',
      '...........LMBBD...........',
      '...........MLMBD...........',
      '..........DLMBBD...........',
      '..........MLMBBD...........',
      '..........LMBBBD...........',
      '.........DLMBBBDD..........',
      '........DDLMBBBBDD.........',
      '.......DDDBBMMBBBDDD.......',
    ],
  },
];

/**
 * Type 2: Frosted evergreen trees (normal broadleaf & poplar silhouettes with luminous white
 * frosted canopies and exposed warm russet trunks/forks) in 5 size variants (18–32 rows tall).
 */
export const FROSTED_WINTER_TREES: readonly WinterTreeSpec[] = [
  // F1: Cozy Frosted Sapling (17x18, Small)
  {
    id: 'F1',
    name: 'Cozy Frosted Sapling',
    category: 'frosted',
    colors: WINTER_FROSTED_TREE_COLORS,
    sprite: [
      '.....CCCCC.......',
      '...CCIIWIIIC.....',
      '..CIWWWWWIIIC....',
      '.CIWWIIWWIIIIIC..',
      '.CIIIIIIIIIWIIIC.',
      'CIIICIIIIIIIIIIC.',
      'CICCCCIIICCCCCCS.',
      '.SCCCCCCCCCCCSS..',
      '..SSSCCUUCCSSS...',
      '....SSURRKS.CCC..',
      '.....K.HRK.CIWIC.',
      '......KRHK.CIICS.',
      '.......HRKKRRSS..',
      '.......HRKK......',
      '.......HRK.......',
      '.......HRK.......',
      '......KHRKK......',
      '.....KKRRKKK.....',
    ],
  },
  // F2: Slender Frosted Poplar (15x25, Medium-Tall)
  {
    id: 'F2',
    name: 'Slender Frosted Poplar',
    category: 'frosted',
    colors: WINTER_FROSTED_TREE_COLORS,
    sprite: [
      '......CCC......',
      '.....CIWIC.....',
      '.....CIWIC.....',
      '....CIWWIIIC...',
      '....CIIIIIIC...',
      '...CIWWIIIICS..',
      '...CIIICIIICS..',
      '..CIWWIIICCCCS.',
      '..CIIIIIIIWWIC.',
      '..CIICCIIIIIIC.',
      '.CIWWIIIICIIIC.',
      '.CIIIIICCCCCCS.',
      '.CIICCCIIWWICS.',
      '.CIIWWIIIIIICS.',
      '.CIIIIICCIIICS.',
      '.CICCCCCCCICCS.',
      '.SICCCCCICCCSS.',
      '..SCCCCCCCCSS..',
      '..SSCCCCCUUSS..',
      '...SSUUURUSS...',
      '......HRK......',
      '......HRK......',
      '......HRK......',
      '.....KHRKK.....',
      '....KKRRKKK....',
    ],
  },
  // F3: Branched Frosted Orchard (23x24, Medium)
  {
    id: 'F3',
    name: 'Branched Frosted Orchard',
    category: 'frosted',
    colors: WINTER_FROSTED_TREE_COLORS,
    sprite: [
      '.......CCCCC...........',
      '.....CCIIWIIIC.........',
      '....CIWWWWWIIIC..CCC...',
      '..CCIIWIIIWIIIICCIIIC..',
      '.CIWWIIIIIIIIIIIWWIIIC.',
      '.CIIIIICIIIIICIIIIIIIC.',
      'CIIICCCCIIICCCCIIICCCCS',
      'CICCCCCCCCCCCCCCCCCCCCS',
      '.SCCCCUUCCCCUUCCCCCUSS.',
      '..SSSUKRUSSKRUUSSKRSS..',
      '.CCCC..R...R....R..CCC.',
      'CIWWIC..R..R...R..CIWIC',
      'CIIIIC..R..R..R...CIICS',
      '.CSSSSRRKR.R..RKRRSCSS.',
      '....KK...R.R.RK..KK....',
      '..........HRRK.........',
      '..........KHRK.........',
      '..........KHRK.........',
      '..........KHRK.........',
      '..........KHRK.........',
      '..........KHRK.........',
      '.........KKHRKK........',
      '........KKHHRKKK.......',
      '.......KKKRRRKKKK......',
    ],
  },
  // F4: Spreading Frosted Oak (29x29, Tall)
  {
    id: 'F4',
    name: 'Spreading Frosted Oak',
    category: 'frosted',
    colors: WINTER_FROSTED_TREE_COLORS,
    sprite: [
      '..........CCCCCC.............',
      '........CCIIWWIIIC...........',
      '.......CIWWWWWWIIIC..CCCC....',
      '...CCCCIIWWIIWWIIIICCIIWIC...',
      '..CIWWIIIIIIIIIIIIIIIWWWIIIC.',
      '.CIWWIIIIICIIIIIIIIWWIIIIIIC.',
      '.CIIIIIICCCIIIIIIIIIICIIIIIC.',
      'CIIICCCCCCCIIICCCCCCCCIIIIICS',
      'CIIICCCCCCCCCCCCCCCCCCCCCIICS',
      'CICCCCCCCCCCCCCCCCCCCCCCCCCCS',
      '.SCCCCCSSCCCCCCCCCCCSSCCCCCS.',
      '.SSCCCSSSSCCUUUCCCSSSSCCUSS..',
      '..SSSS..SSUUKRKUUSS..SSUSS...',
      '...CCCC...K.HRK.K.....R......',
      '..CIWWIC..R.HRK.R....R.......',
      '.CIIIIIIC..RHRKR....R..CCCC..',
      '.CICCCCCS..RHRK....R..CIWWIC.',
      '..SSSSSRRR.KHRK...R...CIIICS.',
      '......KK.RRKHRK..R.RRRSCSS...',
      '..........RKHRK.RKK..KK......',
      '...........KHRKRK............',
      '...........KHRKK.............',
      '..........KKHRK..............',
      '...........KHRK..............',
      '...........KHRK..............',
      '..........KKHRKK.............',
      '..........KHHRKK.............',
      '.........KKHHRKKK............',
      '........KKKRRRRKKK...........',
    ],
  },
  // F5: Tall Frosted Elm (25x32, Tall Hero)
  {
    id: 'F5',
    name: 'Tall Frosted Elm',
    category: 'frosted',
    colors: WINTER_FROSTED_TREE_COLORS,
    sprite: [
      '..........CCCCCC.........',
      '........CCIIWWIIIC.......',
      '.......CIWWWWWWIIIC......',
      '.....CCIIWWIIWWIIIIC.....',
      '....CIWWIIIIIIIIIIIIC....',
      '..CCIIWIIICIIIIIIIWWIC...',
      '.CIWWIIIICCCIIIIWWIIIIC..',
      '.CIIIIIICCCCCIIIIIIIIIIC.',
      'CIIICCCCCCCCCIIICIIIIIICS',
      'CIIICCCCCCCCCCCCCCCCIIICS',
      'CICCCCCCCCCCCCCCCCCCCCSCS',
      'SICCCCCSSCCCCCCCCCCCSSCCS',
      '.SSCCCSSSSCCCUUCCCSSSSCS.',
      '..SSSS..SSUUKRKUUS..SSS..',
      '....R....K..HRK..K...R...',
      '....RK...R..HRK..R...R...',
      '.....R...R..HRK..R..RK...',
      '.....RK..R..HRK..R..R....',
      '......R..R..HRK..R.RK....',
      '.......R.R..HRK..R.R.....',
      '.......RKR..HRK..RKR.....',
      '........RRK.HRK.KRR......',
      '.........KRKHRKKRK.......',
      '..........KRHRKRK........',
      '...........KHRKK.........',
      '...........KHRK..........',
      '...........KHRK..........',
      '...........KHRK..........',
      '..........KKHRKK.........',
      '..........KHHRKK.........',
      '.........KKHHRKKK........',
      '........KKKRRRRKKK.......',
    ],
  },
];

/**
 * Type 3: Green Christmas-tree-like evergreen conifers (tiered pines & jagged alpine spruces)
 * with rich multi-tone needle shading and zero baked-in white snow pixels (18–32 rows tall).
 */
export const GREEN_WINTER_EVERGREENS: readonly WinterTreeSpec[] = [
  // G1: Chunky Storybook Pine (17x18, Small)
  {
    id: 'G1',
    name: 'Chunky Storybook Pine',
    category: 'evergreen',
    colors: WINTER_GREEN_PINE_COLORS,
    sprite: [
      '........H........',
      '.......HMG.......',
      '......HMMGG......',
      '.....HMMGGGD.....',
      '....OMMGGGGGD....',
      '.....OODDDDO.....',
      '.....HMMGGGG.....',
      '....HMMGGMGGG....',
      '...HMGGMMGGGGD...',
      '..OMGGGGGGGGGDO..',
      '...OOODDDDDDOO...',
      '....HMMGGGGGG....',
      '...HMMGGMMGGGG...',
      '..HMGGGGGGGGGGD..',
      '.OMGGMGGGGGGGGDO.',
      '..OOODDlTtDDDOO..',
      '.......lTt.......',
      '......tlTtt......',
    ],
  },
  // G2: Prickly Alpine Spruce (19x23, Medium)
  {
    id: 'G2',
    name: 'Prickly Alpine Spruce',
    category: 'evergreen',
    colors: WINTER_GREEN_SPRUCE_COLORS,
    sprite: [
      '.........H.........',
      '........HMG........',
      '........MGG........',
      '.......HMGGD.......',
      '......HMMGGGD......',
      '.....OMGGGGDDO.....',
      '.......ODGDO.......',
      '......HMMGGGG......',
      '.....HMMGGMGGD.....',
      '....HMGGMMGGGGD....',
      '...OMGGGGGGGGDDO...',
      '.....OODGGDDOO.....',
      '.....HMMGGGGGD.....',
      '....HMMGGMMGGGD....',
      '...HMGGGGGGMGGGD...',
      '..OMGGGGGGGGGGDDO..',
      '....OOODDDDDDOO....',
      '....HMMGGGGGGGD....',
      '...HMMGGMMGGGGGD...',
      '..OMGGGGGGGGGGGDDO.',
      '...OOODDlTtDDDDOO..',
      '........lTt........',
      '.......tlTtt.......',
    ],
  },
  // G3: Classic Storybook Fir (23x25, Medium)
  {
    id: 'G3',
    name: 'Classic Storybook Fir',
    category: 'evergreen',
    colors: WINTER_GREEN_PINE_COLORS,
    sprite: [
      '...........H...........',
      '..........HMG..........',
      '.........HMMGG.........',
      '........HMMGGGD........',
      '.......OMMGGGGDO.......',
      '........OODDDDO........',
      '.......HMMGGGGGG.......',
      '......HMMGGMMGGGD......',
      '.....HMGGGGGGGGGGD.....',
      '....OMGGMGGGGGGGGDO....',
      '.....OOODDDDDDDDOO.....',
      '.....HMMGGGGGGGGG......',
      '....HMMGGMMGGMGGGGD....',
      '...HMGGGGGGGGGGGGGGD...',
      '..HMGGMMGGGGMMGGGGGGD..',
      '.OMGGGGGGGGGGGGGGGGGDO.',
      '...OOODDDDDDDDDDDOOO...',
      '....HMMGGGGGGGGGGGG....',
      '...HMMGGMMGGGGMMGGGD...',
      '..HMGGGGGGGGGGGGGGGGD..',
      '.OMGGMMGGGGMMGGGGGGGDO.',
      '..OOOODDDlTTTtDDDOOOO..',
      '.........lTTTt.........',
      '.........lTTTt.........',
      '........tlTTTtt........',
    ],
  },
  // G4: Slender Northern Spruce (17x30, Tall)
  {
    id: 'G4',
    name: 'Slender Northern Spruce',
    category: 'evergreen',
    colors: WINTER_GREEN_SPRUCE_COLORS,
    sprite: [
      '........H........',
      '.......HMG.......',
      '.......MGG.......',
      '......HMGGD......',
      '.......ODO.......',
      '......HMMGD......',
      '.....HMGGGGD.....',
      '....OMGGGGDDO....',
      '......OODDO......',
      '.....HMMGGGD.....',
      '....HMMGGMGGD....',
      '...OMGGGGGGDDO...',
      '.....OODDDDO.....',
      '.....HMMGGGGD....',
      '....HMMGGMGGGD...',
      '...HMGGGGGGGGGD..',
      '..OMGGMGGGGGGDDO.',
      '....OODDDDDDOO...',
      '....HMMGGGGGGD...',
      '...HMMGGMMGGGGD..',
      '..HMGGGGGGGGGGGD.',
      '.OMGGGGGGMGGGGDDO',
      '...OOODDDDDDOOO..',
      '...HMMGGGGGGGGD..',
      '..HMMGGMMGGGGGGD.',
      '.HMGGGGGGGGGGGGGD',
      'OMGGMMGGGGMMGGGDO',
      '.OOODDDlTtDDDOOO.',
      '.......lTt.......',
      '......tlTtt......',
    ],
  },
  // G5: Grand Towering Pine (27x32, Tall Hero)
  {
    id: 'G5',
    name: 'Grand Towering Pine',
    category: 'evergreen',
    colors: WINTER_GREEN_PINE_COLORS,
    sprite: [
      '.............H.............',
      '............HMG............',
      '...........HMMGG...........',
      '..........HMMGGGD..........',
      '.........HMGGGGGGD.........',
      '........OMMGGGGGGDO........',
      '.........OODDDDDDO.........',
      '........HMMGGGGGGG.........',
      '.......HMMGGMMGGGGD........',
      '......HMGGGGGGGGGGGD.......',
      '.....HMGGMMGGGGMMGGGD......',
      '....OMGGGGGGGGGGGGGGDO.....',
      '......OOODDDDDDDDDOO.......',
      '......HMMGGGGGGGGGGD.......',
      '.....HMMGGMMGGGGMGGGD......',
      '....HMGGGGGGGGGGGGGGGD.....',
      '...HMGGMMGGGGMMGGGGGGGD....',
      '..OMGGGGGGGGGGGGGGGGGGDO...',
      '....OOODDDDDDDDDDDDOOO.....',
      '....HMMGGGGGGGGGGGGGGD.....',
      '...HMMGGMMGGGGMMGGGGGGD....',
      '..HMGGGGGGGGGGGGGGGGGGGD...',
      '.HMGGMMGGGGMMGGGGMMGGGGGD..',
      'OMGGGGGGGGGGGGGGGGGGGGGGDO.',
      '..OOOODDDDDDDDDDDDDDDOOOO..',
      '...HMMGGGGGGGGGGGGGGGGGD...',
      '..HMMGGMMGGGGMMGGGGMMGGGD..',
      '.HMGGGGGGGGGGGGGGGGGGGGGGD.',
      'OMGGMMGGGGMMGGGGMMGGGGGGGDO',
      '..OOOODDDDlTTTtDDDDDOOOOO..',
      '..........lTTTt............',
      '.........tlTTTtt...........',
    ],
  },
];

/** Complete catalog of all 15 Pixel Winter tree variants (5 Bare, 5 Frosted, 5 Green Evergreen). */
export const ALL_WINTER_TREES: readonly WinterTreeSpec[] = [
  ...BARE_WINTER_TREES,
  ...FROSTED_WINTER_TREES,
  ...GREEN_WINTER_EVERGREENS,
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

// Two Layered Aurora Borealis Curtains (Classic Christmas emerald -> cyan -> violet)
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

/** Crisp arctic icy-cyan, glacier blue, and twilight violet aurora curtains for Pixel Winter. */
export const WINTER_AURORA_RIBBONS: readonly AuroraRibbon[] = [
  {
    baseRowRatio: 0.17,
    freq1: 0.038,
    freq2: 0.021,
    speed1: 0.92,
    speed2: -0.58,
    amp1: 2.8,
    amp2: 2.1,
    maxHeight: 10,
    baseIntensity: 0.25,
    colors: [
      '103, 232, 249', // Glacier cyan
      '56, 189, 248',  // Arctic sky blue
      '96, 165, 250',  // Crisp winter blue
      '129, 140, 248', // Twilight indigo
      '167, 139, 250', // Frosted violet
      '196, 181, 253', // Pale lavender crest
    ],
  },
  {
    baseRowRatio: 0.11,
    freq1: 0.029,
    freq2: 0.048,
    speed1: -0.68,
    speed2: 0.5,
    amp1: 2.3,
    amp2: 1.7,
    maxHeight: 8,
    baseIntensity: 0.16,
    colors: [
      '45, 212, 191',  // Soft arctic teal
      '103, 232, 249', // Icy cyan
      '96, 165, 250',  // Winter blue
      '167, 139, 250', // Violet
      '216, 180, 254', // Soft lavender
    ],
  },
];

export interface BakedWinterSkySprites {
  readonly moon: HTMLCanvasElement;
  readonly shootingStarHeads: readonly HTMLCanvasElement[];
}

export function bakeWinterSkySprites(pixelSize: number): BakedWinterSkySprites {
  return {
    moon: bakeSpriteCanvas(MOON_SPRITE, MOON_COLORS, pixelSize),
    shootingStarHeads: SHOOTING_STAR_PALETTES.map((palette) =>
      bakeSpriteCanvas(SHOOTING_STAR_HEAD, palette.head, pixelSize),
    ),
  };
}
