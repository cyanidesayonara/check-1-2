// Everything anybody says: the singer, the crowd, the band backstage, the sound desk and the newspaper.
// {R}, {rex}, {he}, {guitar} and the rest are filled in by roster.ts. %s is a number of seconds.

import type { FaultSound } from './ears.ts';
import type { PlayerKind } from './roster.ts';
import type { VenueId } from './venues.ts';

/** The singer names somebody, and it is never the one. */
export const WRONG: Record<PlayerKind, readonly string[]> = {
  guitar: [
    'The guitar. It\u2019s always the guitar.', '{guitar}! You\u2019re ruining me!', '{guitar} did that on purpose.',
    'That is not how {guitar} said it would sound.', 'I hear a guitar being wrong.', '{guitar}, we have talked about this.',
  ],
  bass: [
    'It\u2019s the bass player. Look at that face.', '{bass}! Stop doing that!', 'Too much bass. Or too little. {bass} knows.',
    'That was {bass}. I felt it in my knees.', '{bass}, wake up.', 'I never trusted four strings.',
  ],
  drums: [
    'Drums! Hit them properly!', '{drums} is off. I can feel it.', '{drums} is counting out loud again.',
    'Somebody take the sticks off {drums}.', '{drums}, that is not where the beat lives.', 'I said thunder, {drums}. That is a drawer.',
  ],
  piano: [
    '{keys} on keys is finished.', 'It\u2019s the keys. I never wanted keys.', '{keys}, use the other ones.',
    'That\u2019s {keys}. Nobody else is that beige.', 'The black keys are wrong tonight.', '{keys}! Fewer fingers!',
  ],
  other: [
    'It\u2019s him. It\u2019s OTHER.', 'OTHER! What have you done?', 'I blame OTHER. I always will.',
    'OTHER is smiling. That\u2019s how you know.', 'Whatever that is, OTHER, less of it.',
  ],
  vocals: ['I\u2019m a professional. I\u2019m never the problem.'],
};

/** With nobody innocent left to point at. */
export const BLAME: Record<PlayerKind | 'power', readonly string[]> = {
  vocals: ['Is this on? I am definitely on.', 'My microphone is jealous.', 'Sabotage. It\u2019s the only explanation.', 'The microphone is shy. I am not.'],
  guitar: ['Who hired {guitar}?', 'I could play that. I choose not to.', '{guitar} is resting. On my time.'],
  drums: ['{drums} is hitting them wrong.', 'Somebody has stolen the rhythm.', 'I am the drummer now.'],
  bass: ['Something is slightly better.', 'Was there always a bassist?', 'The floor has gone quiet.'],
  piano: ['Finally.', 'Nobody touch it.', 'I hear nothing. Keep it like that.'],
  other: ['Who is that man?', 'I never approved an OTHER.', 'He stopped. Why am I sad?'],
  power: ['I meant to do that!', 'They can\u2019t handle my electricity.', 'Darkness. My idea.', 'I am too bright for this building.'],
};

/** With the pointing off the singer names nobody. Naming the broken one would give it away. */
export const BLAME_NOBODY: readonly string[] = ['Sabotage. It\u2019s the only explanation.', 'I meant to do that!', 'Somebody here is jealous.', 'This building hates talent.'];

/** After a repair. Everybody claps, and one person bows. */
export const CREDIT: readonly string[] = [
  'I fixed it. With my voice.', 'You\u2019re welcome.', 'I just looked at it and it worked.', 'That\u2019s called stage presence.', 'I heal machines now.',
  'Another thing I did myself.', 'I was testing you.', 'It heard me coming.', 'That was the talent kicking in.', 'I don\u2019t even know how I do it.',
  'Some people have crews. I have charisma.', 'I told it to behave.', 'Sound obeys me.',
];

export const HECKLE: readonly string[] = [
  'Boo!', 'Booooo!', 'Refund!', 'Louder!', 'Play the good one!', 'Is it broken?', 'I left work for this!', 'My nan is louder!', 'Turn it off and on!',
  'We can hear the fridge!', 'I paid with coins!', 'Try the other song!', 'Is this the jazz bit?', 'My bus leaves at ten!',
];

