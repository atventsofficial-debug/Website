// The concert pages' hero stills (pages.js, startEventHero): which shows have one baked in
// assets/hero/events/<id>.webp (HERO_STILL_W wide), <id>-1920.webp and <id>-1280.webp, and the version that
// goes on their address, so a re-bake reaches every visitor at once. The list is written by
// scripts/bake-heroes.mjs; a show missing from it gets its still drawn in the browser instead.
export const HERO_STILL_W = 2520;
export const HERO_STILLS = {
  'evt-5sos-jakarta': '9c0303ff',
  'evt-bigbang-1': 'a4c23d8c',
  'evt-bigbang-2': '4c79fbb6',
  'evt-bocelli-jakarta': '4a5717cb',
  'evt-boynextdoor-jakarta': '534fc1b3',
  'evt-boyz2men-dewa19': 'd109e46e',
  'evt-bts-arirang-1': '0c2ff405',
  'evt-bts-arirang-2': '23a23bdd',
  'evt-bts-arirang-3': '4d8e3b7a',
  'evt-byon-grandprix': '87b29851',
  'evt-enhypen-jakarta': '0564fc0b',
  'evt-gnr-jakarta': '32cf3556',
  'evt-jkt48-15th': '2da4e039',
  'evt-m2m-jakarta': 'd1cc65c4',
  'evt-maroon5-jakarta': '82ce6dab',
  'evt-mcr-jakarta': 'c3ddd770',
  'evt-nancy-ajram': '00d2da65',
  'evt-nflying-jakarta': '772ab8a4',
  'evt-simpleplan-jakarta': '9be06aff',
  'evt-thescript-jakarta': '7a714ea9',
  'evt-westlife-jakarta': '6606eec2',
};
