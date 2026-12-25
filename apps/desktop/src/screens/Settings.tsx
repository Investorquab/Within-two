import type { Kept } from '@within-two/core';
import { useEffect, useState } from 'react';
import type { Place } from '../main/shared.ts';
import { Frame } from './Frame.tsx';
import { Counts } from './Home.tsx';

interface Props {
  version: string;
  demo: boolean;
  hasKey: boolean;
  kept: Kept[];
  /** The name of the one that was picked. */
  camera: string | null;
  onCamera: (name: string | null) => void;
  onChangeKey: () => void;
  /** Fails if the file can't be deleted. */
  onForget: (what: 'key' | 'counts') => Promise<void>;
  onTerms: () => void;
  onOpen: (place: Place) => void;
  onBack: () => void;
  onHome: () => void;
}

export function Settings(props: Props) {
  const { version, demo, hasKey, kept, camera, onCamera, onOpen, onHome } = props;
  /**
   * By name. Two of the same make have the same one, and then the first is as good as the second. Null until
   * the list is in, so that the picked one isn't called missing before anybody has looked.
   */
  const [cameras, setCameras] = useState<string[] | null>(null);
  useEffect(() => {
    void navigator.mediaDevices
      .enumerateDevices()
      .then((all) => all.filter(({ kind, label }) => kind === 'videoinput' && label))
      .then((found) => setCameras([...new Set(found.map(({ label }) => label))]))
      .catch(() => setCameras([]));
  }, []);
  const [stuck, setStuck] = useState<'key' | 'counts' | null>(null);
  const forget = (what: 'key' | 'counts') =>
    void props.onForget(what).then(
      () => setStuck(null),
      () => setStuck(what),
    );

  return (
    <Frame onHome={onHome} onBack={props.onBack} demo={demo}>
      <main className="page settings">
        <section>
          <h1>Settings</h1>
          <p className="buttons buttons-stacked">
            <button type="button" className="link" onClick={props.onTerms}>
              Terms and privacy
            </button>
            <button type="button" className="link" onClick={() => onOpen('issues')}>
              Report a problem
            </button>
            <button type="button" className="link" onClick={() => onOpen('code')}>
              Source code and licences
            </button>
          </p>
          <p className="small">Version {version}</p>
        </section>
        <section>
          <h2>
            <label htmlFor="camera">Camera</label>
          </h2>
          <select id="camera" value={camera ?? ''} onChange={(e) => onCamera(e.target.value || null)}>
            <option value="">{cameras?.length === 0 ? 'No camera found' : 'The first one found'}</option>
            {cameras?.map((name) => (
              <option key={name}>{name}</option>
            ))}
            {camera && !cameras?.includes(camera) && (
              <option value={camera}>
                {camera}
                {cameras && ', not plugged in'}
              </option>
            )}
          </select>

          <h2>Presage key</h2>
          <p>{hasKey ? 'A key is in place. It is never shown again.' : 'No key yet.'}</p>
          <p className="buttons">
            <button type="button" className="button button-plain button-small" onClick={props.onChangeKey}>
              {hasKey ? 'Change the key' : 'Add a key'}
            </button>
            {hasKey && (
              <button
                type="button"
                className="button button-plain button-small"
                onClick={() => forget('key')}
              >
                Forget the key
              </button>
            )}
          </p>
          {stuck === 'key' && <Stuck />}

          {kept.length > 0 ? (
            <>
              <Counts kept={[...kept].reverse()} />
              <p className="buttons">
                <button
                  type="button"
                  className="button button-plain button-small"
                  onClick={() => forget('counts')}
                >
                  Delete all counts
                </button>
              </p>
              {stuck === 'counts' && <Stuck />}
            </>
          ) : (
            <>
              <h2>Your counts</h2>
              <p>None kept.</p>
            </>
          )}
        </section>
      </main>
    </Frame>
  );
}

const Stuck = () => (
  <p role="alert">That didn't work. Another program may be using the file, so try again in a moment.</p>
);