/** Seen in the light for the last time tonight, and the times before it. */
export const THROWN: readonly string[] = [
  'Who is that? Get that fan off my stage!', 'There is a man in black. There is ALWAYS a man in black.', 'Security! The furniture is moving!',
  'I do not share a stage with a shape!', 'Whose child is this?',
];
export const BANNED = 'That was the last pass. You are walked to the van. The van is locked.';
export const SANDWICH = 'Is that for me? Finally, some professionalism.';
export const FUSE: readonly string[] = ['Mood lighting! My idea!', 'Darkness suits me. Everything does.'];
export const RAIN: readonly string[] = ['The sky weeps for me!', 'I told you. I AM the weather!'];

/** What the sound desk says to everybody: that something is wrong, never what. The song is won by ear. */
export const VAGUE_HINT: readonly string[] = [
  'Something is wrong up there. I can\u2019t put my finger on it.',
  'One of them doesn\u2019t sound right. Not the singer. Well, maybe the singer.',
  'It sounded better a moment ago.',
  'I have turned every knob I have. It\u2019s not on my side.',
  'That is either broken or jazz.',
];
/** After a longer wait it tells how to find it, still not where. */
export const VAGUE_DEEP_HINT = 'Walk past them one by one and listen up close.';

/** Names the instrument, only for whoever asked for that in the settings. */
export const HINT: Record<FaultSound, Partial<Record<PlayerKind, string>>> = {
  cut: {
    drums: 'The drums are gone. Nobody out here knows when to clap.',
    bass: 'The bass dropped out. The floor has stopped shaking.',
    guitar: 'The guitar vanished. I can hear all the words. That\u2019s not good.',
    piano: 'The keys went dead. Something posh has stopped.',
    other: 'OTHER cut out. I miss him. I can\u2019t explain it.',
    vocals: 'The vocal mic is dead. {He} stopped singing. Do we have to fix it?',
  },
  crackle: {
    bass: 'The bass amp is frying.',
    guitar: 'The guitar amp is spitting static.',
    piano: 'The keyboard is crackling away.',
    other: 'OTHER\u2019s case is frying.',
    vocals: 'The vocal mic is breaking up, like {he} did with the last three bands.',
  },
  dull: {
    drums: 'The drums sound muffled, like somebody is hitting a sofa.',
    guitar: 'The guitar amp sounds muffled, like it\u2019s inside a cupboard.',
    other: 'OTHER sounds muffled. I think someone sat on his case.',
  },
  droop: {
    vocals: 'The mic stand is drooping. {He} {is} singing into the floorboards.',
  },
  hum: {
    guitar: 'The guitar amp hums. It doesn\u2019t know the words.',
    bass: 'Something hums under the bass. It isn\u2019t the bass.',
    piano: 'The keys hum, and not a tune.',
  },
  wobble: {
    piano: 'The keys sound seasick.',
    other: 'OTHER is going up and down like a boat.',
  },
  squeal: {
    vocals: 'That squeal is the vocal mic. Hurry.',
    guitar: 'The guitar amp is screaming. Hurry.',
    other: 'OTHER is feeding back. He seems calm. Hurry.',
  },
};

