import { describe, expect, it } from 'vitest';
import { canDecode, levelOf, levels, taughtThrough, track } from './index';
import { LEVEL_PLAN, withChallenges } from './levels';

describe('levels', () => {
  it('has 24 levels, 16 to play and 8 coming soon', () => {
    expect(levels).toHaveLength(24);
    expect(levels.filter((l) => !l.comingSoon)).toHaveLength(16);
    expect(levels.map((l) => l.number)).toEqual(Array.from({ length: 24 }, (_, i) => i + 1));
    expect(new Set(levels.map((l) => l.id)).size).toBe(24);
  });

  it('covers every lesson exactly once, in order', () => {
    const fromLevels = levels.flatMap((l) => l.lessons.map((x) => x.id));
    const fromStages = track.stages.flatMap((s) => s.lessons.map((x) => x.id));
    expect(fromLevels).toEqual(fromStages);
  });

  it("puts each stage's story on its last level", () => {
    for (const stage of track.stages.filter((s) => s.story)) {
      const own = levels.filter((l) => l.stage === stage.index);
      expect(own[own.length - 1].story?.id).toBe(stage.story!.id);
      expect(own.slice(0, -1).every((l) => !l.story)).toBe(true);
    }
  });

  it('ends every other word level with a challenge of words the child can already read', () => {
    for (const level of levels.filter((l) => !l.comingSoon && !l.story && l.stage! > 0)) {
      const last = level.lessons[level.lessons.length - 1];
      expect(last.challenge, level.name).toBe(true);
      expect(last.newGraphemes).toEqual([]);
      expect(last.words.length).toBeGreaterThanOrEqual(5);
      const taught = taughtThrough(last.id);
      for (const word of last.words) expect(canDecode(word, taught), `${level.name}: ${word.text}`).toBe(true);
    }
  });

  it('finds the level of a lesson or story', () => {
    expect(levelOf({ lessonId: '1-1' })?.name).toBe('First Sound Forest');
    expect(levelOf({ storyId: 'story-5' })?.name).toBe('Starlight Peak');
    expect(levelOf({ storyId: 'story-6' })?.name).toBe('Market Square');
    expect(levelOf({ lessonId: '6-1' })?.name).toBe('Harbour Town');
  });

  it('refuses a plan that does not match the lessons', () => {
    const plan = LEVEL_PLAN.map((p) => (p.stage === 1 ? { ...p, lessons: p.lessons + 1 } : p));
    expect(() => withChallenges(track.stages, plan)).toThrow(/Stage/);
  });
});
