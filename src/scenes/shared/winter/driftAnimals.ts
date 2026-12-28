import { isSpanNearBezel, type DisplayLayout } from '../../../engine/displayLayout.ts';
import type { SceneGrid } from '../../../engine/sceneGrid.ts';
import type { ColorPalette, SpriteMatrix } from '../../../engine/types.ts';
import { SHARED_WINTER_TUNING } from './config.ts';
import {
  ensureSnowDriftCache,
  evaluateForegroundCrestYAt,
  evaluateForegroundDriftClipRow,
  evaluateSnowDriftShadow,
  isHillCrestUnoccludedAt,
  lookupHillCrestY,
  type SnowDriftPattern,
} from './snowDrifts.ts';

export const DRIFT_ANIMAL_WIDTH = 15;
export const DRIFT_ANIMAL_MAX_WIDTH = 19;
export const DRIFT_ANIMAL_HEIGHT = 14;
export const DRIFT_ANIMAL_HALF_WIDTH = Math.floor(DRIFT_ANIMAL_WIDTH / 2);
export const DRIFT_ANIMAL_PAW_START_ROW = 11;
export const DRIFT_ANIMAL_PAW_END_ROW = 12;
export const DRIFT_ANIMAL_MAX_CLIP_SPAN = 2;
const DRIFT_ANIMAL_BG_JUNCTION_CLEARANCE = 6;

export type DriftAnimalFrameKey = 'idle' | 'twitch' | 'waggleL' | 'waggleR' | 'blink';

export type DriftAnimalSpeciesId =
  | 'bunny'
  | 'fox'
  | 'squirrel'
  | 'robin'
  | 'reindeer'
  | 'owl'
  | 'polarBear'
  | 'penguin'
  | 'mouse'
  | 'crocodile';

export interface DriftAnimalSpecies {
  readonly id: DriftAnimalSpeciesId;
  readonly name: string;
  readonly palette: ColorPalette;
  readonly frames: Readonly<Record<DriftAnimalFrameKey, SpriteMatrix>>;
}

export function getDriftAnimalWidth(species: DriftAnimalSpecies): number {
  return species.frames.idle[0]?.length ?? DRIFT_ANIMAL_WIDTH;
}

export interface DriftAnimalSpot {
  readonly layerIdx: number;
  readonly centerCol: number;
  readonly anchorCrestRow: number;
}

/**
 * 10 retro winter & Christmas pixel-art animals (9 standard 15x14 + the cheeky 19x14
 * Santa Crocodile, all with crisp #1e293b outline matching Snowman, Santa & Presents).
 */
