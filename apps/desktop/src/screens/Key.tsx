import { type FormEvent, useState } from 'react';
import type { KeySaved, Place } from '../main/shared.ts';
import { Frame } from './Frame.tsx';
import { TryDemo } from './TryDemo.tsx';

interface Props {
  demo: boolean;
  onOpen: (place: Place) => void;
  onTerms: () => void;
  onSave: (text: string) => Promise<KeySaved>;
  onDone: () => void;
  onDemo: () => void;
  onBack: () => void;
  onHome: () => void;
}

export function Key({ demo, onOpen, onTerms, onSave, onDone, onDemo, onBack, onHome }: Props) {
  const [text, setText] = useState('');
  const [result, setResult] = useState<KeySaved | null>(null);

  const save = async (event: FormEvent) => {
    event.preventDefault();
    const saved = await onSave(text);
    if (saved === 'saved') onDone();
    else setResult(saved);
  };

  return (
    <Frame onHome={onHome} onBack={onBack} demo={demo}>
      <main className="page">
        <section>
          <h1>Add your Presage key</h1>
          <p className="lead">
            Presage makes the software that measures breathing from the camera. The key is a long code that
            tells them whose account to use.
          </p>
          <p className="small">
            No key yet? <TryDemo onDemo={onDemo} />.
          </p>
        </section>
        <section>
          <ol className="steps">
            <li>
              <p>Make an account with Presage, or sign in to yours.</p>
              <p className="buttons">
                <button
                  type="button"
                  className="button button-plain"
                  onClick={() => onOpen('presage sign-up')}
                >
                  Make an account
                </button>
                <button type="button" className="link" onClick={() => onOpen('presage account')}>
                  Sign in
                </button>
              </p>
            </li>
            <li>
              <p>Copy the API key you find there.</p>
            </li>
            <li>
              <form onSubmit={save}>
                <label htmlFor="key">Paste it here.</label>
                <div className="paste">
                  <input
                    id="key"
                    type="password"
                    autoComplete="off"
                    spellCheck={false}
                    value={text}
                    onChange={(e) => {
                      setText(e.target.value);
                      setResult(null);
                    }}
                  />
                  <button type="submit" className="button" disabled={!text.trim()}>
                    Save key
                  </button>
                </div>
                <p role="status" className="small">
                  {result === 'not a key' &&
                    "That doesn't look like a key. Copy it again, without any spaces."}
                  {result === 'for now' &&
                    "It couldn't be kept safely on this computer. It works until you close the app."}
                  {result === null && 'Kept encrypted on this computer, and only sent to Presage.'}
                </p>
                {result === 'for now' && (
                  <button type="button" className="button" onClick={onDone}>
                    Carry on
                  </button>
                )}
              </form>
            </li>
          </ol>
          <p className="small">
            By using Within Two you accept its{' '}
            <button type="button" className="link" onClick={onTerms}>
              terms and privacy notice
            </button>
            .
          </p>
        </section>
      </main>
    </Frame>
  );
}
