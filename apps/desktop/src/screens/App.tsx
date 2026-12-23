import { type Kept, type Kind, toKeep } from '@within-two/core';
import { makeChimes, Terms } from '@within-two/ui';
import { type ReactNode, useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import type { About, Bridge, Place } from '../main/shared.ts';
import { DemoSource } from './demo.ts';
import { Frame } from './Frame.tsx';
import { Home } from './Home.tsx';
import { Key } from './Key.tsx';
import { LiveSource } from './live.ts';
import { Ready } from './Ready.tsx';
import { Recorder } from './recorder.ts';
import { Settings } from './Settings.tsx';
import { SittingScreen } from './SittingScreen.tsx';
import { IDLE, Sitting } from './sitting.ts';
import { makeClock } from './source.ts';

declare global {
  interface Window {
    withinTwo: Bridge;
  }
}

type Screen = 'home' | 'key' | 'ready' | 'sitting' | 'settings' | 'terms';

const CAMERA = 'camera';

export function App({ about }: { about: About }) {
  const bridge = window.withinTwo;
  const [screen, setScreen] = useState<Screen>('home');
  const [kind, setKind] = useState<Kind>('someone');
  const [hasKey, setHasKey] = useState(false);
  const [kept, setKept] = useState<Kept[]>([]);
  const [camera, setCamera] = useState(() => localStorage.getItem(CAMERA));
  /** Where to go once a key is in place. */
  const [after, setAfter] = useState<Screen>('ready');

  const refresh = useCallback(async () => {
    setHasKey(await bridge.hasKey());
    setKept(await bridge.kept());
  }, [bridge]);
  useEffect(() => void refresh(), [refresh]);

  const home = useCallback(() => {
    void refresh();
    setScreen('home');
  }, [refresh]);
  const open = useCallback((place: Place) => void bridge.open(place), [bridge]);
  const askForKey = (then: Screen) => {
    setAfter(then);
    setScreen('key');
  };

  switch (screen) {
    case 'home':
      return (
        <Home
          kept={kept}
          demo={about.demo}
          problem={about.sdkProblem}
          onBegin={(chosen) => {
            setKind(chosen);
            if (hasKey || about.demo) setScreen('ready');
            else askForKey('ready');
          }}
          onSettings={() => setScreen('settings')}
          onOpenFeatures={() => open('optional features')}
        />
      );
    case 'key':
      return (
        <Key
          onOpenPresage={() => open('presage account')}
          onTerms={() => setScreen('terms')}
          onSave={(text) => bridge.saveKey(text)}
          onDone={() => {
            void refresh();
            setScreen(after);
          }}
          onHome={home}
        />
      );
    case 'ready':
      return <Ready kind={kind} demo={about.demo} onNext={() => setScreen('sitting')} onHome={home} />;
    case 'sitting':
      return (
        <OneSitting
          kind={kind}
          about={about}
          camera={camera}
          onHome={home}
          onChangeKey={() => askForKey('ready')}
          onOpen={open}
        />
      );
    case 'settings':
      return (
        <Settings
          version={about.version}
          hasKey={hasKey}
          kept={kept}
          camera={camera}
          onCamera={(id) => {
            if (id) localStorage.setItem(CAMERA, id);
            else localStorage.removeItem(CAMERA);
            setCamera(id);
          }}
          onChangeKey={() => askForKey('settings')}
          onForgetKey={() => void bridge.forgetKey().then(refresh)}
          onForgetKept={() => void bridge.forgetKept().then(refresh)}
          onTerms={() => setScreen('terms')}
          onOpen={open}
          onHome={home}
        />
      );
    case 'terms':
      return (
        <Frame
          onHome={home}
          actions={
            <button type="button" className="link" onClick={home}>
              Back
            </button>
          }
        >
          <main className="page page-reading">
            <h1>Terms and privacy</h1>
            <Terms link={ExternalLink} />
          </main>
        </Frame>
      );
  }
}

/** The app can only open pages it knows by name, so links in the terms are matched to those. */
function ExternalLink({ to, children }: { to: string; children: ReactNode }) {
  const place: Place = to.includes('privacy')
    ? 'presage privacy'
    : to.includes('terms')
      ? 'presage terms'
      : 'issues';
  return (
    <button type="button" className="link link-inline" onClick={() => void window.withinTwo.open(place)}>
      {children}
    </button>
  );
}

interface SittingRoute {
  kind: Kind;
  about: About;
  camera: string | null;
  onHome: () => void;
  onChangeKey: () => void;
  onOpen: (place: Place) => void;
}

/** Holds one session for as long as it is on screen, and leaves nothing behind when it goes. */
function OneSitting({ kind, about, camera, onHome, onChangeKey, onOpen }: SittingRoute) {
  const [sitting] = useState(() => {
    const clock = makeClock(about.speed);
    return new Sitting(kind, {
      clock,
      source: () => (about.demo ? new DemoSource(clock, about.scene) : new LiveSource(camera)),
      recorder: new Recorder(),
      chimes: makeChimes(),
      // A demo that runs faster shouldn't give up sooner.
      idle: IDLE * about.speed,
    });
  });
  const view = useSyncExternalStore(sitting.subscribe, sitting.view);

  useEffect(() => {
    const bridge = window.withinTwo;
    const timer = setInterval(() => sitting.tick(), about.speed > 1 ? 30 : 125);
    const touch = () => sitting.touch();
    const signs = ['pointerdown', 'pointermove', 'keydown'] as const;
    for (const sign of signs) window.addEventListener(sign, touch);
    void bridge.stayAwake(true);
    return () => {
      clearInterval(timer);
      for (const sign of signs) window.removeEventListener(sign, touch);
      void bridge.stayAwake(false);
      sitting.close();
    };
  }, [sitting, about.speed]);

  const keep = async () => {
    const today = new Date();
    const day = [today.getFullYear(), today.getMonth() + 1, today.getDate()]
      .map((n) => String(n).padStart(2, '0'))
      .join('-');
    await window.withinTwo.keep(toKeep(view.session, view.seen, day));
    onHome();
  };

  return (
    <SittingScreen
      view={view}
      demo={about.demo}
      speed={about.speed}
      act={(action) => sitting.act(action)}
      onStart={() => sitting.start()}
      onRetry={() => void sitting.retry()}
      onHome={onHome}
      onChangeKey={onChangeKey}
      onOpen={onOpen}
      onKeep={() => void keep()}
    />
  );
}
