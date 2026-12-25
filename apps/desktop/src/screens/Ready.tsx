import type { Kind } from '@within-two/core';
import { Dial } from '@within-two/ui';
import type { ReactNode } from 'react';
import { Frame } from './Frame.tsx';
import type { Demo } from './words.ts';

interface Props {
  kind: Kind;
  demo: Demo | null;
  onNext: () => void;
  onBack: () => void;
  onHome: () => void;
}

/**
 * Read by the learner, before anyone sits down in front of the screen. It shows the same watches the
 * result fills in later.
 */
export function Ready({ kind, demo, onNext, onBack, onHome }: Props) {
  const alone = kind === 'yourself';
  return (
    <Frame onHome={onHome} onBack={onBack} demo={demo}>
      <main className={alone ? 'result result-alone' : 'result'}>
        <div className="result-title">
          <h1>{alone ? 'One minute on your own' : 'Before they sit down'}</h1>
          <p className="lead">
            {alone
              ? 'It begins when you press start, and two chimes end it.'
              : "Read this on your own: they'll face the screen, and nothing on it says when you start. Two chimes end each minute."}
          </p>
        </div>
        {alone ? (
          <Plan title="Your minute" text="The camera counts too.">
            Count in your head and breathe as you usually would. One rise and one fall is one breath.
          </Plan>
        ) : (
          <>
            <Plan title="First minute" text="Don't say when.">
              Hold their wrist as if you're taking their pulse. Press “Fingers in place” and count their
              breaths instead. One rise and one fall is one breath.
            </Plan>
            <Plan title="Second minute" text="Tell them first.">
              Say you're going to count their breathing. Then count again.
            </Plan>
          </>
        )}
        <aside>
          <h2>Where to sit</h2>
          <p>
            {alone
              ? 'Face the camera, with your face and chest in the picture. Have the light in front of you, and wear a plain, light top.'
              : 'They face the camera, light in front of them, face and chest in the picture. A plain, light top helps. You sit out of the picture.'}
          </p>
          <button type="button" className="button result-next" onClick={onNext}>
            {alone ? "I'm ready" : 'Call them over'}
          </button>
        </aside>
      </main>
    </Frame>
  );
}

function Plan({ title, text, children }: { title: string; text: string; children: ReactNode }) {
  return (
    <section className="watch">
      <div className="watch-top">
        <h2>{title}</h2>
        <p>{text}</p>
      </div>
      <Dial label={`${title}, sixty seconds`} at={0}>
        <p className="dial-text">{children}</p>
      </Dial>
    </section>
  );
}