export const DRIFT_ANIMAL_SPECIES: readonly DriftAnimalSpecies[] = [
  {
    id: 'bunny',
    name: 'Snow Bunny',
    palette: {
      K: '#1e293b',
      W: '#ffffff',
      C: '#f2ece4',
      S: '#d8cfc4',
      D: '#bfb5a8',
      P: '#fda4af',
      N: '#f43f5e',
      n: '#fb7185',
      E: '#0f172a',
    },
    frames: {
      idle: [
        '...KK.....KK...',
        '..KWPK...KPWK..',
        '..KCPK...KPCK..',
        '..KCPK...KPCK..',
        '...KCKKKKKCK...',
        '..KCCWWWWWCCK..',
        '.KSCWWWWWWWCSK.',
        '.KCWEWWWWWEWCK.',
        '.KSPWWWNWWWPSK.',
        '..KSCWWWWWWCSK.',
        '...KSSWWWWSSK..',
        '..KWWKCWWCKWWK.',
        '..KSSKSSSSKSSK.',
        '...KKKSSSSKKK..',
      ],
      twitch: [
        '...KK.....KK...',
        '..KWPK...KPWK..',
        '..KCPK...KPCK..',
        '..KCPK...KPCK..',
        '...KCKKKKKCK...',
        '..KCCWWWWWCCK..',
        '.KSCWWWWWWWCSK.',
        '.KCWEWWnWWEWCK.',
        '.KPPWWWWWWWPPK.',
        '..KSCWWWWWWCSK.',
        '...KSSWWWWSSK..',
        '..KWWKCWWCKWWK.',
        '..KSSKSSSSKSSK.',
        '...KKKSSSSKKK..',
      ],
      waggleL: [
        '..........KK...',
        '.KKK.....KPWK..',
        'KWWPK....KPCK..',
        '.KKCPK...KPCK..',
        '...KCKKKKKCK...',
        '..KCCWWWWWCCK..',
        '.KSCWWWWWWWCSK.',
        '.KCWEWWWWWEWCK.',
        '.KSPWWWNWWWPSK.',
        '..KSCWWWWWWCSK.',
        '...KSSWWWWSSK..',
        '..KWWKCWWCKWWK.',
        '..KSSKSSSSKSSK.',
        '...KKKSSSSKKK..',
      ],
      waggleR: [
        '...KK..........',
        '..KWPK.....KKK.',
        '..KCPK....KPWWK',
        '..KCPK...KPCKK.',
        '...KCKKKKKCK...',
        '..KCCWWWWWCCK..',
        '.KSCWWWWWWWCSK.',
        '.KCWEWWWWWEWCK.',
        '.KSPWWWNWWWPSK.',
        '..KSCWWWWWWCSK.',
        '...KSSWWWWSSK..',
        '..KWWKCWWCKWWK.',
        '..KSSKSSSSKSSK.',
        '...KKKSSSSKKK..',
      ],
      blink: [
        '...KK.....KK...',
        '..KWPK...KPWK..',
        '..KCPK...KPCK..',
        '..KCPK...KPCK..',
        '...KCKKKKKCK...',
        '..KCCWWWWWCCK..',
        '.KSCWWWWWWWCSK.',
        '.KCWKKWWWKKWCK.',
        '.KSPWWWNWWWPSK.',
        '..KSCWWWWWWCSK.',
        '...KSSWWWWSSK..',
        '..KWWKCWWCKWWK.',
        '..KSSKSSSSKSSK.',
        '...KKKSSSSKKK..',
      ],
    },
  },
  {
    id: 'fox',
    name: 'Red Fox',
    palette: {
      K: '#1e293b',
      O: '#ea580c',
      L: '#fb923c',
      d: '#c2410c',
      W: '#ffffff',
      S: '#e2e8f0',
      T: '#334155',
      t: '#475569',
      P: '#fed7aa',
      E: '#0f172a',
      N: '#0f172a',
    },
    frames: {
      idle: [
        '...............',
        '..KK.......KK..',
        '.KTTK.....KTTK.',
        '.KOPOK...KOPOK.',
        '.KOOOKKKKKOOOK.',
        '..KOOLOOOLOOK..',
        '.KOOLLLLLLLOOK.',
        '.KWOEOOOOOEOWK.',
        'KWWWOOWNWOOWWWK',
        '.KSWWWWWWWWWSK.',
        '..KKdWWWWWWdKK.',
        '..KKtKWWWWKtKK.',
        '..KTTKSSSSKTTK.',
        '...KKdWWWWdKK..',
      ],
      twitch: [
        '...............',
        '..KK.......KK..',
        '.KTTK.....KTTK.',
        '.KOPOK...KOPOK.',
        '.KOOOKKKKKOOOK.',
        '..KOOLOOOLOOK..',
        '.KOOLLLLLLLOOK.',
        '.KWOEOONOOEOWK.',
        'KWWWOOWWWOOWWWK',
        '.KSWWWWWWWWWSK.',
        '..KKdWWWWWWdKK.',
        '..KKtKWWWWKtKK.',
        '..KTTKSSSSKTTK.',
        '...KKdWWWWdKK..',
      ],
      waggleL: [
        '...............',
        '...........KK..',
        'KKK.......KTTK.',
        'KTTPK....KOPOK.',
        '.KOOOKKKKKOOOK.',
        '..KOOLOOOLOOK..',
        '.KOOLLLLLLLOOK.',
        '.KWOEOOOOOEOWK.',
        'KWWWOOWNWOOWWWK',
        '.KSWWWWWWWWWSK.',
        '..KKdWWWWWWdKK.',
        '..KKtKWWWWKtKK.',
        '..KTTKSSSSKTTK.',
        '...KKdWWWWdKK..',
      ],
      waggleR: [
        '...............',
        '..KK...........',
        '.KTTK.......KKK',
        '.KOPOK....KPTTK',
        '.KOOOKKKKKOOOK.',
        '..KOOLOOOLOOK..',
        '.KOOLLLLLLLOOK.',
        '.KWOEOOOOOEOWK.',
        'KWWWOOWNWOOWWWK',
        '.KSWWWWWWWWWSK.',
        '..KKdWWWWWWdKK.',
        '..KKtKWWWWKtKK.',
        '..KTTKSSSSKTTK.',
        '...KKdWWWWdKK..',
      ],
      blink: [
        '...............',
        '..KK.......KK..',
        '.KTTK.....KTTK.',
        '.KOPOK...KOPOK.',
        '.KOOOKKKKKOOOK.',
        '..KOOLOOOLOOK..',
        '.KOOLLLLLLLOOK.',
        '.KWKKOOOOOKKWK.',
        'KWWWOOWNWOOWWWK',
        '.KSWWWWWWWWWSK.',
        '..KKdWWWWWWdKK.',
        '..KKtKWWWWKtKK.',
        '..KTTKSSSSKTTK.',
        '...KKdWWWWdKK..',
      ],
    },
  },
  {
    id: 'squirrel',
    name: 'Winter Squirrel',
    palette: {
      K: '#1e293b',
      B: '#b45309',
      L: '#d97706',
      d: '#78350f',
      C: '#fef3c7',
      S: '#fde68a',
      P: '#f43f5e',
      p: '#fb7185',
      E: '#0f172a',
    },
    frames: {
      idle: [
        '...............',
        '.K.....K...KK..',
        '.KBK..KBK.KLLK.',
        '.KBLK.KLBKBLdK.',
        '..KBBBBBBKBLdK.',
        '.KBLBBBBBLKBdK.',
        '.KBELBBBBEKBdK.',
        'KSSBBBPBBBKBBK.',
        '.KSSCCCCCCKBBK.',
        '..KdCCCCCCKdK..',
        '..KKBCCCCBKK...',
        '.KKBKCCCCKBKK..',
        '.KLLKSSSSKLLK..',
        '..KKdBBBBdKK...',
      ],
      twitch: [
        '...............',
        '.K.....K...KK..',
        '.KBK..KBK.KLLK.',
        '.KBLK.KLBKBLdK.',
        '..KBBBBBBKBLdK.',
        '.KBLBBBBBLKBdK.',
        '.KBELBpBBEKBdK.',
        'KSSBBBBBBBKBBK.',
        '.KSSCCCCCCKBBK.',
        '..KdCCCCCCKdK..',
        '..KKBCCCCBKK...',
        '.KKBKCCCCKBKK..',
        '.KLLKSSSSKLLK..',
        '..KKdBBBBdKK...',
      ],
      waggleL: [
        '...............',
        'K......K....KK.',
        'KBK...KBK..KLLK',
        '.KBLK.KLBK.BLdK',
        '..KBBBBBBKKBLdK',
        '.KBLBBBBBLKBdK.',
        '.KBELBBBBEKBdK.',
        'KSSBBBPBBBKBBK.',
        '.KSSCCCCCCKBBK.',
        '..KdCCCCCCKdK..',
        '..KKBCCCCBKK...',
        '.KKBKCCCCKBKK..',
        '.KLLKSSSSKLLK..',
        '..KKdBBBBdKK...',
      ],
      waggleR: [
        '...............',
        '.K......K.KK...',
        '.KBK...KBKLLK..',
        '.KBLK.KLBKLdK..',
        '..KBBBBBBKBdK..',
        '.KBLBBBBBLKBK..',
        '.KBELBBBBEKBK..',
        'KSSBBBPBBBKBBK.',
        '.KSSCCCCCCKBBK.',
        '..KdCCCCCCKdK..',
        '..KKBCCCCBKK...',
        '.KKBKCCCCKBKK..',
        '.KLLKSSSSKLLK..',
        '..KKdBBBBdKK...',
      ],
      blink: [
        '...............',
        '.K.....K...KK..',
        '.KBK..KBK.KLLK.',
        '.KBLK.KLBKBLdK.',
        '..KBBBBBBKBLdK.',
        '.KBLBBBBBLKBdK.',
        '.KBKKBBBBKKBdK.',
        'KSSBBBPBBBKBBK.',
        '.KSSCCCCCCKBBK.',
        '..KdCCCCCCKdK..',
        '..KKBCCCCBKK...',
        '.KKBKCCCCKBKK..',
        '.KLLKSSSSKLLK..',
        '..KKdBBBBdKK...',
      ],
    },
  },
  {
    id: 'robin',
    name: 'Christmas Robin',
    palette: {
      K: '#1e293b',
      B: '#7c5338',
      L: '#a06f4e',
      d: '#573824',
      R: '#ef4444',
      r: '#f97316',
      C: '#f8fafc',
      S: '#e2e8f0',
      Y: '#f59e0b',
      y: '#fde047',
      E: '#0f172a',
    },
    frames: {
      idle: [
        '...............',
        '...............',
        '.....KKKKK.....',
        '...KKLLBBBKK...',
        '..KLLBBBBBBBK..',
        '..KBBRRRRRBBK..',
        '.KBBERRYRREBBK.',
        '.KddBRRYRRBddK.',
        '.KdBBRrRRrBBdK.',
        '.KddBRRRRRBddK.',
        '..KdKRRRRRKdK..',
        '..KKKCCRCCKKK..',
        '...KYKSSSKYK...',
        '....KKSSSKK....',
      ],
      twitch: [
        '...............',
        '.....KKKKK.....',
        '...KKLLBBBKK...',
        '..KLLBBBBBBBK..',
        '..KBBRRRRRBBK..',
        '.KBBERRyRREBBK.',
        '.KddBRRKRRBddK.',
        '.KdBBRrYrRBBdK.',
        '.KddBRRRRRBddK.',
        '..KdKRRRRRKdK..',
        '..KKKCCRCCKKK..',
        '...KYKSSSKYK...',
        '....KKSSSKK....',
        '....KKSSSKK....',
      ],
      waggleL: [
        '...............',
        '...............',
        '.....KKKKK.....',
        '...KKLLBBBKK...',
        '..KLLBBBBBBBK..',
        '..KBBRRRRRBBK..',
        '.KBBERRYRREBBK.',
        'KdddBRRYRRBddK.',
        'KdBBBRrRRrBBdK.',
        '.KKdBRRRRRBddK.',
        '..KdKRRRRRKdK..',
        '..KKKCCRCCKKK..',
        '...KYKSSSKYK...',
        '....KKSSSKK....',
      ],
      waggleR: [
        '...............',
        '...............',
        '.....KKKKK.....',
        '...KKLLBBBKK...',
        '..KLLBBBBBBBK..',
        '..KBBRRRRRBBK..',
        '.KBBERRYRREBBK.',
        '.KddBRRYRRBdddK',
        '.KdBBRrRRrBBBdK',
        '.KddBRRRRRBdKK.',
        '..KdKRRRRRKdK..',
        '..KKKCCRCCKKK..',
        '...KYKSSSKYK...',
        '....KKSSSKK....',
      ],
      blink: [
        '...............',
        '...............',
        '.....KKKKK.....',
        '...KKLLBBBKK...',
        '..KLLBBBBBBBK..',
        '..KBBRRRRRBBK..',
        '.KBBKKRYRKKBBK.',
        '.KddBRRYRRBddK.',
        '.KdBBRrRRrBBdK.',
        '.KddBRRRRRBddK.',
        '..KdKRRRRRKdK..',
        '..KKKCCRCCKKK..',
        '...KYKSSSKYK...',
        '....KKSSSKK....',
      ],
    },
  },
  {
    id: 'reindeer',
    name: 'Baby Reindeer',
    palette: {
      K: '#1e293b',
      A: '#6b3e1f',
      a: '#925c35',
      B: '#a16236',
      L: '#c68652',
      d: '#7c4622',
      C: '#fef3c7',
      S: '#e7d5b8',
      N: '#ef4444',
      n: '#fca5a5',
      H: '#334155',
      h: '#475569',
      E: '#0f172a',
    },
    frames: {
      idle: [
        '..A.A.....A.A..',
        '...AA.....AA...',
        '...aAKKKKKaA...',
        'KK..KLLLLLK..KK',
        'KCBKLLBBBLLKBCK',
        '.KKKBBBBBBBKKK.',
        '..KBEBBBBBBEBK.',
        '..KBBCCnNCCBBK.',
        '..KdCCCNNCCCdK.',
        '...KCSSSSSCCK..',
        '...KKdCCCdKK...',
        '..KKhKCCCKhKK..',
        '..KHHKSSSKHHK..',
        '...KKdBBBdKK...',
      ],
      twitch: [
        '..A.A.....A.A..',
        '...AA.....AA...',
        '...aAKKKKKaA...',
        'KK..KLLLLLK..KK',
        'KCBKLLBBBLLKBCK',
        '.KKKBBBBBBBKKK.',
        '..KBEBnnNBBEBK.',
        '..KBBCCNNCCBBK.',
        '..KdCCCCCCCCdK.',
        '...KCSSSSSCCK..',
        '...KKdCCCdKK...',
        '..KKhKCCCKhKK..',
        '..KHHKSSSKHHK..',
        '...KKdBBBdKK...',
      ],
      waggleL: [
        '..A.A.....A.A..',
        '...AA.....AA...',
        'KK.aAKKKKKaA...',
        'KCB.KLLLLLK..KK',
        '.KKKLLBBBLLKBCK',
        '...KBBBBBBBKKK.',
        '..KBEBBBBBBEBK.',
        '..KBBCCnNCCBBK.',
        '..KdCCCNNCCCdK.',
        '...KCSSSSSCCK..',
        '...KKdCCCdKK...',
        '..KKhKCCCKhKK..',
        '..KHHKSSSKHHK..',
        '...KKdBBBdKK...',
      ],
      waggleR: [
        '..A.A.....A.A..',
        '...AA.....AA...',
        '...aAKKKKKaA.KK',
        'KK..KLLLLLK.BCK',
        'KCBKLLBBBLLKKK.',
        '.KKKBBBBBBBK...',
        '..KBEBBBBBBEBK.',
        '..KBBCCnNCCBBK.',
        '..KdCCCNNCCCdK.',
        '...KCSSSSSCCK..',
        '...KKdCCCdKK...',
        '..KKhKCCCKhKK..',
        '..KHHKSSSKHHK..',
        '...KKdBBBdKK...',
      ],
      blink: [
        '..A.A.....A.A..',
        '...AA.....AA...',
        '...aAKKKKKaA...',
        'KK..KLLLLLK..KK',
        'KCBKLLBBBLLKBCK',
        '.KKKBBBBBBBKKK.',
        '..KBKKBBBKKBBK.',
        '..KBBCCnNCCBBK.',
        '..KdCCCNNCCCdK.',
        '...KCSSSSSCCK..',
        '...KKdCCCdKK...',
        '..KKhKCCCKhKK..',
        '..KHHKSSSKHHK..',
        '...KKdBBBdKK...',
      ],
    },
  },
  {
    id: 'owl',
    name: 'Snowy Owlet',
    palette: {
      K: '#1e293b',
      W: '#ffffff',
      C: '#f1f5f9',
      S: '#cbd5e1',
      D: '#64748b',
      G: '#facc15',
      g: '#f59e0b',
      E: '#0f172a',
    },
    frames: {
      idle: [
        '...............',
        '...............',
        '..KK.......KK..',
        '.KDDKKKKKKKDDK.',
        '.KCCSDCCCSDCCK.',
        '.KCWWWWWWWWWCK.',
        '.KCWGEWgWEGWCK.',
        '.KCWGGWgWGGWCK.',
        '.KSWWWWgWWWWSK.',
        '.KCDCCSSSCCDCK.',
        '..KSCDCWCDCSK..',
        '.KSDKCWWWCKDSK.',
        '.KSSKCSSSCKSSK.',
        '..KKSSCCCSSKK..',
      ],
      twitch: [
        '...............',
        '...............',
        '..KK.......KK..',
        '.KDDKKKKKKKDDK.',
        '.KCCSDCCCSDCCK.',
        '.KCWWWWWWWWWCK.',
        '.KCWGEWgWEGWCK.',
        '.KCWGGWKWGGWCK.',
        '.KSWWWWgWWWWSK.',
        '.KCDCCSSSCCDCK.',
        '..KSCDCWCDCSK..',
        '.KSDKCWWWCKDSK.',
        '.KSSKCSSSCKSSK.',
        '..KKSSCCCSSKK..',
      ],
      waggleL: [
        '...............',
        '.KK............',
        'KDDKK......KK..',
        '.KCCKKKKKKKDDK.',
        '.KCCSDCCCSDCCK.',
        '.KCWWWWWWWWWCK.',
        '.KCWGEWgWEGWCK.',
        '.KCWGGWgWGGWCK.',
        '.KSWWWWgWWWWSK.',
        '.KCDCCSSSCCDCK.',
        '..KSCDCWCDCSK..',
        '.KSDKCWWWCKDSK.',
        '.KSSKCSSSCKSSK.',
        '..KKSSCCCSSKK..',
      ],
      waggleR: [
        '...............',
        '............KK.',
        '..KK......KKDDK',
        '.KDDKKKKKKKCCK.',
        '.KCCSDCCCSDCCK.',
        '.KCWWWWWWWWWCK.',
        '.KCWGEWgWEGWCK.',
        '.KCWGGWgWGGWCK.',
        '.KSWWWWgWWWWSK.',
        '.KCDCCSSSCCDCK.',
        '..KSCDCWCDCSK..',
        '.KSDKCWWWCKDSK.',
        '.KSSKCSSSCKSSK.',
        '..KKSSCCCSSKK..',
      ],
      blink: [
        '...............',
        '...............',
        '..KK.......KK..',
        '.KDDKKKKKKKDDK.',
        '.KCCSDCCCSDCCK.',
        '.KCWWWWWWWWWCK.',
        '.KCWSSWgWSSWCK.',
        '.KCWKKWgWKKWCK.',
        '.KSWWWWgWWWWSK.',
        '.KCDCCSSSCCDCK.',
        '..KSCDCWCDCSK..',
        '.KSDKCWWWCKDSK.',
        '.KSSKCSSSCKSSK.',
        '..KKSSCCCSSKK..',
      ],
    },
  },
  {
    id: 'polarBear',
    name: 'Polar Bear Cub',
    palette: {
      K: '#1e293b',
      W: '#ffffff',
      C: '#eff6ff',
      S: '#cbd5e1',
      P: '#fda4af',
      N: '#0f172a',
      n: '#475569',
      E: '#0f172a',
      R: '#dc2626',
      r: '#ef4444',
      G: '#22c55e',
    },
    frames: {
      idle: [
        '...............',
        '...............',
        '..KKK.....KKK..',
        '.KCPKKKKKKKPCK.',
        '.KCSWWWWWWWSCK.',
        '..KCWWWWWWWWCK.',
        '.KSWEWWWWWWEWSK',
        '.KSPWCCNNCCWPSK',
        '.KSSWWCSSCWWSSK',
        '..KSWWWWWWWWCK.',
        '..KKRGrRrGrRKK.',
        '.KWWKRRRRRRKWWK',
        '.KSSKSSRRSSKSSK',
        '..KKSSWWWWSSKK.',
      ],
      twitch: [
        '...............',
        '...............',
        '..KKK.....KKK..',
        '.KCPKKKKKKKPCK.',
        '.KCSWWWWWWWSCK.',
        '..KCWWWWWWWWCK.',
        '.KSWEWCnnCWEWSK',
        '.KSPWWCSSCWWPSK',
        '.KSSWWWWWWWWSSK',
        '..KSWWWWWWWWCK.',
        '..KKRGrRrGrRKK.',
        '.KWWKRRRRRRKWWK',
        '.KSSKSSRRSSKSSK',
        '..KKSSWWWWSSKK.',
      ],
      waggleL: [
        '...............',
        '...............',
        '.KKK......KKK..',
        'KCPKKKKKKKKPCK.',
        '.KCSWWWWWWWSCK.',
        '..KCWWWWWWWWCK.',
        '.KSWEWWWWWWEWSK',
        '.KSPWCCNNCCWPSK',
        '.KSSWWCSSCWWSSK',
        '..KSWWWWWWWWCK.',
        '..KKRGrRrGrRKK.',
        '.KWWKRRRRRRKWWK',
        '.KSSKSSRRSSKSSK',
        '..KKSSWWWWSSKK.',
      ],
      waggleR: [
        '...............',
        '...............',
        '..KKK......KKK.',
        '.KCPKKKKKKKKPCK',
        '.KCSWWWWWWWSCK.',
        '..KCWWWWWWWWCK.',
        '.KSWEWWWWWWEWSK',
        '.KSPWCCNNCCWPSK',
        '.KSSWWCSSCWWSSK',
        '..KSWWWWWWWWCK.',
        '..KKRGrRrGrRKK.',
        '.KWWKRRRRRRKWWK',
        '.KSSKSSRRSSKSSK',
        '..KKSSWWWWSSKK.',
      ],
      blink: [
        '...............',
        '...............',
        '..KKK.....KKK..',
        '.KCPKKKKKKKPCK.',
        '.KCSWWWWWWWSCK.',
        '..KCWWWWWWWWCK.',
        '.KSWKKWWWWKKWSK',
        '.KSPWCCNNCCWPSK',
        '.KSSWWCSSCWWSSK',
        '..KSWWWWWWWWCK.',
        '..KKRGrRrGrRKK.',
        '.KWWKRRRRRRKWWK',
        '.KSSKSSRRSSKSSK',
        '..KKSSWWWWSSKK.',
      ],
    },
  },
  {
    id: 'penguin',
    name: 'Baby Penguin',
    palette: {
      K: '#1e293b',
      D: '#334155',
      M: '#64748b',
      L: '#94a3b8',
      W: '#ffffff',
      S: '#e2e8f0',
      O: '#f97316',
      Y: '#fbbf24',
      E: '#0f172a',
    },
    frames: {
      idle: [
        '...............',
        '...............',
        '....KKKKKKK....',
        '...KDDDDDDDK...',
        '..KDDWWDWWDDK..',
        '..KDWWWDWWWDK..',
        '..KDWEWOWEWDK..',
        '..KDWWWYWWWDK..',
        '..KMLWWWWWLMK..',
        '.KDMLLWWWLLMDK.',
        '.KDMMLWWWLMMDK.',
        '.KDDKMWWWKMDDK.',
        '..KKKSSWSSKKK..',
        '...KKMMWMMKK...',
      ],
      twitch: [
        '...............',
        '....KKKKKKK....',
        '...KDDDDDDDK...',
        '..KDDWWDWWDDK..',
        '..KDWWWDWWWDK..',
        '..KDWEWYWEWDK..',
        '..KDWWWKWWWDK..',
        '..KMLWWOWWLMK..',
        '.KDMLLWWWLLMDK.',
        '.KDMMLWWWLMMDK.',
        '.KDDKMWWWKMDDK.',
        '..KKKSSWSSKKK..',
        '...KKMMWMMKK...',
        '...KKMMWMMKK...',
      ],
      waggleL: [
        '...............',
        '...............',
        '....KKKKKKK....',
        '...KDDDDDDDK...',
        '..KDDWWDWWDDK..',
        '..KDWWWDWWWDK..',
        '..KDWEWOWEWDK..',
        'KKKDWWWYWWWDK..',
        'KDDMLWWWWWLMK..',
        '.KKMLLWWWLLMDK.',
        '..KMMLWWWLMMDK.',
        '..KKKMWWWKMDDK.',
        '...KKSSWSSKKK..',
        '...KKMMWMMKK...',
      ],
      waggleR: [
        '...............',
        '...............',
        '....KKKKKKK....',
        '...KDDDDDDDK...',
        '..KDDWWDWWDDK..',
        '..KDWWWDWWWDK..',
        '..KDWEWOWEWDK..',
        '..KDWWWYWWWDKKK',
        '..KMLWWWWWLMDDK',
        '.KDMLLWWWLLMKK.',
        '.KDMMLWWWLMMK..',
        '.KDDKMWWWKKK...',
        '..KKKSSWSSKK...',
        '...KKMMWMMKK...',
      ],
      blink: [
        '...............',
        '...............',
        '....KKKKKKK....',
        '...KDDDDDDDK...',
        '..KDDWWDWWDDK..',
        '..KDWWWDWWWDK..',
        '..KDWKKOKKWDK..',
        '..KDWWWYWWWDK..',
        '..KMLWWWWWLMK..',
        '.KDMLLWWWLLMDK.',
        '.KDMMLWWWLMMDK.',
        '.KDDKMWWWKMDDK.',
        '..KKKSSWSSKKK..',
        '...KKMMWMMKK...',
      ],
    },
  },
  {
    id: 'mouse',
    name: 'Woodland Mouse',
    palette: {
      K: '#1e293b',
      B: '#9a6b4c',
      L: '#c08e6b',
      d: '#6e472f',
      C: '#fef3c7',
      S: '#e7d5b8',
      P: '#fda4af',
      N: '#f43f5e',
      n: '#fb7185',
      W: '#94a3b8',
      E: '#0f172a',
    },
    frames: {
      idle: [
        '...............',
        '.KKKK.....KKKK.',
        'KBPBPK...KPBPBK',
        'KPPPBKKKKKBPPPK',
        'KPPBBLLLLLBBPPK',
        '.KKKBBBBBBBKKK.',
        '..KBEBLBLBBEBK.',
        'WWKBBBBBBBBBKWW',
        '.WKBBCCNCCBBKW.',
        '..KdCCCCCCCCdK.',
        '...KKBCCCCBKK..',
        '..KPPKCCCCKPPK.',
        '..KPPKSSSSKPPK.',
        '...KKdBBBBdKK..',
      ],
      twitch: [
        '...............',
        '.KKKK.....KKKK.',
        'KBPBPK...KPBPBK',
        'KPPPBKKKKKBPPPK',
        'KPPBBLLLLLBBPPK',
        '.KKKBBBBBBBKKK.',
        'WWKBEBLnLBBEBKW',
        '.WKBBBBBBBBBKW.',
        '..KBBCCCCCCBK..',
        '..KdCCCCCCCCdK.',
        '...KKBCCCCBKK..',
        '..KPPKCCCCKPPK.',
        '..KPPKSSSSKPPK.',
        '...KKdBBBBdKK..',
      ],
      waggleL: [
        '.KKKK..........',
        'KBPBPK....KKKK.',
        'KPPPBK...KPBPBK',
        '.KKKBKKKKKBPPPK',
        '..KBBLLLLLBBPPK',
        '..KKBBBBBBBKKK.',
        '..KBEBLBLBBEBK.',
        'WWKBBBBBBBBBKWW',
        '.WKBBCCNCCBBKW.',
        '..KdCCCCCCCCdK.',
        '...KKBCCCCBKK..',
        '..KPPKCCCCKPPK.',
        '..KPPKSSSSKPPK.',
        '...KKdBBBBdKK..',
      ],
      waggleR: [
        '..........KKKK.',
        '.KKKK....KPBPBK',
        'KBPBPK...KBPPPK',
        'KPPPBKKKKKBKKK.',
        'KPPBBLLLLLBBK..',
        '.KKKBBBBBBBKK..',
        '..KBEBLBLBBEBK.',
        'WWKBBBBBBBBBKWW',
        '.WKBBCCNCCBBKW.',
        '..KdCCCCCCCCdK.',
        '...KKBCCCCBKK..',
        '..KPPKCCCCKPPK.',
        '..KPPKSSSSKPPK.',
        '...KKdBBBBdKK..',
      ],
      blink: [
        '...............',
        '.KKKK.....KKKK.',
        'KBPBPK...KPBPBK',
        'KPPPBKKKKKBPPPK',
        'KPPBBLLLLLBBPPK',
        '.KKKBBBBBBBKKK.',
        '..KBKKBLBKKBBK.',
        'WWKBBBBBBBBBKWW',
        '.WKBBCCNCCBBKW.',
        '..KdCCCCCCCCdK.',
        '...KKBCCCCBKK..',
        '..KPPKCCCCKPPK.',
        '..KPPKSSSSKPPK.',
        '...KKdBBBBdKK..',
      ],
    },
  },
  {
    id: 'crocodile',
    name: 'Santa Crocodile',
    palette: {
      K: '#1e293b',
      G: '#22c55e',
      L: '#4ade80',
      d: '#15803d',
      Y: '#fef08a',
      y: '#facc15',
      W: '#ffffff',
      S: '#cbd5e1',
      R: '#dc2626',
      r: '#ef4444',
      P: '#fb7185',
      p: '#9f1239',
      E: '#0f172a',
    },
    frames: {
      idle: [
        '.......KKKK........',
        '.....KKrRRRK.......',
        '....KWSKRRrRK......',
        '....KSSKWWWWWKK....',
        '.....KKKSSWWWSSK...',
        '......KLLGGLLGK....',
        '.....KGWELGWEGKKKK.',
        '.....KGGGGGGLLLLGEK',
        '.KK..KGPGGGGGGGGGGK',
        'KdGK..KGGKGWKGWKGGK',
        '.KGLK.KdGGYYYYYYKK.',
        '.KdGLK.KGGKYYYYKGK.',
        '..KGGK.KGdKyyyyKdGK',
        '...KK...KKKddddKKK.',
      ],
      twitch: [
        '.......KKKK........',
        '.....KKrRRRK.......',
        '....KWSKRRrRK......',
        '....KSSKWWWWWKK....',
        '.....KKKSSWWWSSK...',
        '......KLLGGLLGKKKK.',
        '.....KGWELGWEGLLGEK',
        '.....KGGGGGGKWGWGWK',
        '.KK..KGPGGKpPpPK...',
        'KdGK..KGGKpPPpWKWK.',
        '.KGLK.KdGGGGGGGGKK.',
        '.KdGLK.KGGKYYYYKGK.',
        '..KGGK.KGdKyyyyKdGK',
        '...KK...KKKddddKKK.',
      ],
      waggleL: [
        '......KKKK.........',
        '....KKrRRRK........',
        '...KWSKRRrRK.......',
        '...KSSKWWWWWWK.....',
        '....KKKSSWWWSSK....',
        '......KLLGGLLGK....',
        '.....KGWELGWEGKKKK.',
        'KK...KGGGGGGLLLLGEK',
        'KdGK.KGPGGGGGGGGGGK',
        '.KGLK.KGGKGWKGWKGGK',
        '.KdGLKKdGGYYYYYYKK.',
        '..KGGK.KGGKYYYYKGK.',
        '..KdGK.KGdKyyyyKdGK',
        '...KK...KKKddddKKK.',
      ],
      waggleR: [
        '........KKKK.......',
        '......KKrRRRK......',
        '.....KWSKRRrRK.....',
        '.....KSSKWWWWWKK...',
        '......KKKSSWWWSSK..',
        '......KLLGGLLGK....',
        '.....KGWELGWEGKKKK.',
        '.....KGGGGGGLLLLGEK',
        '..KK.KGPGGGGGGGGGGK',
        '.KdGK.KGGKGWKGWKGGK',
        '..KGLKKdGGYYYYYYKK.',
        '..KdGKKKGGKYYYYKGK.',
        '..KGGK.KGdKyyyyKdGK',
        '...KK...KKKddddKKK.',
      ],
      blink: [
        '.......KKKK........',
        '.....KKrRRRK.......',
        '....KWSKRRrRK......',
        '....KSSKWWWWWKK....',
        '.....KKKSSWWWSSK...',
        '......KLLGGLLGK....',
        '.....KGKKLGKKGKKKK.',
        '.....KGGGGGGLLLLGEK',
        '.KK..KGPGGGGGGGGGGK',
        'KdGK..KGGKGWKGWKGGK',
        '.KGLK.KdGGYYYYYYKK.',
        '.KdGLK.KGGKYYYYKGK.',
        '..KGGK.KGdKyyyyKdGK',
        '...KK...KKKddddKKK.',
      ],
    },
  },
];

