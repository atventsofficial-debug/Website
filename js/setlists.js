// What each concert is likely to play: the set from a recent show of the same tour, or the
// tour's own guide where no single night was posted. It is a guide, not the night's running
// order: tours swap songs from city to city, and the Jakarta night is only known on the night.
// Song titles only, each list with where it came from. Shown in show mode (Plus, seatplus.js).
// Keyed by event id; BTS plays one set on every night, so its ids share one list.
const S = (from, url, songs, partial = false) => ({ from, url, songs: songs.split('|'), partial });

const LISTS = {
  bts: S('ARIRANG World Tour, Tottenham Hotspur Stadium, London, 6 and 7 July 2026 (Official Charts)',
    'https://www.officialcharts.com/chart-news/bts-arirang-world-tour-setlist-2026-in-full-songs-for-london-tottenham-stadium/',
    "Hooligan|Aliens|Run BTS (remix)|they don't know 'bout us|Like Animals|FAKE LOVE (remix)|SWIM|Merry Go Round|2.0|NORMAL|Not Today (remix)|MIC Drop|FYA|Fire|Body to Body|IDOL|Come Over|Butter|Dynamite|Airplane pt.2|Outro: Wings|Please|Into the Sun"),
  'evt-bocelli-jakarta': S('Romanza 30th Anniversary World Tour, the tour’s usual programme (SeatGeek)',
    'https://seatgeek.com/blog/what-to-expect-at-andrea-bocellis-romanza-30th-anniversary-world-tour-setlist-start-time-and-more',
    'Con te partirò|Vivo per lei|Romanza|Il mare calmo della sera|Caruso|Vivere|La voce del silenzio|Canto della terra|Miserere|Because We Believe|Besame Mucho|Ave Maria|E lucevan le stelle|Nessun dorma|Time to Say Goodbye'),
  'evt-mcr-jakarta': S('The Black Parade 2026 Tour, the album in full then the second set (Music Feeds)',
    'https://musicfeeds.com.au/features/my-chemical-romance-the-black-parade-2026-tour-setlist/',
    "The End.|Dead!|This Is How I Disappear|The Sharpest Lives|Welcome to the Black Parade|I Don't Love You|House of Wolves|Cancer|Mama|Sleep|Teenagers|Disenchanted|Famous Last Words|The End.|Bury Me in Black|Our Lady of Sorrows|Na Na Na|The Ghost of You|To the End|Give 'Em Hell, Kid|Vampires Will Never Hurt You|I'm Not Okay (I Promise)|Boy Division|Helena"),
  'evt-gnr-jakarta': S('World Tour 2026 (Music Feeds)',
    'https://musicfeeds.com.au/features/guns-n-roses-world-tour-2026-setlist/',
    "Welcome to the Jungle|Mr. Brownstone|Bad Obsession|Live and Let Die|Slither|Chinese Democracy|Pretty Tied Up|It's So Easy|Yesterdays|Double Talkin' Jive|Sabbath Bloody Sabbath|Nothin'|Dead Horse|Perhaps|Civil War|Atlas|Knockin' on Heaven's Door|Slash guitar solo|Sweet Child o' Mine|November Rain|Patience|New Rose|Down on the Farm|Don't Cry|Nightrain|Paradise City"),
  'evt-5sos-jakarta': S('EVERYONE’S A STAR! World Tour, opening night, Uncasville, 29 May 2026 (Ticketmaster)',
    'https://blog.ticketmaster.com/5-seconds-of-summer-setlist/',
    "NOT OK|No. 1 Obsession|Teeth|Easier|More|istillfeelthesame|No Shame|She's Kinda Hot|Boyband|Telephone Busy|Evolve|Bad Omens|Ghost of You|I'm Scared I'll Never Sleep Again|Starting Line|Have U Found What Ur Looking For?|Don't Forget You Love Me|enough|Amnesia|Disconnected|English Love Affair|Voodoo Doll|Waste the Night|Jet Black Heart|She Looks So Perfect|Everyone's a Star!|Youngblood"),
  'evt-nflying-jakarta': S('Busan, 15 November 2026 (setlist.fm)',
    'https://www.setlist.fm/setlist/nflying/2026/busan-exhibition-and-convention-center-auditorium-busan-south-korea-b7d4d4e.html',
    'Anyway|4242|Pardon?|Rooftop|Songbird|Wake Up|Awesome|Say Goodbye|Moon & Cheese|Run Like This|In Between Seasons|Into You|Lovefool|Our Ending|Autumn Dream|Everlasting|Blue Moon|Dangerously|Up All Night|Shooting Star|Oh really.|Preview|Moebius|GOOD BAM'),
  bigbang: S('XX : COSMOS World Tour, Goyang Stadium (SeatGeek)',
    'https://seatgeek.com/blog/what-to-expect-at-bigbangs-xx-cosmos-world-tour-setlist-start-time-more',
    'Fantastic Baby|Hands Up|Tonight|Blue|Loser|If You|Bad Boy|Bae Bae|Haru Haru|Lies|Universe|Wings|Look at Me, Gwisun|BAD|Ringa Linga|LIVE FAST DIE SLOW|POWER|GOOD BOY|Crayon|Crooked|Bang Bang Bang|Stupid Liar|Sober|We Like 2 Party|BiiiG|HOME SWEET HOME|MY HEAVEN|Sunset Glow|LAST FAREWELL'),
  'evt-enhypen-jakarta': S('BLOOD SAGA World Tour, Tokyo Dome, 2 December 2026 (Live Nation)',
    'https://www.livenation.com/artist/K8vZ917_T-7/enhypen-events',
    "Knife|Daydream|Outside|Brought The Heat Back|No Way Back|Bloody Paradise|Big Girls Don't Cry|Bad For You|Bills|Moonstruck|I Want You|Paranormal|Blockbuster|Go Big or Go Home|Checkmate|Stealer|Drunk-Dazed|Bite Me|Fate|Criminal Love|Highlight|We'll Be Fine|SHOUT OUT|Go Big or Go Home|Checkmate"),
  'evt-maroon5-jakarta': S('Latin America 2026 Tour, Nuevo Nayarit, 12 November 2026 (setlist.fm)',
    'https://www.setlist.fm/setlist/maroon-5/2026/explanada-vidantaworld-nuevo-nayarit-mexico-73765235.html',
    "Harder to Breathe|Lucky Strike|This Love|Stereo Hearts|Animals|One More Night|Misery|Sunday Morning|Heavy|Won't Go Home Without You|Memories|She Will Be Loved|Maps|Love Somebody|Don't Wanna Know|What Lovers Do|Makes Me Wonder|Girls Like You|Moves Like Jagger|Payphone|Sugar"),
  'evt-thescript-jakarta': S('The songs played most on the 2026 shows (setlist.fm)',
    'https://www.setlist.fm/stats/average-setlist/the-script-53d657dd.html?year=2026',
    "Superheroes|Man in the Arena|Rain|Paint the Town Green|Nothing|The Crowd Was Singing Wonderwall|For the First Time|Hall of Fame|The Man Who Can't Be Moved|Breakeven|If You Could See Me Now"),
  'evt-m2m-jakarta': S('Mexico City, 24 January 2026, their latest show with the songs posted (Live Nation)',
    'https://www.livenation.com/artist/K8vZ917q8aV/m2m-events',
    "The Day You Went Away|Everything You Do|The Minute|I Don't Want to Talk About It|Love Left For Me|Girl in Your Dreams|Here I Am|Don't|Under the Surface|If a Song Could Get Me You|What You Do About Me|Driving|Don't Save Me|It's All Coming Back to Me Now|Mirror Mirror|Everything|Pretty Boy|Don't Say You Love Me"),
  'evt-boynextdoor-jakarta': S('KNOCK ON Vol.2, Madison Square Garden, New York, 7 November 2026 (SeatGeek)',
    'https://seatgeek.ca/blog/what-to-expect-at-boynextdoors-knock-on-vol-2-tour-setlist-start-time-merch-front-row',
    "06070|VIRAL|But Sometimes|I Feel Good|123-78|IF I SAY, I LOVE YOU|Live In Paris|So let's go see the stars|Forever You|Hollywood Action|Nice Guy|Earth, Wind & Fire|ANIMAL|ddok ddok ddok|One and Only|JAM!|Bathroom|Dangerous|Gonna Be a Rock|ADIOS!|l i f e i s c o o l|Count to Love|I Wonder|Upside Down"),
  'evt-boyz2men-dewa19': S('The Jakarta night itself, Istora Senayan, 9 December 2026: Boyz II Men, then Dewa 19 with Virzha and Ari Lasso (setlist.fm)',
    'https://www.setlist.fm/setlist/boyz-ii-men/2026/istora-gelora-bung-karno-kota-administrasi-jakarta-pusat-indonesia-537b9ff9.html',
    "Can't Let Her Go / Don't Stop|Water Runs Dry / Cupid|Can You Stand the Rain|On Bended Knee|Hey Lover|Please Don't Go / Uhh Ahh|4 Seasons of Loneliness|A Change Is Gonna Come / American Woman / Locked Out of Heaven|Come Together|Purple Rain|It's So Hard to Say Goodbye to Yesterday|One Sweet Day|Doing Just Fine|I'll Make Love to You|End of the Road|Motownphilly|Pangeran Cinta|Arjuna|Dewi|Selimut Hati / Roman Picisan|Cukup Siti Nurbaya|Cinta 'kan Membawamu Kembali|Satu|Aku Milikmu|Kangen|Kamulah Satu-satunya|Madu Tiga|Sedang Ingin Bercinta|Separuh Nafas"),
  'evt-nancy-ajram': S("L'Olympia, Paris, 22 May 2026 (Wikipedia)",
    'https://en.wikipedia.org/wiki/Nancy_11',
    "Ya Albo|Badna Nwalle' El Jaw|Aala Shanak|Mashi Haddi|Albi Ya Albi|Oul Tani Eih|Yay|Men Nazra|Fi Hagat|Ehsas Jdeed|Ah W Noss|Salamat|Tarawa|El Donia Helwa|Sah Sah|Ana Yalli Bahebak|Law Dallalouni|Sana Wara Sana|Ma Tegi Hena|Ya Tabtab|Moagaba|Meen Dah Elly Nseik|Lawn Oyounak|Ah W Noss|Warana Eh"),
  'evt-simpleplan-jakarta': S('The Jakarta night itself, Tennis Indoor Senayan, 27 November 2026 (setlist.fm)',
    'https://www.setlist.fm/setlist/simple-plan/2026/tennis-indoor-stadium-gelora-bung-karno-kota-administrasi-jakarta-pusat-indonesia-3b77e0fc.html',
    "I'd Do Anything|Nothing Changes|Shut Up!|Jump|Jet Lag|Addicted|Your Love Is a Lie|Welcome to My Life|Loser of the Year|When I'm Gone|Summer Paradise|Untitled (How Could This Happen to Me?)|Crazy / Perfect World / Save You / This Song Saved My Life|Astronaut|All Star / Sk8er Boi / Mr. Brightside|What's New Scooby-Doo?|Where I Belong|I'm Just a Kid|Perfect"),
  'evt-jkt48-15th': S('The night itself, Graha UNESA, Surabaya, 19 December 2026, all 51 songs (IDN Times)',
    'https://www.idntimes.com/hype/entertainment/fakta-setlist-konser-anniversary-ke-15-jkt48-c1c2-01-hjrfk-3vyl5k',
    "Flying Get|JKT48 (Surabaya version)|Dirimu Melody|Heavy Rotation|Karena Kusuka Dirimu|Ingin Bertemu|Pergilah, JACK|Dekat Namun Jauh|Selamanya Pressure|Bahkan di Sini pun Ada Malaikat|Kalender yang Dipercepat|12 Seconds|Walau Keajaiban Sirna|Ha!|Wakaka People|Kirari Hirari Mau Sakura|Yume no Compass|Aku Akan Berjuang|Hanya Padamu Chu Chu Chu|Ekor Malaikat|Malaikat Hitam|Sahabat atau Cinta|Serigala dan Pride|Air Mata Shounan|Siapa Yang Mempertemukan Kita Berdua?|Hubungan Kau dan Aku|Pertahanan Akan Cinta|Bunga Matahari|Tsundere!|Cinta Murni Crescendo|Onyx|Bibir Dari Plastik|Sampai Musim Semi Tiba|Kamulah Yang Memberitahu Aku|Seesaw Game Penuh Air Mata|1!2!3!4! Yoroshiku!|Eureka Milik Kita|Andai 'Ku Bukan Idola|Kereta Kedewasaan|Kilat yang Indah|Apel yang Ada di Puncak|Simpati Gravitasi|Value Milikku Saja|Kesepiankah Wahai Langit Biru?|Demi Seseorang|Ayo Senyumlah|Mari Kita Mulai Dari Ucapan|#KuSangatSuka|New Ship|Cinta di Garis Horizon|Jejak Awan Pesawat"),
  'evt-westlife-jakarta': S('The 25th Anniversary World Tour (Hello Rayo)',
    'https://www.hellorayo.co.uk/news/music/pop/westlife-2026-tour-setlist',
    "World of Our Own|Uptown Girl|Bop Bop Baby|What About Now|When You're Looking Like That|What Makes a Man|I Have a Dream|I Lay My Love on You|Starlight|Queen of My Heart|Chariot|Fool Again|If I Let You Go|My Love|Unbreakable|Mandy|Flying Without Wings|Hello My Love|You Raise Me Up|Swear It Again"),
};

