import { isOpen, type Kept, type Kind, toKeep } from '@within-two/core';
import { makeChimes } from '@within-two/ui';
import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import type { About, Bridge, Place } from '../main/shared.ts';
import { AllTerms } from './AllTerms.tsx';
import { DemoSource } from './demo.ts';
import { Frame } from './Frame.tsx';
import { Home } from './Home.tsx';
import { Key } from './Key.tsx';
import { LiveSource } from './live.ts';
import { Ready } from './Ready.tsx';
import { RecordedSource } from './recorded.ts';
import { Recorder } from './recorder.ts';
import { Settings } from './Settings.tsx';
import { SittingScreen } from './SittingScreen.tsx';
import { IDLE, Sitting } from './sitting.ts';
import { makeClock } from './source.ts';
import type { Demo } from './words.ts';

declare global {
  interface Window {
    withinTwo: Bridge;
  }
}

type Screen = 'home' | 'key' | 'ready' | 'sitting' | 'settings' | 'terms';

export function App({ about }: { about: About }) {
  const bridge = window.withinTwo;
  /** The screen that is showing, and the ones that led to it, so that Back goes back. */
  const [path, setPath] = useState<Screen[]>(['home']);
  const screen = path.at(-1) as Screen;
  const [kind, setKind] = useState<Kind>('someone');
  const [hasKey, setHasKey] = useState(false);
  const [kept, setKept] = useState<Kept[]>([]);
  const [camera, setCamera] = useState(about.camera);
  /** How fast the demo runs and what goes wrong in it, or null when it's the real thing. */
  const [demo, setDemo] = useState(() => (about.demo ? { speed: about.speed, scene: about.scene } : null));
  // One minute can come from a real session. None that has been published is long enough for two.
  const plays: Demo | null = demo && (kind === 'yourself' && !demo.scene ? 'recorded' : 'made up');
  /** Counts the sessions, because each one starts from nothing. */
  const [session, setSession] = useState(0);

  const refresh = useCallback(async () => {
    setHasKey(await bridge.hasKey());
    setKept(await bridge.kept());
  }, [bridge]);
  // Every screen starts from what is on disk.
  useEffect(() => void refresh(), [refresh, path]);
  useStrayClicks();

  const go = (to: Screen) => setPath([...path, to]);
  const back = () => setPath(path.length > 1 ? path.slice(0, -1) : path);
  const home = useCallback(() => setPath(['home']), []);
  const open = useCallback((place: Place) => void bridge.open(place), [bridge]);

  switch (screen) {
    case 'home':
      return (
        <Home
          kept={kept}
          demo={demo !== null}
          problem={demo ? null : about.sdkProblem}
          windows={about.platform === 'win32'}
          onBegin={(chosen) => {
            setKind(chosen);
            go(hasKey || demo ? 'ready' : 'key');
          }}
          onDemo={() => setDemo({ speed: 1, scene: '' })}
          // Started as a demo, the app never loaded Presage's software.
          onLeaveDemo={demo && !about.demo ? () => setDemo(null) : undefined}
          onSettings={() => go('settings')}
          onOpenFeatures={() => open('optional features')}
        />
      );
    case 'key':
      return (
        <Key
          demo={demo !== null}
          onOpen={open}
          onTerms={() => go('terms')}
          onSave={(text) => bridge.saveKey(text)}
          onDone={() => (path.at(-2) === 'settings' ? back() : setPath([...path.slice(0, -1), 'ready']))}
          onDemo={() => {
            setDemo({ speed: 1, scene: '' });
            setPath(path.at(-2) === 'settings' ? ['home'] : ['home', 'ready']);
          }}
          onBack={back}
          onHome={home}
        />
      );
    case 'ready':
      return <Ready kind={kind} demo={plays} onNext={() => go('sitting')} onBack={back} onHome={home} />;
    case 'sitting':
      return (
        <OneSitting
          key={session}
          kind={kind}
          demo={plays}
          speed={demo?.speed ?? 1}
          scene={demo?.scene}
          camera={camera}
          onHome={home}
          onAgain={() => {
            setSession(session + 1);
            // Whoever comes next hasn't sat down yet.
            setPath(kind === 'someone' ? ['home', 'ready'] : ['home', 'sitting']);
          }}
          onChangeKey={() => setPath(['home', 'key'])}
          onOpen={open}
        />
      );
    case 'settings':
      return (
        <Settings
          version={about.version}
          demo={demo !== null}
          hasKey={hasKey}
          kept={kept}
          camera={camera}
          onCamera={(name) => {
            setCamera(name);
            void bridge.pickCamera(name);
          }}
          onChangeKey={() => go('key')}
          onForget={async (what) => {
            await (what === 'key' ? bridge.forgetKey() : bridge.forgetKept());
            await refresh();
          }}
          onTerms={() => go('terms')}
          onOpen={open}
          onBack={back}
          onHome={home}
        />
      );
    case 'terms':
      return (
        <Frame onHome={home} onBack={back} demo={demo !== null}>
          <AllTerms />
        </Frame>
      );
  }
}