export const SMALL_TALK: Record<PlayerKind, readonly string[]> = {
  vocals: [
    'Do you have room-temperature water? Not cold. Not warm. Room.',
    'Make sure the spotlight hits my good side. Both sides are good. Hit both.',
    'Nobody make eye contact while I warm up my posture.',
    'Tell the crowd I am running late on purpose.',
    'Is this the big room? It feels like the small room.',
    'I wrote the set list. It\u2019s one song. It\u2019s a good one.',
    'If I fall into the crowd, it was choreography.',
    'Who are you? No, don\u2019t tell me. I\u2019ll only have to forget it.',
    'I carried all this in myself, you know.',
    'Could the tape be a warmer black?',
  ],
  drums: [
    'Is it bad if I forgot my snare key? I brought a butter knife.',
    'Can you tape my stool down? Last gig I slid into {bass}.',
    'My cymbals sound a little shy tonight. Hit them for me?',
    'I count to four. After that I\u2019m on instinct.',
    'Which one is the loud one? All of them. Good.',
    'Do I get a break, or is that you?',
  ],
  bass: [
    'Am I plugged in? I genuinely never check.',
    'I brought one spare string. It\u2019s a guitar string.',
    'Just point me at the crowd when it starts.',
    'If I stop, will somebody tell me?',
    'I\u2019ve been in this band for years. Ask anyone. Actually, don\u2019t.',
    'Is there a light on me? Can there not be?',
  ],
  guitar: [
    'Can you turn my amp up to eleven? Or twelve?',
    'If anything squeals out there, just blame {keys}.',
    'I tuned three of the strings. The rest have character.',
    'I have a solo. It\u2019s most of the song, if I\u2019m quick.',
    'Is this cable long enough to reach the bar?',
    'My amp smells of toast. Is that normal? I\u2019m hungry either way.',
  ],
  piano: [
    'The keyboard stand wobbles slightly left. I mention it for your peace of mind.',
    'Is there a piano bench? No? I shall hover.',
    'I trained for eighteen years to play four notes.',
    'If I nod, it\u2019s going well. If I nod twice, it\u2019s on fire.',
    'Somebody has labeled the keys. It wasn\u2019t me. They\u2019re wrong.',
  ],
  other: ['\u2026', '(nods once, very slowly)', '(opens the case, closes the case)', '(looks at the tape, approves of the tape)', '(hums. It might be the amp)'],
};

export type ReviewKey = PlayerKind | 'booed' | 'thrown' | 'banned' | 'power' | 'none' | 'rain';

