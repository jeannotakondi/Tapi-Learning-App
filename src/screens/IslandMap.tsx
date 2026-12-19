import { useEffect, useRef, useState } from 'react';
import { say } from '../audio/player';
import { type Level, levelOf, levels } from '../curriculum';
import { type NextStep, nextStep } from '../engine/lessonPlan';
import { Icon } from '../components/Icon';
import { Tapi } from '../components/Tapi';
import { Avatar, BackButton, SpeakerButton, Stars } from '../components/ui';
import { navigate } from '../router';
import type { Profile } from '../store/store';
import { useActiveProfile } from '../store/store';

// Zig-zag the islands along the path, like the Stitch map.
const OFFSETS = ['ml-0', '-ml-16', 'ml-16', 'ml-0', '-ml-12', 'ml-12'];

function levelStars(level: Level, profile: Profile): number {
  const results = level.lessons.map((l) => profile.lessons[l.id]?.stars ?? 0);
  if (results.length === 0) return 0;
  return Math.round(results.reduce((a, b) => a + b, 0) / results.length);
}

export function IslandMap() {
  const profile = useActiveProfile();
  const currentRef = useRef<HTMLDivElement>(null);
  // Which level's lessons are listed at the top. Finished levels can be revisited.
  const [viewLevel, setViewLevel] = useState<number | undefined>(undefined);

  useEffect(() => {
    if (!profile) navigate({ name: 'picker' }, { replace: true });
  }, [profile]);

  useEffect(() => {
    currentRef.current?.scrollIntoView({ block: 'center' });
  }, []);

  if (!profile) return null;

  const step = nextStep(profile.stage, profile.lessons, profile.stories);
  const playable = levels.filter((l) => !l.comingSoon);
  // The level the play button leads into: the one holding the next lesson or story.
  const current =
    (step.kind === 'lesson' && levelOf({ lessonId: step.lesson.id })) ||
    (step.kind === 'story' && levelOf({ storyId: step.storyId })) ||
    [...playable].reverse().find((l) => (l.stage ?? 0) <= profile.stage) ||
    playable[0];
  const shown = levels[(viewLevel ?? current.number) - 1];

  const play = () => {
    if (step.kind === 'lesson') navigate({ name: 'lesson', lessonId: step.lesson.id });
    else if (step.kind === 'story') navigate({ name: 'story', storyId: step.storyId });
    else say.tapi('all-done');
  };

  return (
    <main className="relative mx-auto flex min-h-screen w-full max-w-md flex-col px-margin-mobile pb-10">
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <div className="absolute -top-12 left-1/2 h-[320px] w-[480px] -translate-x-1/2 rounded-full bg-gradient-to-r from-sky-200 via-tertiary-fixed to-secondary-container opacity-25 blur-3xl" />
        <div className="absolute -left-12 top-28 h-20 w-48 rounded-full bg-surface-container-lowest/80 blur-md" />
        <div className="absolute -right-10 top-64 h-24 w-52 rounded-full bg-surface-container-lowest/70 blur-md" />
      </div>

      <header className="sticky top-0 z-30 -mx-margin-mobile flex items-center justify-between bg-surface/85 px-margin-mobile py-3 backdrop-blur-xl">
        <BackButton label="Change player" onClick={() => navigate({ name: 'picker' })} />
        <div className="pillow flex min-w-0 items-center gap-2 rounded-full bg-surface-container-lowest px-4 py-1.5">
          <SpeakerButton size="sm" label="Hear the island name" onClick={() => say.land(shown.id)} />
          <span className="truncate font-display text-headline-md text-primary">
            {shown.number}. {shown.name}
          </span>
        </div>
        <Avatar id={profile.avatar} className="h-14 w-14 text-3xl" />
      </header>

      {shown.comingSoon ? (
        <p className="pillow mt-2 rounded-lg bg-surface-container-lowest/90 p-3 text-center text-body-md text-on-surface-variant">
          Level {shown.number} is coming soon.
        </p>
      ) : (
        <LessonStrip level={shown} current={current} profile={profile} step={step} />
      )}

      <div className="relative mt-6 flex flex-col-reverse items-center gap-space-xl">
        {/* The path between islands. */}
        <div
          className="pointer-events-none absolute inset-y-6 left-1/2 -z-10 w-3 -translate-x-1/2 rounded-full bg-surface-container-highest [background-image:repeating-linear-gradient(to_bottom,#bdcabe_0_12px,transparent_12px_26px)]"
          aria-hidden="true"
        />

        {levels.map((level, i) => {
          const isCurrent = level.number === current.number;
          const reached = !level.comingSoon && level.number <= current.number;
          return (
            <div
              key={level.id}
              ref={isCurrent ? currentRef : undefined}
              className={`relative flex flex-col items-center ${OFFSETS[i % OFFSETS.length]}`}
            >
              {isCurrent && <Tapi mood="wave" className="-mb-2 h-20 w-20 animate-float" />}
              <div className="mb-1.5 flex items-center gap-2">
                <SpeakerButton
                  size="sm"
                  tone={isCurrent ? 'grape' : reached ? 'mint' : 'sun'}
                  label={`Hear ${level.name}`}
                  onClick={() => say.land(level.id)}
                />
                <span
                  className={`rounded-full px-3 py-1 font-display ${isCurrent ? 'pillow bg-surface-container-lowest text-headline-lg-mobile text-primary' : 'bg-surface-container-high text-headline-md text-on-surface-variant'}`}
                >
                  {level.number}. {level.name}
                </span>
              </div>

              {isCurrent ? (
                <div className="relative my-1 flex items-center justify-center">
                  <span className="absolute h-36 w-36 animate-ping rounded-full bg-tertiary-fixed/50 [animation-duration:2.6s]" />
                  <button
                    type="button"
                    aria-label={step.kind === 'story' ? 'Read the story' : `Play on ${level.name}`}
                    onClick={play}
                    className="clay relative z-10 flex h-28 w-28 items-center justify-center rounded-full bg-primary-container text-on-primary-container [--clay-depth:8px] [--clay-edge:#00522f]"
                  >
                    {step.kind === 'story' ? (
                      <span className="text-[52px]" aria-hidden="true">
                        📖
                      </span>
                    ) : (
                      <Icon name="play" className="h-16 w-16" />
                    )}
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  aria-label={
                    level.comingSoon ? `${level.name}, coming soon` : reached ? `${level.name}, finished. Show its lessons` : `${level.name}, not open yet`
                  }
                  aria-pressed={reached ? viewLevel === level.number : undefined}
                  onClick={() => {
                    say.land(level.id);
                    if (reached || level.comingSoon) setViewLevel(level.number);
                  }}
                  className={`relative flex h-24 w-24 items-center justify-center rounded-full text-5xl ${
                    reached ? 'clay bg-primary-fixed [--clay-edge:#74db9d]' : 'well bg-surface-container-highest opacity-75 grayscale'
                  } ${viewLevel === level.number ? 'ring-4 ring-secondary' : ''}`}
                >
                  {level.art}
                  <span
                    className={`absolute -bottom-2 flex h-8 w-8 items-center justify-center rounded-full shadow-md ${reached ? 'bg-primary-container text-on-primary-container' : 'bg-surface-container text-outline'}`}
                  >
                    <Icon name={reached ? 'check' : 'lock'} className="h-4 w-4" />
                  </span>
                </button>
              )}
              {level.comingSoon && <span className="mt-2 text-label-sm text-on-surface-variant">Coming soon</span>}
              {reached && (
                <div className="mt-2">
                  <Stars count={levelStars(level, profile)} size={isCurrent ? 'h-6 w-6' : 'h-5 w-5'} />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </main>
  );
}

/** Numbered pebbles for the level's lessons (a star for its challenge), then a book for its story. */
function LessonStrip({ level, current, profile, step }: { level: Level; current: Level; profile: Profile; step: NextStep }) {
  const isPast = level.number < current.number;
  const nextId = step.kind === 'lesson' ? step.lesson.id : undefined;
  const allLessonsDone = level.lessons.every((l) => l.id in profile.lessons);
  const storyUnlocked = Boolean(level.story) && (isPast || allLessonsDone || level.story!.id in profile.stories);
  let n = 0;

  return (
    <nav aria-label={`Lessons on ${level.name}`} className="pillow mt-2 rounded-lg bg-surface-container-lowest/90 p-3">
      <ol className="flex flex-wrap justify-center gap-2">
        {level.lessons.map((lesson) => {
          const result = profile.lessons[lesson.id];
          const isNext = lesson.id === nextId;
          const unlocked = Boolean(result) || isNext || isPast;
          const label = lesson.challenge ? 'Challenge' : `Lesson ${++n}`;
          return (
            <li key={lesson.id}>
              <button
                type="button"
                disabled={!unlocked}
                aria-label={`${label}${result ? `, ${result.stars} stars` : ''}`}
                onClick={() => navigate({ name: 'lesson', lessonId: lesson.id })}
                className={`flex h-16 w-14 flex-col items-center justify-center rounded-DEFAULT font-display text-headline-md ${
                  isNext
                    ? 'clay bg-primary-container text-on-primary-container [--clay-depth:4px] [--clay-edge:#00522f]'
                    : unlocked
                      ? 'clay bg-primary-fixed text-on-primary-fixed [--clay-depth:4px] [--clay-edge:#74db9d]'
                      : 'well bg-surface-container text-outline-variant'
                }`}
              >
                {!unlocked ? <Icon name="lock" className="h-5 w-5" /> : lesson.challenge ? <span aria-hidden="true">🏆</span> : n}
                {result && <Stars count={result.stars} size="h-3 w-3" />}
              </button>
            </li>
          );
        })}
        {level.story && (
          <li>
            <button
              type="button"
              disabled={!storyUnlocked}
              aria-label={`Story: ${level.story.title}${level.story.id in profile.stories ? ', read' : ''}`}
              onClick={() => navigate({ name: 'story', storyId: level.story!.id })}
              className={`flex h-16 w-14 items-center justify-center rounded-DEFAULT text-[30px] ${
                storyUnlocked
                  ? 'clay bg-secondary-fixed [--clay-depth:4px] [--clay-edge:#d1bcff]'
                  : 'well bg-surface-container opacity-60 grayscale'
              }`}
            >
              📖
            </button>
          </li>
        )}
      </ol>
    </nav>
  );
}