/**
 * The second half of a double click belongs to the screen it began on. Without this, double clicking
 * "Call them over" also pressed whichever answer appeared under the pointer on the card after it.
 */
function useStrayClicks() {
  useEffect(() => {
    let title = '';
    const check = (event: MouseEvent) => {
      const now = document.querySelector('h1')?.textContent ?? '';
      if (event.detail > 1 && now !== title) event.stopPropagation();
      title = now;
    };
    document.addEventListener('click', check, true);
    return () => document.removeEventListener('click', check, true);
  }, []);
}

interface SittingRoute {
  kind: Kind;
  demo: Demo | null;
  speed: number;
  scene?: string;
  camera: string | null;
  onHome: () => void;
  onAgain: () => void;
  onChangeKey: () => void;
  onOpen: (place: Place) => void;
}

/** Holds one session for as long as it is on screen, and leaves nothing behind when it goes. */
function OneSitting(props: SittingRoute) {
  const { kind, demo, speed, scene, camera, onHome, onAgain, onChangeKey, onOpen } = props;
  const [sitting] = useState(() => {
    const clock = makeClock(speed);
    return new Sitting(kind, {
      clock,
      source: () => {
        if (!demo) return new LiveSource(clock, camera);
        return demo === 'recorded' ? new RecordedSource(clock) : new DemoSource(clock, scene);
      },
      recorder: new Recorder(),
      chimes: makeChimes(),
      // A demo that runs faster shouldn't give up sooner.
      idle: IDLE * speed,
    });
  });
  const view = useSyncExternalStore(sitting.subscribe, sitting.view);
  const [kept, setKept] = useState<'yes' | 'no' | 'failed' | null>(null);

  const open = isOpen(view.session.step);
  useEffect(() => {
    if (!open) return;
    void window.withinTwo.stayAwake(true);
    return () => void window.withinTwo.stayAwake(false);
  }, [open]);

  useEffect(() => {
    const timer = setInterval(() => sitting.tick(), speed > 1 ? 30 : 125);
    const touch = () => sitting.touch();
    const signs = ['pointerdown', 'pointermove', 'keydown'] as const;
    for (const sign of signs) window.addEventListener(sign, touch);
    return () => {
      clearInterval(timer);
      for (const sign of signs) window.removeEventListener(sign, touch);
      sitting.close();
    };
  }, [sitting, speed]);

  const keep = async () => {
    const today = new Date();
    const day = [today.getFullYear(), today.getMonth() + 1, today.getDate()]
      .map((n) => String(n).padStart(2, '0'))
      .join('-');
    const done = await window.withinTwo.keep(toKeep(view.session, view.seen, day, demo !== null));
    setKept(done ? 'yes' : 'failed');
  };

  return (
    <SittingScreen
      view={view}
      demo={demo}
      speed={speed}
      act={(action) => sitting.act(action)}
      onStart={() => sitting.start()}
      onSkip={() => sitting.skip()}
      onRetry={() => void sitting.retry()}
      onHome={onHome}
      onChangeKey={onChangeKey}
      onOpen={onOpen}
      onKeep={() => void keep()}
      onDontKeep={() => setKept('no')}
      onAgain={onAgain}
      kept={kept}
    />
  );
}
