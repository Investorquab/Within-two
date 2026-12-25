import { GUIDE, LINKS, source } from './links.ts';
import { Recorded } from './Recorded.tsx';
import { Shell } from './Shell.tsx';

const WORK = [
  ['The live camera goes into the SmartSpectra SDK', 'apps/desktop/src/screens/live.ts'],
  [
    'Your key is added on the way, where no screen can read it. Only CHEST_BREATHING and BREATHING_RATE are asked for',
    'apps/desktop/src/main/guard.ts',
  ],
  ['The chest movement becomes counted breaths', 'packages/core/src/breaths.ts'],
  [
    "Presage's own rate and its confidence decide whether a minute gets an answer",
    'packages/core/src/camera.ts',
  ],
  ["Presage's checks on the picture become one plain hint at a time", 'apps/desktop/src/screens/words.ts'],
] as const;

const RULES = [
  [
    'A live Presage signal',
    'Two of them, breathing rate and chest movement, from a live webcam. Every result depends on both. On your own, the watch draws the chest movement live before you start to count.',
  ],
  [
    'Nobody measured in secret',
    'The person on camera reads that they will be counted once without being told when, and agrees by pressing the button. “Measuring” stays on screen, and Stop works at every step.',
  ],
  [
    'No diagnosis or medical decisions',
    'It compares two counts of the same minute. It never says whether a rate is high, low or normal. The tests search every screen for words like that.',
  ],
  [
    'Consent and data handling',
    'One page, word for word the same in the app and here. The person on camera gets a shorter card first.',
  ],
  ['New work', 'Written during the challenge. The first commit is from 23 December 2026.'],
] as const;

export function Judges() {
  return (
    <Shell>
      <main className="page reading">
        <h1>For judges</h1>
        <p className="lead">
          Within Two is for people training as care assistants. They practise counting a relative's breathing
          while a webcam counts the same minute, and they see what happens to the number once the person is
          told.
        </p>

        <h2>Try it in a minute</h2>
        <ol>
          <li>
            <a href="/">Count the first round</a>. It takes 20 seconds and needs no camera. Then press “Watch
            it back” and check the marks yourself.
          </li>
          <li>
            Play on to the third round. It's a full minute that somebody really breathed, as the SmartSpectra
            SDK measured it.
          </li>
          <li>
            Run a whole session without a key or a webcam, in the app's demo. On Windows, pick it on the app's
            first screen. From the code, it's <code>npm install</code>, then <code>npm run app:demo</code>.
            “On your own” plays a real SmartSpectra recording. “Count someone” plays a made-up signal, and the
            screen says so. “Skip to the end” saves you the rest of a minute.{' '}
            <a href={LINKS.runFromCode}>The README</a> has one more step for Ubuntu.
          </li>
        </ol>
        <p>
          <a href="/film">The film</a> takes two minutes and is all in writing too.{' '}
          <a href={GUIDE}>The guide</a> goes through the app screen by screen.
        </p>

        <h2 id="signal">Real signals, counted here</h2>
        <p>
          Two real SmartSpectra sessions by two people. They aren't mine: the makers of{' '}
          <a href="https://github.com/Sarcastic-Soul/glassbreath">Glassbreath</a> and{' '}
          <a href="https://github.com/PawanBhandari03/smartspectra-challenge">CrossRoads</a>, two entries from
          November, recorded and published them. The red line is the chest movement that the SDK sent, with
          the jitter and the slow drift taken out. The line, the marks and the count are worked out in your
          browser, by the code the app uses.
        </p>
        <Recorded />
        <p>
          The slider goes to every second at which a minute can begin. Of those 196 minutes, 72 get an answer:
          65 are the same as a count of the waves by eye, and 7 are one breath out. In the others, Presage
          wasn't sure for long enough, or its rate doesn't fit the waves you can see.
        </p>
        <p>
          With a live camera, the app first waits until Presage has been sure three times in a row. After 90
          seconds it offers to carry on anyway, but in both sessions 34 were enough. What's left of
          Glassbreath is too short for a minute then. In CrossRoads, 49 of the 138 minutes that are left get
          an answer.
        </p>
        <p className="small">
          © Anish Kumar and © PawanCodes, under the <a href="/licences.txt">MIT licence</a>.
        </p>

        <h2>Where Presage does the work</h2>
        <table>
          <tbody>
            {WORK.map(([what, file]) => (
              <tr key={file}>
                <th scope="row">{what}</th>
                <td>
                  <a href={source(file)}>{file.split('/').at(-1)}</a>
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <h2>What happens to one minute</h2>
        <ol className="chain">
          <li>The webcam picture goes to the SDK, which works on this computer.</li>
          <li>The SDK gives back the chest movement and a breathing rate with a confidence.</li>
          <li>The app marks the top of every wave in that movement and counts the marks.</li>
          <li>
            The marks have to agree with Presage's own rate, at a confidence of 60 or more. If they don't, or
            the signal drops out, there is no answer.
          </li>
          <li>
            Your number against the marks: none or one apart is within two, and two is only just within. Three
            is too close to call, because the camera can be a breath out itself. Four or more is outside.
          </li>
        </ol>

        <h2>How it keeps to the rules</h2>
        <table>
          <tbody>
            {RULES.map(([rule, how]) => (
              <tr key={rule}>
                <th scope="row">{rule}</th>
                <td>{how}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <h2>Limits</h2>
        <ul>
          <li>
            <b>No live session is on record yet.</b> So far the app has been tested with made-up signals, with
            the two real sessions above, and with the real SDK up to the point where Presage refuses a made-up
            key.
          </li>
          <li>
            It needs light, a person sitting still and about 45 seconds to settle. Uneven breathing often gets
            no answer, and slower than about eight breaths a minute never does.
          </li>
          <li>One person and two minutes prove nothing about people in general. The result says so.</li>
          <li>
            The person on camera has read that they'll be counted, only not when. The studies compared people
            who knew with people who didn't, so being told may change less here.
          </li>
          <li>
            The installer is for Windows and isn't signed. On Linux or a Mac with Apple silicon the app runs
            from the code.
          </li>
          <li>
            It's for practice. Presage's terms and the app's own both rule out using it to grade students.
          </li>
        </ul>
      </main>
    </Shell>
  );
}