const WINTER_EXCLUDED_SPECIES = new Set<DriftAnimalSpeciesId>([
  'crocodile', // Santa Crocodile (Christmas-only)
  'robin',     // Christmas Robin (Christmas-only)
  'reindeer',  // Red-nosed Baby Reindeer (Christmas-only)
]);

/**
 * 7 non-holiday winter wildlife drift-peeking species for Pixel Winter
 * (Snow Bunny, Red Fox, Winter Squirrel, Snowy Owlet, Baby Penguin, Woodland Mouse,
 * and Polar Bear Cub wearing a cozy glacier-blue & frost-white winter scarf).
 */
export const WINTER_DRIFT_ANIMAL_SPECIES: readonly DriftAnimalSpecies[] = DRIFT_ANIMAL_SPECIES
  .filter((s) => !WINTER_EXCLUDED_SPECIES.has(s.id))
  .map((species) => {
    if (species.id !== 'polarBear') return species;
    return {
      ...species,
      palette: {
        ...species.palette,
        R: '#0284c7', // Cozy winter glacier-blue scarf
        r: '#38bdf8', // Bright frost-blue stripe
        G: '#e0f2fe', // Pale ice-white knit accent
      },
    };
  });

interface CompiledColorBatch {
  readonly color: string;
  readonly pixels: readonly { readonly sr: number; readonly sc: number }[];
}

