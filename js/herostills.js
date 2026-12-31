// The concert pages' hero stills (pages.js, startEventHero): which shows have one baked in
// assets/hero/events/<id>.webp (HERO_STILL_W wide), <id>-1920.webp and <id>-1280.webp, and the version that
// goes on their address, so a re-bake reaches every visitor at once. The list is written by
// scripts/bake-heroes.mjs; a show missing from it gets its still drawn in the browser instead.
export const HERO_STILL_W = 2520;
export const HERO_STILLS = {
  'evt-5sos-jakarta': '68f7bd19',
  'evt-bigbang-1': '8cb8b31d',
  'evt-bigbang-2': 'f8c2c89e',
  'evt-bocelli-jakarta': '88ca490d',
  'evt-boynextdoor-jakarta': '512455e9',
  'evt-boyz2men-dewa19': '67b0cb2d',
  'evt-bts-arirang-1': '289160b4',
  'evt-bts-arirang-2': '59f32b20',
  'evt-bts-arirang-3': '301f14c8',
  'evt-byon-grandprix': '9009a01a',
  'evt-enhypen-jakarta': '8b4c3898',
  'evt-gnr-jakarta': '8bbabe28',
  'evt-jkt48-15th': 'cc988cd0',
  'evt-m2m-jakarta': '26890395',
  'evt-maroon5-jakarta': '6b5bf079',
  'evt-mcr-jakarta': '56f3c51b',
  'evt-nancy-ajram': '43f899a6',
  'evt-nflying-jakarta': 'b107dcba',
  'evt-simpleplan-jakarta': 'dd564195',
  'evt-thescript-jakarta': '4efc5ae3',
  'evt-westlife-jakarta': '537fc2b5',
};
