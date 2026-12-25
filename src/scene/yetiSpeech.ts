export type YetiSpeechKind = 'joke' | 'skifree' | 'lyric';

export interface YetiSpeechEntry {
  readonly id: string;
  readonly kind: YetiSpeechKind;
  readonly setup: string;
  readonly punchline?: string;
}

/**
 * Curated deck of 100 festive & nostalgic lines spoken by the SkiFree Yeti
 * in compact Midnight RPG pixel speech bubbles:
 * - 40 short Christmas jokes
 * - 20 SkiFree references
 * - 40 Christmas song & carol lyrics
 */
export const YETI_SPEECH_LINES: readonly YetiSpeechEntry[] = [
  // --- 40 Short Christmas Jokes ---
  {
    id: 'joke-three-gardens',
    kind: 'joke',
    setup: 'Why does Santa have 3 gardens?',
    punchline: 'So he can ho, ho, ho!',
  },
  {
    id: 'joke-frosted-flakes',
    kind: 'joke',
    setup: 'What do snowmen eat for breakfast?',
    punchline: 'Frosted Flakes!',
  },
  {
    id: 'joke-snowman-july',
    kind: 'joke',
    setup: 'What do you call a snowman in July?',
    punchline: 'A puddle!',
  },
  {
    id: 'joke-fleece-navidad',
    kind: 'joke',
    setup: 'How do sheep say Merry Christmas?',
    punchline: 'Fleece Navidad!',
  },
  {
    id: 'joke-elf-abet',
    kind: 'joke',
    setup: 'What do elves learn at school?',
    punchline: 'The elf-abet!',
  },
  {
    id: 'joke-wrap-music',
    kind: 'joke',
    setup: 'What kind of music do elves love?',
    punchline: 'Wrap music!',
  },
  {
    id: 'joke-holly-davidson',
    kind: 'joke',
    setup: 'What motorbike does Santa ride?',
    punchline: 'A Holly Davidson!',
  },
  {
    id: 'joke-black-belt',
    kind: 'joke',
    setup: 'Why is Santa so good at karate?',
    punchline: 'He has a black belt!',
  },
  {
    id: 'joke-claus-trophobia',
    kind: 'joke',
    setup: 'What does Santa fear in chimneys?',
    punchline: 'Claus-trophobia!',
  },
  {
    id: 'joke-saint-nickel-less',
    kind: 'joke',
    setup: 'What do you call a broke Santa?',
    punchline: 'Saint Nickel-less!',
  },
  {
    id: 'joke-on-the-house',
    kind: 'joke',
    setup: "How much did Santa's sleigh cost?",
    punchline: 'Nothing — on the house!',
  },
  {
    id: 'joke-santa-pause',
    kind: 'joke',
    setup: 'What do you call Santa taking a rest?',
    punchline: 'Santa Pause!',
  },
  {
    id: 'joke-picking-nose',
    kind: 'joke',
    setup: 'Why was the snowman eyeing carrots?',
    punchline: 'Picking his nose!',
  },
  {
    id: 'joke-meltdown',
    kind: 'joke',
    setup: 'Why was the little snowman upset?',
    punchline: 'He had a meltdown!',
  },
  {
    id: 'joke-horn-aments',
    kind: 'joke',
    setup: 'What do reindeer hang on trees?',
    punchline: 'Horn-aments!',
  },
  {
    id: 'joke-orna-mints',
    kind: 'joke',
    setup: "What's a Christmas tree's best sweet?",
    punchline: 'Orna-mints!',
  },
  {
    id: 'joke-slush-puppy',
    kind: 'joke',
    setup: "What's a snowman's favourite dog?",
    punchline: 'A slush puppy!',
  },
  {
    id: 'joke-santa-paws',
    kind: 'joke',
    setup: 'Who delivers presents to kittens?',
    punchline: 'Santa Paws!',
  },
  {
    id: 'joke-mince-spy',
    kind: 'joke',
    setup: 'What hides in the bakery at Christmas?',
    punchline: 'A mince spy!',
  },
  {
    id: 'joke-abdominal-snowman',
    kind: 'joke',
    setup: "What's a fit Yeti called?",
    punchline: 'An abdominal snowman!',
  },
  {
    id: 'joke-snowbank',
    kind: 'joke',
    setup: 'Where do snowmen keep their money?',
    punchline: 'In a snowbank!',
  },
  {
    id: 'joke-darth-vader',
    kind: 'joke',
    setup: 'How does Darth Vader know his gifts?',
    punchline: 'He feels his presents!',
  },
  {
    id: 'joke-subordinate-clauses',
    kind: 'joke',
    setup: "What do you call Santa's helpers?",
    punchline: 'Subordinate Clauses!',
  },
  {
    id: 'joke-drop-needles',
    kind: 'joke',
    setup: "Why can't Christmas trees knit?",
    punchline: 'They drop needles!',
  },
  {
    id: 'joke-ice-caps',
    kind: 'joke',
    setup: 'What do snowmen wear on their heads?',
    punchline: 'Ice caps!',
  },
  {
    id: 'joke-sleigh-you',
    kind: 'joke',
    setup: 'What do reindeer say before a joke?',
    punchline: 'This one will sleigh you!',
  },
  {
    id: 'joke-elfie',
    kind: 'joke',
    setup: 'Why did the elf take a photo?',
    punchline: 'For an elfie!',
  },
  {
    id: 'joke-cookie-sheets',
    kind: 'joke',
    setup: 'What do gingerbread men sleep on?',
    punchline: 'Cookie sheets!',
  },
  {
    id: 'joke-by-icicle',
    kind: 'joke',
    setup: 'How do snowmen get to work?',
    punchline: 'By icicle!',
  },
  {
    id: 'joke-shortbread',
    kind: 'joke',
    setup: "What's an elf's favourite biscuit?",
    punchline: 'Shortbread!',
  },
  {
    id: 'joke-penguin-wrappers',
    kind: 'joke',
    setup: "Why don't polar bears eat penguins?",
    punchline: "Can't unwrap them!",
  },
  {
    id: 'joke-elfish',
    kind: 'joke',
    setup: 'What do you call a greedy elf?',
    punchline: 'Elfish!',
  },
  {
    id: 'joke-low-elf-esteem',
    kind: 'joke',
    setup: "Why was Santa's helper feeling down?",
    punchline: 'Low elf-esteem!',
  },
  {
    id: 'joke-sandy-claws',
    kind: 'joke',
    setup: "What's a beach-loving Santa called?",
    punchline: 'Sandy Claws!',
  },
  {
    id: 'joke-rude-olph',
    kind: 'joke',
    setup: "What's a cheeky reindeer called?",
    punchline: 'Rude-olph!',
  },
  {
    id: 'joke-deep-pan-pizza',
    kind: 'joke',
    setup: "What's Santa's favourite pizza?",
    punchline: 'Deep pan, crisp & even!',
  },
  {
    id: 'joke-turkey-drumsticks',
    kind: 'joke',
    setup: 'Why did the turkey join the band?',
    punchline: 'He had the drumsticks!',
  },
  {
    id: 'joke-cross-mouse-cards',
    kind: 'joke',
    setup: 'What do angry mice send at Christmas?',
    punchline: 'Cross-mouse cards!',
  },
  {
    id: 'joke-too-deer',
    kind: 'joke',
    setup: 'Why did nobody buy Rudolph?',
    punchline: 'He was too deer!',
  },
  {
    id: 'joke-smell-carrots',
    kind: 'joke',
    setup: 'What did one snowman ask the other?',
    punchline: 'Do you smell carrots?',
  },

  // --- 20 SkiFree References ---
  {
    id: 'skifree-skiers',
    kind: 'skifree',
    setup: 'Seen any skiers lately?',
    punchline: 'Asking for a friend...',
  },
  {
    id: 'skifree-f-key',
    kind: 'skifree',
    setup: 'Never press the F key.',
    punchline: 'Trust me, it does nothing...',
  },
  {
    id: 'skifree-twin',
    kind: 'skifree',
    setup: 'Outran me with the F key?',
    punchline: 'Say hi to my twin!',
  },
  {
    id: 'skifree-2000m',
    kind: 'skifree',
    setup: 'Cozy screensaver you got.',
    punchline: "Don't ski past 2000m...",
  },
  {
    id: 'skifree-walking-slow',
    kind: 'skifree',
    setup: 'Why am I walking so slow?',
    punchline: "Nobody's on skis yet!",
  },
  {
    id: 'skifree-waving-arms',
    kind: 'skifree',
    setup: 'Why am I waving my arms like this?',
    punchline: 'Old habit after lunch...',
  },
  {
    id: 'skifree-toothpick',
    kind: 'skifree',
    setup: 'Got a spare toothpick?',
    punchline: 'No reason. Merry Christmas!',
  },
  {
    id: 'skifree-naughty-list-91',
    kind: 'skifree',
    setup: "I'm on the Naughty List.",
    punchline: "One little skier in '91...",
  },
  {
    id: 'skifree-windows-31',
    kind: 'skifree',
    setup: "Wait... this isn't Windows 3.1!",
    punchline: "Where's Minesweeper?!",
  },
  {
    id: 'skifree-truce',
    kind: 'skifree',
    setup: 'Christmas truce tonight.',
    punchline: 'Mince pies only. Mostly.',
  },
  {
    id: 'skifree-flaming-trees',
    kind: 'skifree',
    setup: 'Love the Christmas trees here!',
    punchline: 'Much nicer not on fire.',
  },
  {
    id: 'skifree-snowboarders',
    kind: 'skifree',
    setup: "Think I'm the menace?",
    punchline: 'Try dodging snowboarders!',
  },
  {
    id: 'skifree-rainbow-ramps',
    kind: 'skifree',
    setup: 'Hit any rainbow ramps?',
    punchline: 'Love it when dinner flips!',
  },
  {
    id: 'skifree-uphill',
    kind: 'skifree',
    setup: 'Skiing uphill? Clever!',
    punchline: 'I live up there too.',
  },
  {
    id: 'skifree-yellow-snow',
    kind: 'skifree',
    setup: 'Avoid the yellow snow.',
    punchline: 'SkiFree dogs taught me.',
  },
  {
    id: 'skifree-slalom-flags',
    kind: 'skifree',
    setup: 'No slalom flags out here?',
    punchline: 'How do I pace myself?',
  },
  {
    id: 'skifree-stump',
    kind: 'skifree',
    setup: 'A stump tripped my last snack.',
    punchline: 'I mean... festive hiker.',
  },
  {
    id: 'skifree-just-a-hug',
    kind: 'skifree',
    setup: 'Everyone runs when I wave!',
    punchline: 'I just want a hug...',
  },
  {
    id: 'skifree-ski-lift',
    kind: 'skifree',
    setup: 'No ski lift out here?',
    punchline: "Guess I'll walk then...",
  },
  {
    id: 'skifree-favourite-tree',
    kind: 'skifree',
    setup: 'My favourite helper on the slope?',
    punchline: 'That tree you just hit!',
  },

  // --- 40 Short Christmas Song & Carol Lyrics ---
  {
    id: 'lyric-frightful',
    kind: 'lyric',
    setup: '♪ The weather outside is frightful... ♪',
  },
  {
    id: 'lyric-in-dulci-jubilo',
    kind: 'lyric',
    setup: '♪ In dulci jubilo! ♪',
  },
  {
    id: 'lyric-winter-wonderland',
    kind: 'lyric',
    setup: '♪ Walking in a winter wonderland ♪',
  },
  {
    id: 'lyric-dashing-snow',
    kind: 'lyric',
    setup: '♪ Dashing through the snow... ♪',
  },
  {
    id: 'lyric-silent-night',
    kind: 'lyric',
    setup: '♪ Silent night, holy night ♪',
  },
  {
    id: 'lyric-chestnuts',
    kind: 'lyric',
    setup: '♪ Chestnuts roasting on an open fire ♪',
  },
  {
    id: 'lyric-deck-the-halls',
    kind: 'lyric',
    setup: '♪ Deck the halls with boughs of holly ♪',
  },
  {
    id: 'lyric-rudolph-nose',
    kind: 'lyric',
    setup: '♪ Rudolph, with your nose so bright ♪',
  },
  {
    id: 'lyric-wenceslas',
    kind: 'lyric',
    setup: '♪ Good King Wenceslas looked out ♪',
  },
  {
    id: 'lyric-bleak-midwinter',
    kind: 'lyric',
    setup: '♪ In the bleak midwinter... ♪',
  },
  {
    id: 'lyric-ding-dong',
    kind: 'lyric',
    setup: '♪ Ding dong merrily on high! ♪',
  },
  {
    id: 'lyric-o-come-faithful',
    kind: 'lyric',
    setup: '♪ O come, all ye faithful ♪',
  },
  {
    id: 'lyric-joy-to-world',
    kind: 'lyric',
    setup: '♪ Joy to the world! ♪',
  },
  {
    id: 'lyric-hark-angels',
    kind: 'lyric',
    setup: '♪ Hark! The herald angels sing ♪',
  },
  {
    id: 'lyric-merry-christmas',
    kind: 'lyric',
    setup: '♪ We wish you a Merry Christmas! ♪',
  },
  {
    id: 'lyric-five-gold-rings',
    kind: 'lyric',
    setup: '♪ Five gold rings! ♪',
  },
  {
    id: 'lyric-rockin-tree',
    kind: 'lyric',
    setup: "♪ Rockin' around the Christmas tree ♪",
  },
  {
    id: 'lyric-jingle-bell-rock',
    kind: 'lyric',
    setup: '♪ Jingle bell, jingle bell rock! ♪',
  },
  {
    id: 'lyric-driving-home',
    kind: 'lyric',
    setup: '♪ Driving home for Christmas... ♪',
  },
  {
    id: 'lyric-o-tannenbaum',
    kind: 'lyric',
    setup: '♪ O Tannenbaum, O Tannenbaum ♪',
  },
  {
    id: 'lyric-white-christmas',
    kind: 'lyric',
    setup: "♪ I'm dreaming of a white Christmas ♪",
  },
  {
    id: 'lyric-frosty-snowman',
    kind: 'lyric',
    setup: '♪ Frosty the Snowman was a jolly soul ♪',
  },
  {
    id: 'lyric-santa-comin',
    kind: 'lyric',
    setup: "♪ Santa Claus is comin' to town! ♪",
  },
  {
    id: 'lyric-walking-air',
    kind: 'lyric',
    setup: "♪ We're walking in the air... ♪",
  },
  {
    id: 'lyric-last-christmas',
    kind: 'lyric',
    setup: '♪ Last Christmas, I gave you my heart ♪',
  },
  {
    id: 'lyric-slade-merry-xmas',
    kind: 'lyric',
    setup: '♪ So here it is, Merry Christmas! ♪',
  },
  {
    id: 'lyric-christmas-every-day',
    kind: 'lyric',
    setup: '♪ I wish it could be Christmas every day ♪',
  },
  {
    id: 'lyric-wonderful-christmastime',
    kind: 'lyric',
    setup: '♪ Having a wonderful Christmastime ♪',
  },
  {
    id: 'lyric-snow-is-falling',
    kind: 'lyric',
    setup: '♪ Snow is falling, all around me ♪',
  },
  {
    id: 'lyric-all-i-want',
    kind: 'lyric',
    setup: '♪ All I want for Christmas is you! ♪',
  },
  {
    id: 'lyric-step-into-christmas',
    kind: 'lyric',
    setup: '♪ So step into Christmas! ♪',
  },
  {
    id: 'lyric-sleigh-bells-jingling',
    kind: 'lyric',
    setup: '♪ Hear those sleigh bells jingling ♪',
  },
  {
    id: 'lyric-most-wonderful-time',
    kind: 'lyric',
    setup: '♪ Most wonderful time of the year ♪',
  },
  {
    id: 'lyric-bells-ringing-out',
    kind: 'lyric',
    setup: '♪ Bells were ringing out for Christmas day ♪',
  },
  {
    id: 'lyric-god-rest-ye',
    kind: 'lyric',
    setup: '♪ God rest ye merry, gentlemen ♪',
  },
  {
    id: 'lyric-holly-and-ivy',
    kind: 'lyric',
    setup: '♪ The holly & the ivy ♪',
  },
  {
    id: 'lyric-star-of-wonder',
    kind: 'lyric',
    setup: '♪ Star of wonder, star of night ♪',
  },
  {
    id: 'lyric-o-holy-night',
    kind: 'lyric',
    setup: '♪ O holy night! O night divine! ♪',
  },
  {
    id: 'lyric-carol-of-bells',
    kind: 'lyric',
    setup: '♪ Hark how the bells, sweet silver bells ♪',
  },
  {
    id: 'lyric-away-in-manger',
    kind: 'lyric',
    setup: '♪ Away in a manger, no crib for a bed ♪',
  },
];

