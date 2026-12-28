import { bakeSpriteCanvas } from '../../engine/spriteBaker.ts';
import type { ColorPalette, SpriteMatrix } from '../../engine/types.ts';
import {
  bakeWinterSkySprites,
  type BakedWinterSkySprites,
} from '../shared/winter/sprites.ts';

export * from '../shared/winter/sprites.ts';

export const OWL_WINGBEAT_FRAME_COUNT = 8;
export const OWL_FRAME_WRIST_FOLD = 5;
export const OWL_FRAME_SERENE_GLIDE = 8;
export const OWL_FRAME_STEEP_SWOOP = 9;
export const OWL_FRAME_PULL_UP_FLARE = 10;

// 32x26 Pixel Art Great Horned White Owl (11 frames, facing right; baked in both orientations)
// Frames 0–7: fluid 8-frame wingbeat cycle with wrist-fold & upstroke feather whip
// Frame 8: serene level glide · Frame 9: steep swoop dive · Frame 10: bottom-of-swoop pull-up flare
export const SNOWY_OWL_FRAMES: readonly SpriteMatrix[] = [
  // Frame 0: Up Peak
  [
    '..................KK............',
    '.................KMMK...........',
    '................KMMMK...........',
    '...KKK.........KMMMSK...........',
    '..KWWWKKK......KKMMSK...........',
    '...KWDWWWK....KMMSSSK...K.......',
    '...KWWWWWWKK.K.KMSSSKKKKWK......',
    '...KWWDWWWWWKMKSSSSSKWSKWK......',
    '....KKDWWWWWWKMSSSSSKKWSSWK.....',
    '.....KMMLLLWWWKSSSSSK.KWSWWK....',
    '.....KMMDLLLWWWKKSSSKKKLWWWWK...',
    '......KSDLLLLWWWWLLLLWLLLWDWWK..',
    '......KSSSSLLLLWWWLLLLLLLGEOWK..',
    '......KSSSSDDLLLWWWLLLLLLWGWNNK.',
    '.....KSMMDLLLSLLLWDLLLLLLWWWWKK.',
    '.....KSMMMMLLSSLLLLLLLWSSSSSKK..',
    '......KSSMMMSSSSLLDSDSDSDSKK....',
    '.......KKKMKMMSSSDSDMMMMMK......',
    '..........K.KMMDSMMMMMMKK.......',
    '............KMKKKKKKKKK.........',
    '.............K..................',
    '................................',
    '................................',
    '................................',
    '................................',
    '................................',
  ],
  // Frame 1: Early Downstroke
  [
    '................................',
    '................................',
    '....................KK..........',
    '...................KMMK.........',
    '..................KMMMK.........',
    '.................KMMMKK.K.......',
    '...K............KMMSSWSKWK......',
    '..KWKKK.......KKKMMSSWSSKWK.....',
    '..KWWDWKKK...KMMKSSSSSWSSWWK....',
    '...KDWWWWWKK.KMMSSSSSKKLWSWWK...',
    '...KWWDWWWWWKKKMSSLLLKLLLWDWWK..',
    '...KWWDWWWWWWWWLLLLLLLLLLGEOWK..',
    '....KKDWLLLLWWWWWWWLLLLLLWGWNNK.',
    '.....KMMDLLLLLLWWWWLLLLLLWWWWKK.',
    '.....KSMDLSLDLLLLLDLLLWSSSSSKK..',
    '.....KMSSSSSDDLLLLSSSSWWWSKK....',
    '......KMMMSLLSSSSSDSDSDSDK......',
    '.......KMDMLLSSSSSMMMMMMK.......',
    '.......KMMMDLMMMMDMMMMKK........',
    '........KKMMMMMKKKKKKK..........',
    '.........KMKKMMK................',
    '..........K..KMK................',
    '..............K.................',
    '................................',
    '................................',
    '................................',
  ],
  // Frame 2: Mid Downstroke
  [
    '................................',
    '................................',
    '................................',
    '.................K..............',
    '................KMK..K..K.......',
    '...............KMMMKKWKKWK......',
    '..............KMMMMSKWSSWWK.....',
    '..............KMMSSSKKWSSWKK....',
    '.............KKMMSSSK.KWSSWWK...',
    '............KMKKSSSSKKLLLWWWWK..',
    '.......K...KMMMSLLLLLLLLLWDWWK..',
    '......KSKKKKKMLLLLLLLLLLLGEOWK..',
    '....KKKSSSDSSLLLLLDWLLLLLWGWNNK.',
    '...KWWDWWWWWWWWWWWWWLLSSSSSSSKK.',
    '...KWWDWWWWWWWWWLLLDLLWWSSSKKK..',
    '....KWWDWWLLLLLLLLLDSDSDSDK.....',
    '.....KWDMDLLDLLDSSSMMMMMMK......',
    '......KMMDLLSSSSSSDMMMMKK.......',
    '......KSSSSSLLSSSSKKKKK.........',
    '......KMMMDMDLMMKK..............',
    '.......KKMMMDLMMK...............',
    '........KMKMMMMK................',
    '.........KKMKKK.................',
    '...........K....................',
    '................................',
    '................................',
  ],
  // Frame 3: Power Scoop
  [
    '................................',
    '................................',
    '................................',
    '.....................K..K.......',
    '....................KWKKWK......',
    '....................KWSSWWK.....',
    '.....................KWSSWKK....',
    '......................KWSSWWK...',
    '................KKKKKKLLLWWWWK..',
    '..............KKLLLLLLLLLWDWWK..',
    '.......KKKKKKKLLLLLLLLLLLGEOWK..',
    '......KSSSDSSLLLLLLLLLLLLWGWNNK.',
    '.....KSSSSDSMMMMSSLLWLSSSSSSSKK.',
    '.....KSSSDDSMLMSSLLWWLWWSSSKKK..',
    '......KSSDLMDLSSDLLWWSWWWWK.....',
    '......KSSMMMDLSSLLWWDDSDSK......',
    '.......KKSSMDLDLLWWDMMMMK.......',
    '.......KSSMMDLLLWWKMSSSSK.......',
    '........KWDWWLWWWKKMMSSSK.......',
    '........KWWDWWWKK.KMMSSSK.......',
    '.......KWWDWWKK...KMMMSSK.......',
    '.......KWKKKK......KMMMK........',
    '........K...........KMMK........',
    '.....................KK.........',
    '................................',
    '................................',
  ],
  // Frame 4: Low Extension
  [
    '................................',
    '................................',
    '.....................K..K.......',
    '....................KWKKWK......',
    '....................KWSSWWK.....',
    '.....................KWSSWKK....',
    '......................KWSSWWK...',
    '.....................KLLLWWWWK..',
    '...............KKKKKKKLLLWDWWK..',
    '..............KLLLLLLLLLLGEOWK..',
    '.......KKKKKKKLLLLLLLLLLLWGWNNK.',
    '......KSSSDSSLLLLLLLLLSSSSSSSKK.',
    '.....KSSSSDSSLDMSSLLDWWSSSSSKK..',
    '.....KSSSDLSSDMMSSLLWWWWWWKK....',
    '......KSSSDKKMMMSDLLWWDWWWK.....',
    '.......KKKK.KKLLSDLLWWMDSK......',
    '...........KMMDLSSLLWDMKK.......',
    '..........KMMMLSDDLWWKSK........',
    '..........KMMMDLLLLWWKSK........',
    '...........KMMMDLLWWKSSK........',
    '...........KSMMWWWWKSSSK........',
    '............KWDDWWKMSSSK........',
    '............KWWDWKKMMSSK........',
    '............KWWDK.KMMMK.........',
    '............KWKK...KMMK.........',
    '.............K......KK..........',
  ],
  // Frame 5: Wrist Fold
  [
    '................................',
    '................................',
    '................................',
    '................................',
    '.....................KK.K.......',
    '....................KWSKWK......',
    '....................KWSSKWK.....',
    '.....................KKWSWWK....',
    '...................K..KLWWWWK...',
    '...............KKKKLKKLLLWDWWK..',
    '............KKKLLLLLLLLLLGEOWK..',
    '.......KKKKKMMDSSLLLLLLLLWGWNNK.',
    '......KSSSMDLLSDLLWWLLLLLWWWWKK.',
    '.....KSSSMMMLLLLLWWWLLWSSSSSKK..',
    '.....KSSMMDLLDLLWWDDSSWWWWKK....',
    '......KSSSMDLLWWWDSDSDSDSK......',
    '.......KKMMDLWWDDMMMMMMMK.......',
    '........KWDWWWKMSMMMMMKK........',
    '.......KWWDWWKMMMSKKKK..........',
    '.......KWWDKK.KMMK..............',
    '.......KWWK....KK...............',
    '........KK......................',
    '................................',
    '................................',
    '................................',
    '................................',
  ],
  // Frame 6: Upstroke Whip
  [
    '................................',
    '................................',
    '................................',
    '................................',
    '..........KKKKKKKK..............',
    '.........KWWWWWKSSK..KK.K.......',
    '........KWWWWWWWKSK.KWSKWK......',
    '.......KWWLLLWWWWKSKKWSSKWK.....',
    '......KWWWWLLLLWWKSK.KWSSWWK....',
    '.....KWWDWDDDLLLWWKKK.KLWSWWK...',
    '.....KDDWDMMSLDLWWLLLKLLLWDWWK..',
    '....KWWWWMMMKLMMLWLLLLLLLGEOWK..',
    '....KWKSSKKKKMMMDWWLLLLLLWGWNNK.',
    '.....KKSSSDSSMDDLDDLLLLLLWWWWKK.',
    '.....KSSSSDSSDLLLLLLLLWSSSSSKK..',
    '.....KSSSDSSSSSSSSSSSSWWWSKK....',
    '......KSSLDLLLDSDSDSDSDSDK......',
    '.......KKKKKKKKMMMMMMMMMK.......',
    '...............KKMMMMMKK........',
    '.................KKKKK..........',
    '................................',
    '................................',
    '................................',
    '................................',
    '................................',
    '................................',
  ],
  // Frame 7: High Unfurl
  [
    '................................',
    '................................',
    '..............K.................',
    '.............KMKK...............',
    '.............KMMMKK.............',
    '............KMMMSSSK.K..K.......',
    '..KKKKKKKKK..KMMSSSKKWKKWK......',
    '.KWWDWWWWWWKKMMMSSSKKWSSWWK.....',
    '.KWWDWWWWWWWWKKMSSSSKKWSSWK.....',
    '..KKWWDWWLLWWWWKSSSSK.KWSWWKK...',
    '...KWWDWDLLLLWWWKSSSKKLLLWWWWK..',
    '....KKMMDLLLLLWWWLLLLWLLLWDWWK..',
    '.....KMMDSSSDLLLWWLLLLLLLGEOWK..',
    '......KSMSSLLDLLLWWLLLLLLWGWNNK.',
    '.....KSSSDDDLLSLLLDLLLLLLWWWWKK.',
    '.....KSSMMMMDSSSLLLSSSWSSSSSKK..',
    '......KSSMMMSMSSSSDSDSDSDKKK....',
    '.......KKKKKKKMSDSMMMMMMK.......',
    '..............KKMDMMMMMK........',
    '................KKKKKKK.........',
    '................................',
    '................................',
    '................................',
    '................................',
    '................................',
    '................................',
  ],
  // Frame 8: Serene Glide
  [
    '................................',
    '................................',
    '.................KK.............',
    '................KMMK............',
    '...............KMMMK............',
    '..............KMMMSSKKKKKK......',
    '..............KMMSSSKWWSWWK.....',
    '............KKKMSSSSKKWSSWWK....',
    '.KKKKKKKKKKKKMKSSSSSK.KWSSWKK...',
    'KWWDWWWWWWWWWKKSSSSKKKKLLLWWWK..',
    'KWWDWWWWWWWWWWWKLLLLLLLLLWDWWWK.',
    '.KKWWDWWLLLLWWWWWLLLLLLLLGEOWWK.',
    '..KWWDWLLLLLLLLWWWWLLLLLLLGWNNK.',
    '...KKMMDLLSSDDLLLWDLLLWLLLWWWKK.',
    '....KSMMDSSSDDSLLLLLLLWWSSSSKK..',
    '....KMMMMMLLSSSSSLSDSDWWWWKK....',
    '.....KKMDLDLLMSSSSDSDSDSDK......',
    '......KMMMMDLMMMSSMMMMMMK.......',
    '......KMMMMKMMMKMKKKKKKK........',
    '.......KKKMKKMMKK...............',
    '..........K..KK.................',
    '................................',
    '................................',
    '................................',
    '................................',
    '................................',
  ],
  // Frame 9: Steep Swoop
  [
    '................................',
    '................................',
    '........KK......................',
    '.......KMMKK....................',
    '.......KMMSSK...................',
    '..KKKK.KMMSSSK..................',
    '.KWWWDKKKMSSSSK.................',
    '..KWDWWWKKMSSSSK................',
    '..KWWWWWWWKKSSSSK...............',
    '...KWDWWWWWWKKSSSKK...KKK.K.....',
    '....KKMMLLWWWWKSLLLKKKWWSKWKK...',
    '....KSMDLLLLWWWLLLLLLLKKSSSWWK..',
    '.....KSSLLLLLLWWWLLLLLLKLLLWWWK.',
    '......KMSSSSDLLWWWWLLLLLLLWDWWWK',
    '......KMLDDLDSLLLWDLLLWLLLGEOWWK',
    '......KMMMDLSSSLLLSLLLWLLLLGWNNK',
    '.......KKMMKMSSSSDDSSWWWLLLWWWKK',
    '.........KKKMMKKSMMDSDWWWSSSSKK.',
    '............KK..KMMMMSDSWKKKK...',
    '.................KKKMMMKK.......',
    '....................KKK.........',
    '................................',
    '................................',
    '................................',
    '................................',
    '................................',
  ],
  // Frame 10: Pull-Up Flare
  [
    '........................KKK.....',
    '.......................KMMMK....',
    '..KK................K.KMKMK.....',
    '.KWWKKK............KWKKMWKK.....',
    '.KWWDWWKK..........KWWSKWK......',
    '..KKDWWWWKK......KKKMWSSWWK.....',
    '..KWWWDWWWWK....KMMSSSWSSWKK....',
    '...KWDWWWWWWKK.KMMMSSSLWSWWWK...',
    '....KKWWLWWWWWKKMMMSSKLLLWDWWK..',
    '.....KMMLLLWWWWKKSSLWLLLLGEOWK..',
    '.....KMMDLLLWWWWWLLLLLLLLWGWNNK.',
    '.....KSSLLLLLLWWWWLLLWLLLWWWWKK.',
    '.....KSSSSSDLLLLWWWLLWSSSSSSKK..',
    '......KMSSSDDLLLLWDLLLWWSSKK....',
    '......KSMDLSLSLLLLLSSSDSDK......',
    '......KMMMMLLSSSLLSDSDMMK.......',
    '......KSSMMLLSSSSSDMMMMK........',
    '.......KKKMMMMSSSSMMMMK.........',
    '.........KMKKMMKMKKKWKTK........',
    '..........K.KMMKK...KTK.........',
    '.............KMK.....K..........',
    '..............K.................',
    '................................',
    '................................',
    '................................',
    '................................',
  ],
];