type CompiledAnimalFrames = Readonly<Record<DriftAnimalFrameKey, readonly CompiledColorBatch[]>>;

function compileFrameBatches(
  sprite: SpriteMatrix,
  palette: ColorPalette,
): readonly CompiledColorBatch[] {
  const byColor = new Map<string, { sr: number; sc: number }[]>();

  for (let sr = 0; sr < sprite.length; sr++) {
    const rowStr = sprite[sr];
    if (!rowStr) continue;
    for (let sc = 0; sc < rowStr.length; sc++) {
      const ch = rowStr[sc];
      if (!ch || ch === '.') continue;
      const color = palette[ch];
      if (!color) continue;
      let list = byColor.get(color);
      if (!list) {
        list = [];
        byColor.set(color, list);
      }
      list.push({ sr, sc });
    }
  }

  return Array.from(byColor.entries(), ([color, pixels]) => ({ color, pixels }));
}

const compiledFramesCache = new WeakMap<DriftAnimalSpecies, CompiledAnimalFrames>();

function getCompiledFrames(species: DriftAnimalSpecies): CompiledAnimalFrames {
  let compiled = compiledFramesCache.get(species);
  if (!compiled) {
    compiled = {
      idle: compileFrameBatches(species.frames.idle, species.palette),
      twitch: compileFrameBatches(species.frames.twitch, species.palette),
      waggleL: compileFrameBatches(species.frames.waggleL, species.palette),
      waggleR: compileFrameBatches(species.frames.waggleR, species.palette),
      blink: compileFrameBatches(species.frames.blink, species.palette),
    };
    compiledFramesCache.set(species, compiled);
  }
  return compiled;
}