// The songs fans will least want to miss, where we name them: the best-known singles of the
// act (chart hits), used only to suggest a quieter moment for a break (seatplus.js).
// For the rest, each act's best-known singles among the songs of its list (titles as there).
const HITS = {
  'evt-bocelli-jakarta': ['Con te partirò', 'Vivo per lei', 'Caruso', 'Nessun dorma', 'Time to Say Goodbye', 'Because We Believe', 'Canto della terra'],
  'evt-mcr-jakarta': ['Welcome to the Black Parade', 'Helena', "I'm Not Okay (I Promise)", 'Teenagers', 'Famous Last Words', 'Na Na Na', 'The Ghost of You', 'Cancer'],
  'evt-gnr-jakarta': ['Welcome to the Jungle', "Sweet Child o' Mine", 'November Rain', 'Paradise City', "Knockin' on Heaven's Door", 'Patience', "Don't Cry", 'Live and Let Die', 'Civil War'],
  'evt-5sos-jakarta': ['She Looks So Perfect', 'Youngblood', 'Amnesia', "Don't Stop", 'Teeth', 'Easier', 'Jet Black Heart', 'Ghost of You', 'Good Girls'],
  'evt-nflying-jakarta': ['Rooftop', 'Blue Moon', 'Moonshot', 'Songbird', 'Oh really.', 'GOOD BAM', 'Up All Night'],
  bigbang: ['Fantastic Baby', 'Haru Haru', 'BANG BANG BANG', 'Bang Bang Bang', 'Lies', 'Loser', 'Bae Bae', 'Blue', 'Tonight', 'Sober', 'We Like 2 Party', 'LAST FAREWELL', 'Sunset Glow'],
  'evt-enhypen-jakarta': ['Drunk-Dazed', 'Bite Me', 'Fate', 'Given-Taken', 'Polaroid Love', 'Bills', 'Criminal Love', 'Blockbuster', 'No Doubt', 'XO (Only If You Say Yes)'],
  'evt-maroon5-jakarta': ['This Love', 'She Will Be Loved', 'Moves Like Jagger', 'Payphone', 'Sugar', 'Girls Like You', 'Memories', 'Animals', 'One More Night', 'Maps'],
  'evt-thescript-jakarta': ['The Man Who Can\'t Be Moved', 'Hall of Fame', 'Breakeven', 'Superheroes', 'For the First Time', 'Nothing'],
  'evt-m2m-jakarta': ['The Day You Went Away', 'Pretty Boy', "Don't Say You Love Me", 'Everything You Do', 'Mirror Mirror', 'Everything'],
  'evt-boynextdoor-jakarta': ['Earth, Wind & Fire', 'But Sometimes', 'Nice Guy', 'IF I SAY, I LOVE YOU', '123-78', 'One and Only', 'Dangerous'],
  'evt-boyz2men-dewa19': ['End of the Road', "I'll Make Love to You", 'On Bended Knee', 'One Sweet Day', 'Motownphilly', "It's So Hard to Say Goodbye to Yesterday", 'Kangen', 'Separuh Nafas', 'Pangeran Cinta', 'Arjuna', 'Kamulah Satu-satunya', 'Cukup Siti Nurbaya', 'Aku Milikmu', 'Dewi'],
  'evt-nancy-ajram': ['Ah W Noss', 'Ya Tabtab', 'Sah Sah', 'Ehsas Jdeed', 'Fi Hagat', 'Ya Albo', 'Lawn Oyounak', 'Meen Dah Elly Nseik'],
  'evt-simpleplan-jakarta': ["I'm Just a Kid", 'Welcome to My Life', 'Perfect', 'Shut Up!', 'Untitled (How Could This Happen to Me?)', 'Summer Paradise', "I'd Do Anything", 'Addicted', 'Crazy / Perfect World / Save You / This Song Saved My Life'],
  'evt-jkt48-15th': ['Heavy Rotation', 'Flying Get', 'River', 'Fortune Cookie Yang Mencinta', 'Kirari Hirari Mau Sakura', 'Aitakatta', 'Ingin Bertemu', 'Ayo Senyumlah', 'Bunga Matahari'],
  'evt-westlife-jakarta': ['My Love', 'Flying Without Wings', 'Swear It Again', 'You Raise Me Up', 'Uptown Girl', 'I Lay My Love on You', 'If I Let You Go', 'World of Our Own', 'Queen of My Heart', 'Unbreakable', 'Fool Again', 'I Have a Dream'],
  bts: ['Dynamite', 'Butter', 'IDOL', 'MIC Drop', 'FAKE LOVE (remix)', 'Fire', 'Run BTS (remix)', 'Not Today (remix)', 'Airplane pt.2', 'Permission to Dance', 'Spring Day', 'Black Swan', 'ON', 'DNA', 'Boy With Luv', 'Life Goes On', 'SWIM'],
};
export function hitsFor(id) {
  if (id?.startsWith('evt-bts-arirang')) return new Set(HITS.bts);
  if (id?.startsWith('evt-bigbang-')) return new Set(HITS.bigbang);
  return new Set(HITS[id] || []);
}

// The list for an event, or null when no recent set from its tour has been posted yet.
export function setlistFor(id) {
  if (!id) return null;
  if (id.startsWith('evt-bts-arirang')) return LISTS.bts;
  if (id.startsWith('evt-bigbang-')) return LISTS.bigbang;
  return LISTS[id] || null;
}