export const SNOWY_OWL_COLORS: ColorPalette = {
  K: '#1e293b', // Crisp dark slate outline
  W: '#ffffff', // Bright snowy white throat, brow & leading wing edge
  L: '#f1f5f9', // Soft alabaster feather highlight
  S: '#cbd5e1', // Silver-white sculpted covert feathers & far wing
  M: '#94a3b8', // Dove-grey feather depth & far-wing trailing shadow
  D: '#475569', // Crisp 16-bit charcoal feather barring
  G: '#fbbf24', // Fierce bright golden eye
  O: '#ea580c', // Deep fiery-amber iris accent
  E: '#0f172a', // Sharp pupil
  N: '#334155', // Bold dark hooked raptor beak
  T: '#475569', // Sturdy dark talons
};

// 21x13 Pixel Art Winter Red Fox (facing right; walkA, walkB, alert pause)
export const WINTER_FOX_FRAMES: readonly SpriteMatrix[] = [
  // Frame 0: Extended trot stride
  [
    '..............K..K...',
    '.............KTKKTK..',
    '.............KOTOTK..',
    '............KLOOOOK..',
    '.KKK.......KLLOOEOOK.',
    'KWWWK.KKKKKLLOOOOOEEK',
    'KWWSKKLOOOOOOOOWWWKK.',
    '.KKOOLOOOOOOOOOWSK...',
    '...KKOOdOOOOOdWSK....',
    '.....KddKKKKKddK.....',
    '....KTK.KTK.KTK.KTK..',
    '...KTK...KTK..KTK.KTK',
    '...KK.....KK...KK..KK',
  ],
  // Frame 1: Gathered trot stride + lifted fluffy tail
  [
    '..............K..K...',
    '.............KTKKTK..',
    '.............KOTOTK..',
    '.KKK........KLOOOOK..',
    'KWWWK......KLLOOEOOK.',
    'KWWSKKKKKKKLLOOOOOEEK',
    '.KKOOLOOOOOOOOOWWWKK.',
    '...KKOOOOOOOOOOWSK...',
    '....KOOdOOOOOdWSK....',
    '.....KddKKKKKddK.....',
    '.....KTKKTK.KTKKTK...',
    '......KTKK...KTKK....',
    '......KKK....KKK.....',
  ],
  // Frame 2: Alert winter pause (head perked up, ready for frosty breath puff)
  [
    '...............K..K..',
    '..............KTKKTK.',
    '..............KOTOTK.',
    '.............KLOOOOK.',
    '............KLLOOEOOK',
    '.KKK..KKKKKKLOOOOOEEK',
    'KWWWKLOOOOOOOOOOWWKK.',
    'KWWSKOOOOOOOOOOWSK...',
    '.KKOOdOOOOOOOdWSK....',
    '...KKddKKKKKKddK.....',
    '.....KTK.KTK.KTK.KTK.',
    '.....KTK.KTK.KTK.KTK.',
    '.....KK...KK..KK..KK.',
  ],
];

