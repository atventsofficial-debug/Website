// The concert pages' hero stills (pages.js, startEventHero): which shows have one baked in
// assets/hero/events/<id>.webp (HERO_STILL_W wide), <id>-1920.webp and <id>-1280.webp, and the version that
// goes on their address, so a re-bake reaches every visitor at once. The list is written by
// scripts/bake-heroes.mjs; a show missing from it gets its still drawn in the browser instead.
export const HERO_STILL_W = 2520;
export const HERO_STILLS = {
  'evt-5sos-jakarta': '9c0303ff',
  'evt-bigbang-1': 'ccc6dff3',
  'evt-bigbang-2': 'f7aaeb52',
  'evt-bocelli-jakarta': '4a5717cb',
  'evt-boynextdoor-jakarta': '534fc1b3',
  'evt-boyz2men-dewa19': 'd109e46e',
  'evt-bts-arirang-1': '62677701',
  'evt-bts-arirang-2': '34e76f2d',
  'evt-bts-arirang-3': 'cd9d927c',
  'evt-byon-grandprix': '87b29851',
  'evt-enhypen-jakarta': '6811ca6e',
  'evt-gnr-jakarta': '00743f65',
  'evt-jkt48-15th': '2da4e039',
  'evt-m2m-jakarta': 'd1cc65c4',
  'evt-maroon5-jakarta': '82ce6dab',
  'evt-mcr-jakarta': '522fefd5',
  'evt-nancy-ajram': '00d2da65',
  'evt-nflying-jakarta': '772ab8a4',
  'evt-simpleplan-jakarta': '9be06aff',
  'evt-thescript-jakarta': '7a714ea9',
  'evt-westlife-jakarta': '9fc6ed5c',
};
