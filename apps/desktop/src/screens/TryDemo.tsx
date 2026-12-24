/** The way in without a camera, a key or a willing partner. */
export function TryDemo({ onDemo }: { onDemo: (speed: number) => void }) {
  const at = (speed: number, words: string) => (
    <button type="button" className="link link-inline" onClick={() => onDemo(speed)}>
      {words}
    </button>
  );
  return (
    <>
      Try the demo, {at(1, 'at normal speed')} or {at(10, 'ten times faster')}.
    </>
  );
}