const ACTION_SCRIPT_FRAMES: readonly { readonly frame: DriftAnimalFrameKey; readonly frames: number }[] = [
  { frame: 'idle', frames: 26 },
  { frame: 'twitch', frames: 8 },
  { frame: 'idle', frames: 7 },
  { frame: 'twitch', frames: 9 },
  { frame: 'idle', frames: 20 },
  { frame: 'waggleL', frames: 13 },
  { frame: 'idle', frames: 7 },
  { frame: 'waggleR', frames: 13 },
  { frame: 'idle', frames: 7 },
  { frame: 'waggleL', frames: 11 },
  { frame: 'idle', frames: 22 },
  { frame: 'blink', frames: 9 },
  { frame: 'idle', frames: 20 },
  { frame: 'twitch', frames: 8 },
  { frame: 'idle', frames: 7 },
  { frame: 'twitch', frames: 9 },
  { frame: 'idle', frames: 24 },
];

const ACTION_SCRIPT_TOTAL_FRAMES = ACTION_SCRIPT_FRAMES.reduce((sum, step) => sum + step.frames, 0);

export function pickDriftAnimalFrame(stayElapsedFrames: number): DriftAnimalFrameKey {
  let cursor =
    ((stayElapsedFrames % ACTION_SCRIPT_TOTAL_FRAMES) + ACTION_SCRIPT_TOTAL_FRAMES) %
    ACTION_SCRIPT_TOTAL_FRAMES;
  for (const step of ACTION_SCRIPT_FRAMES) {
    if (cursor < step.frames) return step.frame;
    cursor -= step.frames;
  }
  return 'idle';
}

