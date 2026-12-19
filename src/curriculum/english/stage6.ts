import { makeWordBuilder, tricky } from '../build';
import type { Lesson, TrickyWord, Word } from '../types';
import { graphemes } from './sounds';

const w = makeWordBuilder(graphemes);

const lesson = (n: number, newGraphemes: string[], words: Word[], trickyWords: TrickyWord[] = []): Lesson => ({
  id: `6-${n}`,
  stage: 6,
  newGraphemes,
  words,
  tricky: trickyWords,
  activities: [],
});

/**
 * Stage 6: word endings and short forms, for about ages 6 to 7 (Year 2 spelling in
 * England's National Curriculum). The child builds a word they can already read,
 * sound by sound, then adds the ending as one tile: j-u-m-p + ing. Every word here
 * is spelled the same in UK and US English. Endings that change the base word
 * (hopping, making) come in a later stage.
 */
export const stage6Lessons: Lesson[] = [
  lesson(1, ['ing'], [
    w('jumping', 'j u m p ing', '🦘'), w('helping', 'h e l p ing', '🤝'), w('singing', 's i ng ing', '🎤'),
    w('resting', 'r e s t ing', '😌'), w('ending', 'e n d ing'), w('fishing', 'f i sh ing', '🎣'), w('sinking', 's i n k ing'),
  ]),
  lesson(2, ['es'], [
    w('foxes', 'f o x es', '🦊'), w('boxes', 'b o x es', '📦'), w('wishes', 'w i sh es', '🌠'), w('dishes', 'd i sh es', '🍽️'),
    w('buses', 'b u s es', '🚌'), w('kisses', 'k i ss es', '💋'), w('lunches', 'l u n ch es', '🍱'),
  ]),
  lesson(3, ['ed:t'], [
    w('jumped', 'j u m p ed:t'), w('helped', 'h e l p ed:t'), w('wished', 'w i sh ed:t'),
    w('kicked', 'k i ck ed:t', '⚽'), w('camped', 'c a m p ed:t', '⛺'), w('missed', 'm i ss ed:t'),
  ]),
  lesson(4, ['ed', 'ed:ed_id'], [
    w('filled', 'f i ll ed'), w('played', 'p l ay ed', '🧸'), w('rained', 'r ai n ed', '🌧️'),
    w('melted', 'm e l t ed:ed_id', '🫠'), w('landed', 'l a n d ed:ed_id', '🛬'), w('hunted', 'h u n t ed:ed_id'), w('ended', 'e n d ed:ed_id'),
  ]),
  // -er makes the sound the child learned in "ladder", so there is nothing new to introduce.
  lesson(5, [], [
    w('quicker', 'qu i ck er'), w('thicker', 'th i ck er'), w('richer', 'r i ch er'),
    w('softer', 's o f t er'), w('deeper', 'd ee p er'), w('darker', 'd ar k er'),
  ]),
  lesson(6, ['est'], [
    w('quickest', 'qu i ck est', '🏆'), w('thickest', 'th i ck est'), w('richest', 'r i ch est', '💰'),
    w('softest', 's o f t est', '🧸'), w('deepest', 'd ee p est', '🌊'), w('darkest', 'd ar k est', '🌑'),
  ]),
  lesson(7, ['ful', 'less'], [
    w('helpful', 'h e l p ful'), w('thankful', 'th a n k ful', '🙏'), w('painful', 'p ai n ful', '🤕'), w('restful', 'r e s t ful'),
    w('helpless', 'h e l p less'), w('endless', 'e n d less', '♾️'), w('spotless', 's p o t less', '✨'),
  ]),
  lesson(8, ['ly'], [
    w('sadly', 's a d ly', '😢'), w('softly', 's o f t ly'), w('quickly', 'qu i ck ly', '💨'),
    w('badly', 'b a d ly'), w('neatly', 'n ea t ly'), w('sweetly', 's w ee t ly', '🍬'),
  ]),
  lesson(9, ['ness'], [
    w('sadness', 's a d ness'), w('darkness', 'd ar k ness', '🌑'), w('illness', 'i ll ness', '🤒'),
    w('softness', 's o f t ness'), w('thickness', 'th i ck ness'), w('sickness', 's i ck ness'),
  ]),
  // A mixed round, and the first short forms: read as whole words, like tricky words.
  lesson(10, [], [
    w('rested', 'r e s t ed:ed_id'), w('sniffed', 's n i ff ed:t', '👃'), w('pressed', 'p r e ss ed:t'),
    w('dresses', 'd r e ss es', '👗'), w('brushes', 'b r u sh es', '🖌️'), w('stinging', 's t i ng ing', '🐝'),
  ], tricky("can't", "don't", "it's", "I'm")),
]; // prettier-ignore
