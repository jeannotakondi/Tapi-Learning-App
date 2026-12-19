// The map's levels: 24 islands. A level is a run of lessons from one stage, so a
// child reaches a new island every few lessons. Stages stay the teaching order
// (placement, the grown-ups' stage controls and progress all work by stage).
// Levels that don't end with the stage's story end with a challenge: a review
// round of words from that level, with nothing new to learn.
import type { Lesson, Stage, Story, Word } from './types';

export interface LevelPlan {
  name: string;
  /** Emoji art for the island until real illustrations exist. */
  art: string;
  /** The stage it teaches, or null for levels whose content isn't written yet. */
  stage: number | null;
  /** How many of the stage's lessons it holds, in order. */
  lessons: number;
}

/** Ages are rough: levels 1 to 13 follow Letters and Sounds (about 4 to 7), 14 to 24 are for about 6 to 10. */
export const LEVEL_PLAN: LevelPlan[] = [
  { name: 'Whisper Beach', art: '🏖️', stage: 0, lessons: 2 },
  { name: 'Seashell Cove', art: '🐚', stage: 0, lessons: 2 },
  { name: 'First Sound Forest', art: '🌳', stage: 1, lessons: 4 },
  { name: 'Acorn Hollow', art: '🌰', stage: 1, lessons: 3 },
  { name: 'Mossy Glade', art: '🍄', stage: 1, lessons: 3 },
  { name: 'Echo Hills', art: '⛰️', stage: 2, lessons: 4 },
  { name: 'Pebble Pass', art: '🪨', stage: 2, lessons: 3 },
  { name: 'Rainbow River', art: '🌈', stage: 3, lessons: 4 },
  { name: 'Lily Pond', art: '🪷', stage: 3, lessons: 3 },
  { name: 'Windy Cliffs', art: '🌬️', stage: 4, lessons: 4 },
  { name: 'Singing Mountain', art: '🏔️', stage: 5, lessons: 4 },
  { name: 'Crystal Caves', art: '💎', stage: 5, lessons: 3 },
  { name: 'Starlight Peak', art: '⭐', stage: 5, lessons: 3 },
  { name: 'Harbour Town', art: '⚓', stage: null, lessons: 0 },
  { name: 'Lighthouse Point', art: '🗼', stage: null, lessons: 0 },
  { name: 'Market Square', art: '🧺', stage: null, lessons: 0 },
  { name: 'Clock Tower', art: '🕰️', stage: null, lessons: 0 },
  { name: 'Old Library', art: '📚', stage: null, lessons: 0 },
  { name: 'Map Room', art: '🗺️', stage: null, lessons: 0 },
  { name: 'Observatory', art: '🔭', stage: null, lessons: 0 },
  { name: 'Volcano Ridge', art: '🌋', stage: null, lessons: 0 },
  { name: 'Sky Bridge', art: '🌉', stage: null, lessons: 0 },
  { name: 'Cloud Port', art: '☁️', stage: null, lessons: 0 },
  { name: 'Summit', art: '🏁', stage: null, lessons: 0 },
];

export interface Level {
  /** 1 to 24. */
  number: number;
  /** Stable id for audio and routes, e.g. "acorn-hollow". */
  id: string;
  name: string;
  art: string;
  stage?: number;
  lessons: Lesson[];
  /** The stage's story, on the stage's last level. */
  story?: Story;
  /** No lessons written yet: shown on the map as coming soon. */
  comingSoon: boolean;
}

export const levelId = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-');

/** Up to 6 words from across the level's lessons, spread evenly, for its challenge round. */
function challengeWords(lessons: Lesson[]): Word[] {
  const words = lessons.flatMap((l) => l.words);
  const count = Math.min(6, words.length);
  return Array.from({ length: count }, (_, i) => words[Math.floor((i * words.length) / count)]);
}

/**
 * Adds a challenge round to the end of each level that doesn't hold its stage's
 * story. Listening levels (no words) get none. Returns new stages; the input is untouched.
 */
export function withChallenges(stages: Stage[], plan: LevelPlan[] = LEVEL_PLAN): Stage[] {
  return stages.map((stage) => {
    const levels = plan.map((p, i) => ({ ...p, number: i + 1 })).filter((p) => p.stage === stage.index);
    const planned = levels.reduce((n, l) => n + l.lessons, 0);
    if (levels.length && planned !== stage.lessons.length) {
      throw new Error(`Stage ${stage.index} has ${stage.lessons.length} lessons but its levels hold ${planned}.`);
    }
    const lessons: Lesson[] = [];
    let at = 0;
    levels.forEach((level, i) => {
      const own = stage.lessons.slice(at, at + level.lessons);
      at += level.lessons;
      lessons.push(...own);
      const isLast = i === levels.length - 1;
      const words = challengeWords(own);
      if (!(isLast && stage.story) && words.length) {
        lessons.push({
          id: `${stage.index}-c${level.number}`,
          stage: stage.index,
          newGraphemes: [],
          words,
          tricky: [],
          activities: [],
          challenge: true,
        });
      }
    });
    return { ...stage, lessons };
  });
}

/** The 24 levels, over stages that already have their challenge rounds. */
export function buildLevels(stages: Stage[], plan: LevelPlan[] = LEVEL_PLAN): Level[] {
  const at: Record<number, number> = {};
  return plan.map((p, i) => {
    const base = { number: i + 1, id: levelId(p.name), name: p.name, art: p.art };
    if (p.stage === null) return { ...base, lessons: [], comingSoon: true };
    const stage = stages[p.stage];
    const start = at[p.stage] ?? 0;
    // A level's lessons are its own plus its challenge, which sits right after them.
    let end = start + p.lessons;
    if (stage.lessons[end]?.challenge) end++;
    at[p.stage] = end;
    const lessons = stage.lessons.slice(start, end);
    const isLastOfStage = end >= stage.lessons.length;
    return { ...base, stage: p.stage, lessons, ...(isLastOfStage && stage.story ? { story: stage.story } : {}), comingSoon: false };
  });
}
