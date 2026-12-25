export const TERMS_DATE = '25 December 2026';

const PRESAGE_POLICY = 'https://presagetech.com/legal/privacy-policy';
const PRESAGE_TERMS = 'https://presagetech.com/legal/terms-of-service';
const ISSUES = 'https://github.com/Investorquab/Within-two/issues';

/** The terms and the privacy notice, word for word the same in the app and on the web page. */
export function Terms({
  link: Link,
}: {
  link: (props: { to: string; children: string }) => React.ReactNode;
}) {
  return (
    <div className="reading">
      <p>
        Within Two is made by Investorquab. These terms are between you and the maker, not Presage, the
        company behind the camera software. Last changed {TERMS_DATE}.
      </p>

      <h2>What it is for</h2>
      <ul>
        <li>Practising how to count someone's breathing. Everyone taking part has to be 18 or over.</li>
        <li>Only with someone who knows what it does and has agreed.</li>
        <li>
          It is not a medical device. It doesn't diagnose or treat anything, and it never says whether a
          breathing rate is healthy. If you're worried about someone's breathing, get medical help.
        </li>
        <li>
          It must not be used to pass, fail or grade a student, or to decide anything about someone's
          education, job, insurance or care.
        </li>
      </ul>

      <h2>What stays on your computer</h2>
      <ul>
        <li>
          The video. It's kept in memory so you can watch it back. It is never saved as a file or sent, and
          it's gone when you finish, stop or close the app.
        </li>
        <li>The numbers you type.</li>
        <li>
          Counts you choose to keep: the day, your numbers and the camera's, whether you were on your own, and
          whether it was the demo. No name. Delete them any time in Settings.
        </li>
        <li>Your Presage key, encrypted by your operating system.</li>
        <li>Which camera to use, if you picked one in Settings.</li>
        <li>
          If a school or employer looks after this computer, its backups can include these files. The video is
          never one of them.
        </li>
        <li>
          A small file of Presage's own, by which its software knows this computer. On Windows it's in
          AppData\Local\Presage. Uninstalling Within Two leaves it there.
        </li>
      </ul>

      <h2>What is sent</h2>
      <ul>
        <li>
          To Presage, in the United States: the breathing rate and chest movement measured from the picture,
          when each session started and ended, and technical details such as session and device identifiers
          and your IP address. No video, pictures, sound or names.
        </li>
        <li>
          Presage passes the measurements to Anthropic, whose AI writes a short summary. The app doesn't show
          it, and it can't be turned off.
        </li>
        <li>The app turns off Presage's extra technical reports.</li>
        <li>
          Presage keeps the measurements while the Presage account behind the key is open, and for up to 60
          days after it closes. It keeps records of use for up to a year, and security records for up to
          seven. Measurements that no longer point to a person or a device can be kept for good, for research
          and to train Presage's own models.
        </li>
        <li>
          To have yours deleted, write to support@presagetech.com. The app never sends a name, so Presage may
          ask for details to find them. Its own policy, with the rest, is{' '}
          <Link to={PRESAGE_POLICY}>on its website</Link>.
        </li>
        <li>To the maker: nothing. There is no server, no account and no tracking.</li>
      </ul>

      <h2>The web page</h2>
      <p>
        It sets no cookies and tracks nothing. It never uses your camera, and what you type stays in your
        browser. Vercel hosts it and, like any host, sees the address each visit comes from.
      </p>

      <h2>The rest</h2>
      <ul>
        <li>
          The camera can be wrong. The app says so when it isn't sure, but it can't catch every mistake.
        </li>
        <li>
          The app, and Presage's technology inside it, come as they are, without any warranty. As far as the
          law allows, neither the maker nor Presage is liable for what comes of using them.
        </li>
        <li>
          Don't take Presage's software apart to find out how it works, and don't use it to diagnose or treat
          anyone. The app's own code is open source under the MIT licence. Presage's isn't: it has{' '}
          <Link to={PRESAGE_TERMS}>its own terms</Link>.
        </li>
        <li>Presage didn't make this app and doesn't endorse it.</li>
        <li>
          Questions or problems: <Link to={ISSUES}>open an issue on GitHub</Link>. Issues are public, so leave
          out anything private.
        </li>
      </ul>
    </div>
  );
}
