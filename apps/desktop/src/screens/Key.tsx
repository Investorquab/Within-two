import { type FormEvent, useState } from 'react';
import type { KeySaved } from '../main/shared.ts';
import { Frame } from './Frame.tsx';
import { WebPage } from './WebPage.tsx';

interface Props {
  onOpenPresage: () => void;
  onTerms: () => void;
  onSave: (text: string) => Promise<KeySaved>;
  onDone: () => void;
  onHome: () => void;
}

export function Key({ onOpenPresage, onTerms, onSave, onDone, onHome }: Props) {
  const [text, setText] = useState('');
  const [result, setResult] = useState<KeySaved | null>(null);

  const save = async (event: FormEvent) => {
    event.preventDefault();
    const saved = await onSave(text);
    if (saved === 'saved') onDone();
    else setResult(saved);
  };

  return (
    <Frame
      onHome={onHome}
      actions={
        <button type="button" className="link" onClick={onHome}>
          Back
        </button>
      }
    >
      <main className="page">
        <section>
          <h1>Add your Presage key</h1>
          <p className="lead">
            Presage makes the software that measures breathing from the camera. The key tells them whose
            account to use.
          </p>
          <p className="small">
            No key yet? Practise on <WebPage />.
          </p>
        </section>
        <section>
          <ol className="steps">
            <li>
              <p>Open your Presage account, or make one.</p>
              <button type="button" className="button button-plain" onClick={onOpenPresage}>
                Open Presage
              </button>
            </li>
            <li>
              <p>Copy your API key.</p>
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
                    "This computer can't encrypt it, so it wasn't saved. It works until you close the app."}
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
