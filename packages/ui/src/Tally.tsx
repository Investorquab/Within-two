interface Props {
  /** Left out when they lost count. */
  yours: number | null;
  /** Who made the other number. */
  name: string;
  /** It climbs while the marks appear. Null before it starts. */
  count: number | null;
}

/** Two numbers in the middle of the watch: the learner's, and the one to compare it with. */
export const Tally = ({ yours, name, count }: Props) => (
  <dl className="tally">
    {yours !== null && (
      <div>
        <dt>You</dt>
        <dd>{yours}</dd>
      </div>
    )}
    <div>
      <dt>{name}</dt>
      <dd data-count>{count ?? '\u2007'}</dd>
    </div>
  </dl>
);