export function isValidDriftAnimalSpot(
  grid: SceneGrid,
  pattern: SnowDriftPattern,
  layerIdx: number,
  centerCol: number,
  layout?: DisplayLayout,
  existingSpots?: readonly DriftAnimalSpot[],
  spriteWidth = DRIFT_ANIMAL_WIDTH,
  maxClipSpan = DRIFT_ANIMAL_MAX_CLIP_SPAN,
): boolean {
  const halfWidth = Math.floor(spriteWidth / 2);
  const leftCol = centerCol - halfWidth;
  if (leftCol < 1 || leftCol + spriteWidth > grid.cols - 1) return false;

  if (layout && isSpanNearBezel(layout, centerCol, halfWidth, 1)) {
    return false;
  }

  let minClipRow = Infinity;
  let maxClipRow = -Infinity;
  let visibleGreyCols = 0;

  for (let sc = 0; sc < spriteWidth; sc++) {
    const c = leftCol + sc;
    if (!isHillCrestUnoccludedAt(pattern, layerIdx, c)) return false;

    const localCrestCeil = Math.ceil(
      grid.rows - 1 - evaluateForegroundCrestYAt(pattern, layerIdx, c),
    );
    if (localCrestCeil < DRIFT_ANIMAL_HEIGHT || localCrestCeil >= grid.rows) return false;
    if (grid.getAccumulation(localCrestCeil, c) === null) return false;

    const clipRow = evaluateForegroundDriftClipRow(pattern, layerIdx, c, grid.rows);
    if (clipRow < DRIFT_ANIMAL_HEIGHT || clipRow > grid.rows - 2) return false;

    if (
      grid.getAccumulation(clipRow, c) === null ||
      grid.getAccumulation(clipRow - 1, c) === null ||
      grid.getAccumulation(clipRow - 2, c) === null
    ) {
      return false;
    }

    if (evaluateSnowDriftShadow(pattern, localCrestCeil - 1, c, grid.rows) >= 0.25) {
      visibleGreyCols++;
    }

    if (clipRow < minClipRow) minClipRow = clipRow;
    if (clipRow > maxClipRow) maxClipRow = clipRow;
    if (maxClipRow - minClipRow > maxClipSpan) return false;
  }

  const clipSpan = maxClipRow - minClipRow;
  if (clipSpan > maxClipSpan) return false;

  const anchorCrestRow = Math.round(
    grid.rows - 1 - evaluateForegroundCrestYAt(pattern, layerIdx, centerCol),
  );
  const centerCrestCeil = Math.ceil(
    grid.rows - 1 - evaluateForegroundCrestYAt(pattern, layerIdx, centerCol),
  );
  if (evaluateSnowDriftShadow(pattern, centerCrestCeil - 1, centerCol, grid.rows) < 0.2) {
    return false;
  }
  if (visibleGreyCols < Math.ceil(spriteWidth * 0.7)) {
    return false;
  }

  const targetLayer = pattern.layers[layerIdx];
  if (targetLayer) {
    for (let m = layerIdx + 1; m < pattern.layers.length; m++) {
      const bg = pattern.layers[m]!;
      if (bg.minY > targetLayer.maxY + DRIFT_ANIMAL_BG_JUNCTION_CLEARANCE + 2) break;
      for (let sc = 0; sc < spriteWidth; sc++) {
        const c = leftCol + sc;
        const fgY = evaluateForegroundCrestYAt(pattern, layerIdx, c);
        const bgY = lookupHillCrestY(pattern, m, c);
        if (bgY > fgY - 0.5 && bgY < fgY + DRIFT_ANIMAL_BG_JUNCTION_CLEARANCE) {
          return false;
        }
      }
    }
  }

  const baseTopRow =
    maxClipRow - (clipSpan >= 2 ? DRIFT_ANIMAL_HEIGHT : DRIFT_ANIMAL_PAW_END_ROW + 1);
  if (baseTopRow < 0) return false;

  const minR = Math.max(0, baseTopRow);
  const maxR = Math.min(grid.rows - 1, maxClipRow);
  for (let r = minR; r <= maxR; r++) {
    for (let c = leftCol; c < leftCol + spriteWidth; c++) {
      if (grid.isForeground(r, c)) return false;
    }
  }

  if (existingSpots && existingSpots.length > 0) {
    const minDist = SHARED_WINTER_TUNING.driftAnimals.minSpacingCols;
    for (const other of existingSpots) {
      const dist = Math.hypot(centerCol - other.centerCol, anchorCrestRow - other.anchorCrestRow);
      if (dist < minDist) return false;
    }
  }

  return true;
}

export function findVisibleDriftAnimalSpots(
  grid: SceneGrid,
  pattern: SnowDriftPattern,
  layout?: DisplayLayout,
  existingSpots?: readonly DriftAnimalSpot[],
  colOffset = 0,
  spriteWidth = DRIFT_ANIMAL_WIDTH,
  maxClipSpan = DRIFT_ANIMAL_MAX_CLIP_SPAN,
  maxSpots = Infinity,
): DriftAnimalSpot[] {
  const spots: DriftAnimalSpot[] = [];
  if (grid.cols < spriteWidth + 4 || grid.rows < DRIFT_ANIMAL_HEIGHT + 4) {
    return spots;
  }

  ensureSnowDriftCache(pattern, grid.cols);

  const halfWidth = Math.floor(spriteWidth / 2);
  const startCol = halfWidth + 1 + (((colOffset % 3) + 3) % 3);
  const endCol = grid.cols - halfWidth - 2;
  const maxVisibleY = grid.rows - DRIFT_ANIMAL_HEIGHT + 2;

  for (let layerIdx = 0; layerIdx < pattern.layers.length; layerIdx++) {
    const layer = pattern.layers[layerIdx]!;
    if (layer.minY > maxVisibleY) break;
    if (layer.maxY < 2) continue;

    for (let c = startCol; c <= endCol; c += 3) {
      if (
        isValidDriftAnimalSpot(
          grid,
          pattern,
          layerIdx,
          c,
          layout,
          existingSpots,
          spriteWidth,
          maxClipSpan,
        )
      ) {
        const anchorCrestRow = Math.round(
          grid.rows - 1 - evaluateForegroundCrestYAt(pattern, layerIdx, c),
        );
        spots.push({ layerIdx, centerCol: c, anchorCrestRow });
        if (spots.length >= maxSpots) return spots;
      }
    }
  }

  return spots;
}

function pickRandomDriftAnimalSpot(
  grid: SceneGrid,
  pattern: SnowDriftPattern,
  layout: DisplayLayout | undefined,
  existingSpots: readonly DriftAnimalSpot[],
  colOffset: number,
  spriteWidth: number,
  maxClipSpan: number,
  rng: () => number,
): DriftAnimalSpot | null {
  if (grid.cols < spriteWidth + 4 || grid.rows < DRIFT_ANIMAL_HEIGHT + 4) {
    return null;
  }

  ensureSnowDriftCache(pattern, grid.cols);

  const halfWidth = Math.floor(spriteWidth / 2);
  const minCol = halfWidth + 1;
  const maxCol = grid.cols - halfWidth - 2;
  if (maxCol < minCol) return null;

  const maxVisibleY = grid.rows - DRIFT_ANIMAL_HEIGHT + 2;
  const candidateLayers: number[] = [];
  for (let layerIdx = 0; layerIdx < pattern.layers.length; layerIdx++) {
    const layer = pattern.layers[layerIdx]!;
    if (layer.minY > maxVisibleY) break;
    if (layer.maxY < 2) continue;
    candidateLayers.push(layerIdx);
  }
  if (candidateLayers.length === 0) return null;

  const colSpan = maxCol - minCol + 1;
  for (let attempt = 0; attempt < 96; attempt++) {
    const layerIdx = candidateLayers[Math.floor(rng() * candidateLayers.length)]!;
    const c = minCol + Math.floor(rng() * colSpan);
    if (
      isValidDriftAnimalSpot(
        grid,
        pattern,
        layerIdx,
        c,
        layout,
        existingSpots,
        spriteWidth,
        maxClipSpan,
      )
    ) {
      const anchorCrestRow = Math.round(
        grid.rows - 1 - evaluateForegroundCrestYAt(pattern, layerIdx, c),
      );
      return { layerIdx, centerCol: c, anchorCrestRow };
    }
  }

  const spots = findVisibleDriftAnimalSpots(
    grid,
    pattern,
    layout,
    existingSpots,
    colOffset,
    spriteWidth,
    maxClipSpan,
  );
  if (spots.length === 0) return null;
  return spots[Math.floor(rng() * spots.length)]!;
}