/** The morning paper. It was there, it saw everything, and it thanks the wrong person. */
export const REVIEWS: Record<ReviewKey, readonly (readonly [headline: string, below: string])[]> = {
  booed: [
    ['Singer storms off, takes own applause along', '{R} blamed the sound, the lights, the building and \u201ca bearded shape\u201d.'],
    ['Concert ends early. Audience asks who to thank', '\u201cI gave them everything,\u201d said {R}, who had given them just under half.'],
    ['{R} leaves stage, building and possibly town', 'Witnesses report a fast walk and the words \u201cafter all I did myself\u201d.'],
    ['Band continues without singer, improves', '{R} was seen outside, explaining the show to a bicycle.'],
    ['Tomato farmers report record evening', '{R} calls the vegetables \u201ca sign of respect in some countries\u201d.'],
  ],
  banned: [
    ['Intruder removed three times, is staff', 'Security noticed the badge on the third occasion and removed it as well.'],
    ['\u201cHaunted\u201d stage cleared by security', 'The ghost had a screwdriver, a torch and no comment.'],
    ['Mystery fan escorted out holding a cable', 'The music stopped shortly afterward. Police see no connection.'],
    ['Man in black finally caught', '\u201c{He} {has} been following us for years,\u201d said {R}. \u201cAlways carrying things.\u201d'],
  ],
  thrown: [
    ['Stage invader repairs equipment, is removed', '\u201cIt came at me with a screwdriver,\u201d said {R}, whose microphone then worked.'],
    ['Fan reaches stage, tightens something, leaves', 'Organizers promise more fences and wonder why it sounds so good now.'],
    ['Flying person seen at concert', 'Experts say a balloon. {R} says a rival.'],
    ['Security praised for removing helpful man', 'He is described as polite, tired and holding tape.'],
    ['{R} defeats intruder with single look', 'The intruder fixed two things on the way out.'],
  ],
  power: [
    ['Power cut hailed as bold artistic choice', '\u201cI felt the darkness was right,\u201d said {R}, who had been screaming for an electrician.'],
    ['Band plays unplugged, by accident', 'Those in the front row heard some of it.'],
    ['Concert too electric for local electricity', 'The bargain strip involved has declined to comment and is slightly melted.'],
    ['Moment of silence held for nobody in particular', '\u201cWe were remembering,\u201d said {R}. {He} did not say what.'],
  ],
  rain: [
    ['{R} takes credit for rain', 'Farmers have asked {him} to stop. Other farmers have asked for Thursday.'],
    ['Festival washed away, singer dry', 'Eleven people held a tarpaulin over {R}. {He} saw \u201ca warm glow of support\u201d.'],
    ['Mud wins festival', 'It was on before the headliner and stayed until Tuesday.'],
  ],
  vocals: [
    ['{R} silent for %s seconds. Fans call it {his} best work', '{He} {has} already asked for a songwriting credit on the silence.'],
    ['Singer performs mime for %s seconds', 'Critics compare it to a fish, warmly.'],
    ['Crowd sings along, discovers it is alone', 'For %s seconds nobody noticed that {R} could not be heard. Then they did, and went on.'],
    ['Microphone resigns', 'It cited \u201ccreative differences and spit\u201d.'],
  ],
  guitar: [
    ['Air guitar solo praised as \u201cbrave\u201d', 'For %s seconds the guitarist played nothing, with enormous feeling.'],
    ['{guitar} plays solo only dogs could hear', 'Local dogs gave it three stars.'],
    ['Guitar missing for %s seconds, returns with toast', 'The amplifier is being treated as a kitchen appliance.'],
    ['{guitar} strikes pose. Nothing else is struck', 'The pose lasted %s seconds and was, on balance, the highlight.'],
  ],
  drums: [
    ['Drummer hits things. Things decline to respond', 'For %s seconds {drums} was simply exercising in public.'],
    ['Audience claps on every possible beat', 'With no drums for %s seconds, the town discovered it cannot count.'],
    ['{drums} defeats invisible bees', 'The fight went on for %s seconds. The bees were not amplified.'],
  ],
  bass: [
    ['Bass missing for %s seconds. Nobody noticed', 'The bassist also did not notice.'],
    ['Local floor stops shaking, thanks {bass}', 'Neighbors slept for %s seconds.'],
    ['Search for missing bass called off', 'It was found where it had been all along, which is what {bass} said about {bass}.'],
  ],
  piano: [
    ['Keyboard falls silent for %s seconds', '\u201cFinally,\u201d said {R}, off the record, into a working microphone.'],
    ['{keys} plays furniture for %s seconds', 'It was good furniture, played well.'],
    ['Elegance absent from concert', 'It left with the keys and came back %s seconds later with a drink.'],
  ],
  other: [
    ['OTHER falls silent for %s seconds', 'Critics agree something was missing. Critics cannot agree on what.'],
    ['Nation asks: who was that?', 'For %s seconds OTHER could not be heard, and three people cried without knowing why.'],
    ['OTHER stops. Clocks stop. OTHER resumes', 'Scientists would like a word. So far they have had none.'],
  ],
  none: [
    ['{R} does it all {himself}, perfectly', 'No crew was visible all evening, because according to the singer there isn\u2019t one.'],
    ['Flawless night proves crews unnecessary', '\u201cThings simply work around me,\u201d said {R}, stepping over a cable that was taped to the floor.'],
    ['Best show of the year, says man who saw one', 'The sound was perfect. The paper asked who did the sound. Nobody knew. Nobody asked twice.'],
    ['{R} thanks {himself} for eleven minutes', 'It was the longest speech in the history of the venue and mentioned everyone in it who was {R}.'],
    ['Five amplifiers behave for entire song', 'Experts credit the moon. {R} credits {R}.'],
    ['Flight case wins hearts of front row', 'It stood in a different place each time they looked, and never missed a cue.'],
    ['{band} play whole song', 'Early reports that something briefly went wrong have been traced to an audience member with good ears.'],
  ],
};

/** On the good nights each place has something to add. */
export const ALSO: Record<VenueId, readonly string[]> = {
  cellar: ['The laundry upstairs reports clean towels and a hum.', 'The venue\u2019s damp has asked to join the band.', 'A capacity crowd of forty filled the room for thirty.'],
  ballroom: ['The echo is still playing and is expected to finish by Friday.', 'Dress code: formal. Several boots had been polished.', 'The chandelier swayed in time, which it is not allowed to do.'],
  festival: ['Lost and found has nine tents and one trombonist.', 'The cloud has been invited back.', 'A sheep watched from the hill and left before the encore.'],
};