/**
 * Non-repeating shuffle-bag cycler so the Yeti cycles through all 100 jokes,
 * SkiFree references, and lyrics before repeating, and never repeats the
 * previous entry across reshuffle boundaries.
 */
export class YetiSpeechDeck {
  private readonly entries: readonly YetiSpeechEntry[];
  private bag: YetiSpeechEntry[] = [];
  private lastId: string | null = null;

  constructor(entries: readonly YetiSpeechEntry[] = YETI_SPEECH_LINES) {
    this.entries = entries;
  }

  public next(rng: () => number = Math.random): YetiSpeechEntry {
    if (this.entries.length === 0) {
      throw new Error('YetiSpeechDeck requires at least one speech entry.');
    }
    if (this.bag.length === 0) {
      this.refill(rng);
    }
    const picked = this.bag.pop()!;
    this.lastId = picked.id;
    return picked;
  }

  private refill(rng: () => number): void {
    const copy = [...this.entries];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = copy[i]!;
      copy[i] = copy[j]!;
      copy[j] = tmp;
    }
    // Avoid immediate back-to-back repeat across reshuffle boundary (bag pops from end)
    if (copy.length > 1 && this.lastId !== null && copy[copy.length - 1]!.id === this.lastId) {
      const tmp = copy[0]!;
      copy[0] = copy[copy.length - 1]!;
      copy[copy.length - 1] = tmp;
    }
    this.bag = copy;
  }
}