export interface ExposedDriftAnimal {
  readonly id: number;
  readonly speciesId: DriftAnimalSpeciesId;
  readonly name: string;
  readonly layerIdx: number;
  readonly centerCol: number;
  readonly anchorCrestRow: number;
}

interface ActiveDriftAnimal {
  readonly id: number;
  readonly species: DriftAnimalSpecies;
  readonly width: number;
  readonly layerIdx: number;
  readonly centerCol: number;
  readonly leftCol: number;
  readonly anchorCrestRow: number;
  readonly baseTopRow: number;
  readonly clipRows: readonly number[];
  readonly flipX: boolean;
  readonly popUpFrames: number;
  stayFrames: number;
  popDownFrames: number;
  readonly scriptOffset: number;
  ageFrames: number;
  scared: boolean;
}

export class DriftAnimalSystem {
  private pixelSize: number;
  private readonly speciesList: readonly DriftAnimalSpecies[];
  private readonly speciesById: ReadonlyMap<DriftAnimalSpeciesId, DriftAnimalSpecies>;
  private activeAnimals: ActiveDriftAnimal[] = [];
  private nextAnimalId = 1;
  private speciesBag: DriftAnimalSpeciesId[] = [];
  private lastSpawnedSpeciesId: DriftAnimalSpeciesId | null = null;
  private hasSeenVisibleDrift = false;
  private probeCooldownFrames = 0;
  private spawnTimerFrames = 0;
  private pendingPairTimerFrames = 0;

  constructor(
    pixelSize: number,
    speciesList: readonly DriftAnimalSpecies[] = DRIFT_ANIMAL_SPECIES,
  ) {
    this.pixelSize = pixelSize;
    this.speciesList = speciesList.length > 0 ? speciesList : DRIFT_ANIMAL_SPECIES;
    this.speciesById = new Map(this.speciesList.map((s) => [s.id, s]));
    this.resetCycle();
  }

  public setPixelScale(pixelSize: number): void {
    this.pixelSize = pixelSize;
  }

  public getAvailableSpecies(): readonly DriftAnimalSpecies[] {
    return this.speciesList;
  }

  public resetCycle(): void {
    const cfg = SHARED_WINTER_TUNING.driftAnimals;
    this.activeAnimals = [];
    this.hasSeenVisibleDrift = false;
    this.probeCooldownFrames = 30;
    this.spawnTimerFrames =
      cfg.initialDelayMinFrames + Math.floor(Math.random() * cfg.initialDelayRangeFrames);
    this.pendingPairTimerFrames = 0;
  }

  public getActiveCount(): number {
    return this.activeAnimals.length;
  }

  public getActiveNames(): string[] {
    return this.activeAnimals.map((a) => a.species.name);
  }

  public getActiveSpots(): DriftAnimalSpot[] {
    return this.activeAnimals.map((a) => ({
      layerIdx: a.layerIdx,
      centerCol: a.centerCol,
      anchorCrestRow: a.anchorCrestRow,
    }));
  }

  /** Returns peeking critters currently visible above their drift crest (not yet ducking down). */
  public getExposedAnimals(): ExposedDriftAnimal[] {
    const out: ExposedDriftAnimal[] = [];
    for (const a of this.activeAnimals) {
      if (a.scared) continue;
      if (
        a.ageFrames >= Math.floor(a.popUpFrames * 0.35) &&
        a.ageFrames < a.popUpFrames + a.stayFrames
      ) {
        out.push({
          id: a.id,
          speciesId: a.species.id,
          name: a.species.name,
          layerIdx: a.layerIdx,
          centerCol: a.centerCol,
          anchorCrestRow: a.anchorCrestRow,
        });
      }
    }
    return out;
  }

  /**
   * Startles an exposed peeking animal so it ducks briskly back behind its snowdrift
   * from its current height with zero visual jump.
   */
  public scareAnimalById(animalId: number): boolean {
    const animal = this.activeAnimals.find((a) => a.id === animalId);
    if (!animal || animal.scared) return false;
    if (animal.ageFrames >= animal.popUpFrames + animal.stayFrames) return false;

    const fastDuckFrames = 12; // ~0.2s quick startled duck-down
    let currentHideRatio = 0;
    if (animal.ageFrames < animal.popUpFrames) {
      const t = animal.ageFrames / Math.max(1, animal.popUpFrames);
      const eased = 1 - Math.pow(1 - t, 3);
      currentHideRatio = 1 - eased;
    }

    animal.scared = true;
    animal.stayFrames = 0;
    animal.popDownFrames = fastDuckFrames;
    // Match `eased = t * t = currentHideRatio` so ducking begins seamlessly at exact current row
    const duckProgress = Math.sqrt(Math.max(0, Math.min(1, currentHideRatio)));
    animal.ageFrames = animal.popUpFrames + Math.floor(duckProgress * fastDuckFrames);
    return true;
  }

  public triggerNow(
    grid: SceneGrid,
    driftPattern: SnowDriftPattern,
    layout?: DisplayLayout,
    forcedSpeciesId?: DriftAnimalSpeciesId,
    rng: () => number = Math.random,
  ): string {
    const cfg = SHARED_WINTER_TUNING.driftAnimals;
    if (this.activeAnimals.length >= cfg.maxActive) {
      this.activeAnimals.shift();
    }

    const spawned = this.spawnAnimal(grid, driftPattern, layout, forcedSpeciesId, rng);
    if (!spawned) {
      return 'No visible snow drift lines yet (try Fill Snow 35%+)';
    }

    this.hasSeenVisibleDrift = true;
    this.spawnTimerFrames =
      cfg.spawnIntervalMinFrames + Math.floor(rng() * cfg.spawnIntervalRangeFrames);
    return `${spawned.species.name} popped up from a drift!`;
  }

  public step(
    grid: SceneGrid,
    driftPattern: SnowDriftPattern,
    layout?: DisplayLayout,
    rng: () => number = Math.random,
  ): void {
    const cfg = SHARED_WINTER_TUNING.driftAnimals;

    for (let i = this.activeAnimals.length - 1; i >= 0; i--) {
      const a = this.activeAnimals[i]!;
      a.ageFrames++;
      if (a.ageFrames >= a.popUpFrames + a.stayFrames + a.popDownFrames) {
        this.activeAnimals.splice(i, 1);
      }
    }

    if (this.pendingPairTimerFrames > 0) {
      this.pendingPairTimerFrames--;
      if (this.pendingPairTimerFrames === 0 && this.activeAnimals.length < cfg.maxActive) {
        this.spawnAnimal(grid, driftPattern, layout, undefined, rng);
      }
    }

    if (!this.hasSeenVisibleDrift) {
      if (this.probeCooldownFrames > 0) {
        this.probeCooldownFrames--;
        return;
      }
      this.probeCooldownFrames = 60;
      if (grid.getFillRatio() < 0.02) return;
      const spots = findVisibleDriftAnimalSpots(
        grid,
        driftPattern,
        layout,
        undefined,
        Math.floor(rng() * 3),
        DRIFT_ANIMAL_WIDTH,
        DRIFT_ANIMAL_MAX_CLIP_SPAN,
        1,
      );
      if (spots.length > 0) {
        this.hasSeenVisibleDrift = true;
        this.spawnTimerFrames =
          cfg.initialDelayMinFrames + Math.floor(rng() * cfg.initialDelayRangeFrames);
      }
      return;
    }

    if (this.spawnTimerFrames > 0) {
      this.spawnTimerFrames--;
      return;
    }

    if (this.activeAnimals.length >= cfg.maxActive) {
      this.spawnTimerFrames = 60;
      return;
    }

    const spawned = this.spawnAnimal(grid, driftPattern, layout, undefined, rng);
    if (!spawned) {
      this.spawnTimerFrames = 120;
      return;
    }

    this.spawnTimerFrames =
      cfg.spawnIntervalMinFrames + Math.floor(rng() * cfg.spawnIntervalRangeFrames);

    if (
      this.activeAnimals.length < cfg.maxActive &&
      this.pendingPairTimerFrames <= 0 &&
      rng() < cfg.pairChance
    ) {
      this.pendingPairTimerFrames =
        cfg.pairStaggerMinFrames + Math.floor(rng() * cfg.pairStaggerRangeFrames);
    }
  }