export const WINTER_FOX_COLORS: ColorPalette = {
  K: '#1e293b', // Crisp dark slate outline
  O: '#ea580c', // Rich russet-orange winter coat
  L: '#fb923c', // Warm sunlit orange highlight
  d: '#c2410c', // Deep shaded flank
  W: '#ffffff', // Pure white tail tip, cheeks & ruff
  S: '#e2e8f0', // Soft shaded white undercoat
  T: '#334155', // Charcoal dark-stocking legs & ear tips
  t: '#475569', // Subtle leg highlight
  E: '#0f172a', // Dark eye & snout nose
};

// 25x24 Pixel Art Woodland Stag (facing right; strideA, strideB, noble pause)
export const WOODLAND_STAG_FRAMES: readonly SpriteMatrix[] = [
  // Frame 0: Calm walking stride A
  [
    '.............A...A..A....',
    '............A.A..A.A.....',
    '.............Aa..Aa..A...',
    '..............Aa.Aa.A....',
    '...............aAaAa.....',
    '..............KKAAaKK....',
    '.............KBLKKKLBK...',
    '..............KLLLLBBK...',
    '...............KBBBBEBBK.',
    '...............KBBBBBBBKK',
    '..............KBBBCCBBKK.',
    '....KKKKKKKKKKLBBBCCKK...',
    '..KKBLLLLLLLLBBBBCCK.....',
    '.KWWKBBBBBBBBBBBCCK......',
    '.KWSKBBBBBBBBBBBCCK......',
    '..KKdBBBBBBBBBddCK.......',
    '...KddBBBBBBBBdddK.......',
    '....KddKKKKKKKddK........',
    '....KBK.KBK..KBK.KBK.....',
    '...KBK...KBK.KBK..KBK....',
    '...KHK...KHK..KHK..KHK...',
    '..KHK....KHK..KHK...KHK..',
    '..KHK.....KHK..KHK..KHK..',
    '..KK......KK...KK....KK..',
  ],
  // Frame 1: Calm walking stride B (gathered)
  [
    '.............A...A..A....',
    '............A.A..A.A.....',
    '.............Aa..Aa..A...',
    '..............Aa.Aa.A....',
    '...............aAaAa.....',
    '..............KKAAaKK....',
    '.............KBLKKKLBK...',
    '..............KLLLLBBK...',
    '...............KBBBBEBBK.',
    '...............KBBBBBBBKK',
    '..............KBBBCCBBKK.',
    '....KKKKKKKKKKLBBBCCKK...',
    '..KKBLLLLLLLLBBBBCCK.....',
    '.KWWKBBBBBBBBBBBCCK......',
    '.KWSKBBBBBBBBBBBCCK......',
    '..KKdBBBBBBBBBddCK.......',
    '...KddBBBBBBBBdddK.......',
    '....KddKKKKKKKddK........',
    '.....KBKKBK...KBKKBK.....',
    '.....KBKKBK...KBKKBK.....',
    '.....KHKKHK...KHKKHK.....',
    '.....KHK.KHK..KHK.KHK....',
    '.....KHK.KHK..KHK.KHK....',
    '.....KK...KK..KK...KK....',
  ],
  // Frame 2: Noble winter pause (head raised slightly to survey the woods)
  [
    '..............A...A..A...',
    '.............A.A..A.A....',
    '..............Aa..Aa..A..',
    '...............Aa.Aa.A...',
    '................aAaAa....',
    '...............KKAAaKK...',
    '..............KBLKKKLBK..',
    '...............KLLLLBBK..',
    '................KBBBBEBBK',
    '................KBBBBBBKK',
    '...............KBBBCCBBK.',
    '....KKKKKKKKKKKLBBCCCKK..',
    '..KKBLLLLLLLLBBBBCCKK....',
    '.KWWKBBBBBBBBBBBCCK......',
    '.KWSKBBBBBBBBBBBCCK......',
    '..KKdBBBBBBBBBddCK.......',
    '...KddBBBBBBBBdddK.......',
    '....KddKKKKKKKddK........',
    '....KBK..KBK..KBK..KBK...',
    '....KBK..KBK..KBK..KBK...',
    '....KHK..KHK..KHK..KHK...',
    '....KHK..KHK..KHK..KHK...',
    '....KHK..KHK..KHK..KHK...',
    '....KK...KK...KK...KK....',
  ],
];

