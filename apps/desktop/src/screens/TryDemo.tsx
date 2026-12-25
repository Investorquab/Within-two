/** The way in without a camera, a key or a willing partner. */
export const TryDemo = ({ onDemo }: { onDemo: () => void }) => (
  <button type="button" className="link link-inline" onClick={onDemo}>
    Try the demo
  </button>
);