  public render(ctx: CanvasRenderingContext2D, grid: SceneGrid): void {
    if (this.activeAnimals.length === 0) return;
    const ps = this.pixelSize;

    for (const animal of this.activeAnimals) {
      let hideRows = 0;
      let frameKey: DriftAnimalFrameKey = 'idle';

      if (animal.ageFrames < animal.popUpFrames) {
        const t = animal.ageFrames / Math.max(1, animal.popUpFrames);
        const eased = 1 - Math.pow(1 - t, 3);
        hideRows = Math.round((1 - eased) * DRIFT_ANIMAL_HEIGHT);
      } else if (animal.ageFrames < animal.popUpFrames + animal.stayFrames) {
        hideRows = 0;
        frameKey = pickDriftAnimalFrame(animal.ageFrames - animal.popUpFrames + animal.scriptOffset);
      } else {
        const t =
          (animal.ageFrames - animal.popUpFrames - animal.stayFrames) /
          Math.max(1, animal.popDownFrames);
        const eased = t * t;
        hideRows = Math.round(eased * DRIFT_ANIMAL_HEIGHT);
      }

      if (hideRows >= DRIFT_ANIMAL_HEIGHT) continue;

      const batches = getCompiledFrames(animal.species)[frameKey];
      const topRow = animal.baseTopRow + hideRows;

      for (let b = 0; b < batches.length; b++) {
        const batch = batches[b]!;
        let styleApplied = false;

        for (let p = 0; p < batch.pixels.length; p++) {
          const px = batch.pixels[p]!;
          const drawSc = animal.flipX ? animal.width - 1 - px.sc : px.sc;
          const gc = animal.leftCol + drawSc;
          const gr = topRow + px.sr;
          if (gc < 0 || gc >= grid.cols || gr < 0 || gr >= grid.rows) continue;
          if (grid.isForeground(gr, gc)) continue;

          const clipRow = animal.clipRows[drawSc] ?? animal.anchorCrestRow;
          if (gr >= clipRow) continue;

          if (!styleApplied) {
            ctx.fillStyle = batch.color;
            styleApplied = true;
          }
          ctx.fillRect(gc * ps, gr * ps, ps, ps);
        }
      }
    }
  }

  private ensureSpeciesBag(rng: () => number): void {
    if (this.speciesBag.length > 0) return;
    this.speciesBag = this.speciesList.map((s) => s.id);
    for (let i = this.speciesBag.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = this.speciesBag[i]!;
      this.speciesBag[i] = this.speciesBag[j]!;
      this.speciesBag[j] = tmp;
    }
  }

  private findCandidateBagIndex(maxWidth?: number): number {
    const activeIds = new Set(this.activeAnimals.map((a) => a.species.id));
    const fitsWidth = (id: DriftAnimalSpeciesId): boolean => {
      const sp = this.speciesById.get(id);
      if (!sp) return false;
      return maxWidth === undefined || getDriftAnimalWidth(sp) <= maxWidth;
    };

    let pickIdx = this.speciesBag.findIndex(
      (id) => !activeIds.has(id) && id !== this.lastSpawnedSpeciesId && fitsWidth(id),
    );
    if (pickIdx < 0) {
      pickIdx = this.speciesBag.findIndex((id) => !activeIds.has(id) && fitsWidth(id));
    }
    if (pickIdx < 0) {
      pickIdx = this.speciesBag.findIndex((id) => fitsWidth(id));
    }
    return pickIdx;
  }

  private spawnAnimal(
    grid: SceneGrid,
    driftPattern: SnowDriftPattern,
    layout: DisplayLayout | undefined,
    forcedSpeciesId: DriftAnimalSpeciesId | undefined,
    rng: () => number,
  ): ActiveDriftAnimal | null {
    const cfg = SHARED_WINTER_TUNING.driftAnimals;
    if (this.activeAnimals.length >= cfg.maxActive) return null;

    const existingSpots = this.getActiveSpots();
    const colOffset = Math.floor(rng() * 3);

    let species: DriftAnimalSpecies;
    let bagIdxToConsume = -1;

    const forced = forcedSpeciesId ? this.speciesById.get(forcedSpeciesId) : undefined;
    if (forced) {
      species = forced;
    } else {
      this.ensureSpeciesBag(rng);
      bagIdxToConsume = this.findCandidateBagIndex();
      if (bagIdxToConsume < 0) return null;
      species = this.speciesById.get(this.speciesBag[bagIdxToConsume]!)!;
    }

    let width = getDriftAnimalWidth(species);
    let chosenSpot = pickRandomDriftAnimalSpot(
      grid,
      driftPattern,
      layout,
      existingSpots,
      colOffset,
      width,
      DRIFT_ANIMAL_MAX_CLIP_SPAN,
      rng,
    );

    if (!chosenSpot) {
      chosenSpot = pickRandomDriftAnimalSpot(
        grid,
        driftPattern,
        layout,
        existingSpots,
        colOffset,
        width,
        DRIFT_ANIMAL_MAX_CLIP_SPAN + 1,
        rng,
      );
    }

    if (!chosenSpot && width > DRIFT_ANIMAL_WIDTH && !forcedSpeciesId) {
      const narrowIdx = this.findCandidateBagIndex(DRIFT_ANIMAL_WIDTH);
      if (narrowIdx >= 0) {
        species = this.speciesById.get(this.speciesBag[narrowIdx]!)!;
        bagIdxToConsume = narrowIdx;
        width = getDriftAnimalWidth(species);
        chosenSpot = pickRandomDriftAnimalSpot(
          grid,
          driftPattern,
          layout,
          existingSpots,
          colOffset,
          width,
          DRIFT_ANIMAL_MAX_CLIP_SPAN,
          rng,
        );
        if (!chosenSpot) {
          chosenSpot = pickRandomDriftAnimalSpot(
            grid,
            driftPattern,
            layout,
            existingSpots,
            colOffset,
            width,
            DRIFT_ANIMAL_MAX_CLIP_SPAN + 1,
            rng,
          );
        }
      }
    }

    if (!chosenSpot) return null;

    if (bagIdxToConsume >= 0) {
      this.speciesBag.splice(bagIdxToConsume, 1);
    }
    this.lastSpawnedSpeciesId = species.id;

    const halfWidth = Math.floor(width / 2);
    const leftCol = chosenSpot.centerCol - halfWidth;

    const clipRows: number[] = new Array<number>(width);
    let minClipRow = Infinity;
    let maxClipRow = -Infinity;
    for (let sc = 0; sc < width; sc++) {
      const clipRow = evaluateForegroundDriftClipRow(
        driftPattern,
        chosenSpot.layerIdx,
        leftCol + sc,
        grid.rows,
      );
      clipRows[sc] = clipRow;
      if (clipRow < minClipRow) minClipRow = clipRow;
      if (clipRow > maxClipRow) maxClipRow = clipRow;
    }

    const clipSpan = maxClipRow - minClipRow;
    const baseTopRow =
      maxClipRow - (clipSpan >= 2 ? DRIFT_ANIMAL_HEIGHT : DRIFT_ANIMAL_PAW_END_ROW + 1);

    const active: ActiveDriftAnimal = {
      id: this.nextAnimalId++,
      species,
      width,
      layerIdx: chosenSpot.layerIdx,
      centerCol: chosenSpot.centerCol,
      leftCol,
      anchorCrestRow: chosenSpot.anchorCrestRow,
      baseTopRow,
      clipRows,
      flipX: rng() < 0.5,
      popUpFrames: cfg.popUpFrames,
      stayFrames: cfg.stayMinFrames + Math.floor(rng() * cfg.stayRangeFrames),
      popDownFrames: cfg.popDownFrames,
      scriptOffset: Math.floor(rng() * 4) * 9,
      ageFrames: 0,
      scared: false,
    };

    this.activeAnimals.push(active);
    return active;
  }
}