export const WOODLAND_STAG_COLORS: ColorPalette = {
  K: '#1e293b', // Crisp dark slate outline
  A: '#d6c3a5', // Pale winter-bone branching antlers
  a: '#a38b6d', // Shaded antler tines
  B: '#8c5e3c', // Warm winter stag chestnut coat
  L: '#b07f59', // Moonlit ridge highlight
  d: '#633f26', // Deep shaded woodland flank
  C: '#e7d8c5', // Cream winter chest ruff
  W: '#ffffff', // Crisp white tail tuft
  S: '#cbd5e1', // Tail underside shadow
  H: '#334155', // Slender dark legs & hooves
  E: '#0f172a', // Dark eye & nose
};

export interface BakedWinterSprites extends BakedWinterSkySprites {
  readonly owlRightFrames: readonly HTMLCanvasElement[];
  readonly owlLeftFrames: readonly HTMLCanvasElement[];
  readonly foxRightFrames: readonly HTMLCanvasElement[];
  readonly foxLeftFrames: readonly HTMLCanvasElement[];
  readonly stagRightFrames: readonly HTMLCanvasElement[];
  readonly stagLeftFrames: readonly HTMLCanvasElement[];
}

export function bakeWinterSprites(pixelSize: number): BakedWinterSprites {
  const sky = bakeWinterSkySprites(pixelSize);
  return {
    ...sky,
    owlRightFrames: SNOWY_OWL_FRAMES.map((frame) =>
      bakeSpriteCanvas(frame, SNOWY_OWL_COLORS, pixelSize, false),
    ),
    owlLeftFrames: SNOWY_OWL_FRAMES.map((frame) =>
      bakeSpriteCanvas(frame, SNOWY_OWL_COLORS, pixelSize, true),
    ),
    foxRightFrames: WINTER_FOX_FRAMES.map((frame) =>
      bakeSpriteCanvas(frame, WINTER_FOX_COLORS, pixelSize, false),
    ),
    foxLeftFrames: WINTER_FOX_FRAMES.map((frame) =>
      bakeSpriteCanvas(frame, WINTER_FOX_COLORS, pixelSize, true),
    ),
    stagRightFrames: WOODLAND_STAG_FRAMES.map((frame) =>
      bakeSpriteCanvas(frame, WOODLAND_STAG_COLORS, pixelSize, false),
    ),
    stagLeftFrames: WOODLAND_STAG_FRAMES.map((frame) =>
      bakeSpriteCanvas(frame, WOODLAND_STAG_COLORS, pixelSize, true),
    ),
  };
}
