import { useEffect, useState } from 'react';
import { ACCENT_NAMES, ACCENTS, type AudioCredit } from '../../audio/files';

type Loaded = { status: 'loading' } | { status: 'ready'; credits: AudioCredit[] } | { status: 'failed'; reason: string };

/**
 * Credits for recordings imported from Wikimedia Commons. CC BY and CC BY-SA
 * ask for the author, the licence, a link to the source and what was changed.
 */
export function AudioCredits() {
  const [loaded, setLoaded] = useState<Loaded>({ status: 'loading' });

  useEffect(() => {
    let current = true;
    fetch(`${import.meta.env.BASE_URL}audio/credits.json`)
      .then((r) => {
        if (r.status === 404) return [];
        if (!r.ok) throw new Error(`the credits file answered ${r.status}`);
        return r.json();
      })
      .then((credits: unknown) => {
        if (!Array.isArray(credits)) throw new Error('the credits file is not a list');
        if (current) setLoaded({ status: 'ready', credits: credits as AudioCredit[] });
      })
      .catch((e: Error) => current && setLoaded({ status: 'failed', reason: e.message }));
    return () => {
      current = false;
    };
  }, []);

  return (
    <section className="space-y-space-sm">
      <h2 className="px-1 text-headline-md">Audio credits</h2>
      <div className="space-y-space-sm rounded-lg bg-surface-container-low p-space-md text-body-sm shadow-sm">
        {loaded.status === 'loading' && <p>Loading…</p>}
        {loaded.status === 'failed' && (
          <p role="alert" className="text-error">
            The audio credits couldn’t be loaded ({loaded.reason}). Imported recordings must show their credits, so please report this.
          </p>
        )}
        {loaded.status === 'ready' && loaded.credits.length === 0 && (
          <p className="text-on-surface-variant">No recordings have been imported from other sources yet.</p>
        )}
        {loaded.status === 'ready' && loaded.credits.length > 0 && (
          <>
            <p className="text-on-surface-variant">
              Some word recordings come from Wikimedia Commons, where people share them under open licences. Thank you to everyone listed
              here. Each entry says what Tapi changed.
            </p>
            {ACCENTS.map((accent) => {
              const credits = loaded.credits.filter((c) => c.accent === accent);
              if (!credits.length) return null;
              return (
                <details key={accent}>
                  <summary className="cursor-pointer text-label-md">
                    {ACCENT_NAMES[accent]}: {credits.length} recordings
                  </summary>
                  <ul className="mt-2 space-y-1.5">
                    {credits.map((c) => (
                      <li key={`${c.kind}/${c.key}`}>
                        <span className="font-semibold">“{c.word}”</span> by {c.author},{' '}
                        {c.licenceUrl ? (
                          <a href={c.licenceUrl} target="_blank" rel="noreferrer" className="text-primary underline">
                            {c.licence}
                          </a>
                        ) : (
                          c.licence
                        )}
                        ,{' '}
                        {c.sourceUrl ? (
                          <a href={c.sourceUrl} target="_blank" rel="noreferrer" className="text-primary underline">
                            source
                          </a>
                        ) : (
                          c.source
                        )}
                        . {c.changes}
                      </li>
                    ))}
                  </ul>
                </details>
              );
            })}
          </>
        )}
      </div>
    </section>
  );
}
