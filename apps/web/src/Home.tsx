import { Challenge } from './Challenge.tsx';
import { GUIDE, LINKS } from './links.ts';
import { Shell } from './Shell.tsx';

export function Home() {
  return (
    <Shell>
      <main>
        <Challenge />
        <Why />
        <TheApp />
        <Sent />
        <GetIt />
      </main>
    </Shell>
  );
}

function Why() {
  return (
    <section className="why">
      <div>
        <h2>Why two breaths matter</h2>
        <p>
          The <a href={LINKS.handbook}>exam handbook</a> for nurse aides in Northern California asks for a
          full minute, and a number “within plus or minus 2 breaths of evaluator's reading”. In a{' '}
          <a href={LINKS.study}>2018 study of 82 volunteers</a>, two things moved the number by about that
          much.
        </p>
        <p>
          One is a shortcut. Counting for 15 seconds and multiplying by four came out about two short. The
          other is the person. Those who were told that their breathing would be counted breathed about two
          breaths a minute slower, so even a perfect count missed how they'd been breathing.
        </p>
        <p>
          That's why a <a href={LINKS.textbook}>textbook for care assistants</a> says to count right after the
          pulse, with your fingers still on the wrist, so the person isn't aware of it. The exam has you
          explain first, “for testing purposes”.
        </p>
      </div>
      <Allowance />
    </section>
  );
}

/** How far the number moves, and what the exam allows for a count. The positions are in the style sheet. */
function Allowance() {
  return (
    <figure className="allowance">
      <figcaption>
        <b>Each one moves the number by about two</b>
        Average difference, in breaths a minute
      </figcaption>
      <div className="allowance-plot">
        <p className="allowance-row allowance-told">
          Told first, people breathe slower <b>−2.1</b>
        </p>
        <div className="allowance-count">
          <p className="allowance-band">The exam allows a count to be two out</p>
          <p className="allowance-row allowance-short">
            15 seconds, times four <b>−2.2</b>
          </p>
        </div>
        <ol aria-hidden="true">
          <li>−2</li>
          <li>−1</li>
          <li>0</li>
          <li>+1</li>
          <li>+2</li>
        </ol>
      </div>
    </figure>
  );
}

function TheApp() {
  return (
    <section className="app" id="app">
      <div>
        <h2>Then try it on someone you know</h2>
        <p>
          Within Two is a Windows app for two people. You hold a relative's wrist and count their breathing
          for a minute, and your webcam counts the same minute. First you don't say when. Then you tell them,
          and count again.
        </p>
        <p>Nobody around? You can do one minute on your own breathing.</p>
        <p>
          <a href="/film">Watch the film</a>. It takes a little over two minutes.
        </p>
      </div>
      <img
        src="/pictures/seats.svg"
        width="1280"
        height="832"
        alt="Two people at a table, seen from above. The laptop's camera sees the chest of one of them. The other sits beside them, out of the picture, with two fingers on their wrist."
      />
      <div>
        <p>
          Afterwards you both see the two counts, breath by breath. You can watch the minutes back, with the
          chest movement Presage measured drawn round the watch and a mark for every breath. When the camera
          isn't sure, it says so and gives no answer.
        </p>
      </div>
      <figure>
        <img
          src="/pictures/result.webp"
          width="1360"
          height="765"
          alt="The app's result: two watches side by side, a mark at every breath. One is for the minute that wasn't announced, one for the minute after they were told."
        />
        <figcaption>
          A live session, measured by the SmartSpectra SDK. The man in front of the camera was computer-made,
          with 16 breaths in the first minute and 14 in the second.
        </figcaption>
      </figure>
    </section>
  );
}

function Sent() {
  return (
    <section className="sent" id="sent">
      <h2>What the camera sees, and who gets what</h2>
      <div className="two">
        <div>
          <h3>Stays on your computer</h3>
          <ul>
            <li>The video. It's only held in memory, and it's gone when you finish or stop.</li>
            <li>The numbers you type.</li>
            <li>Counts you both choose to keep. No names.</li>
          </ul>
        </div>
        <div>
          <h3>Goes to Presage</h3>
          <ul>
            <li>
              The breathing rate and chest movement, as numbers, with technical details such as your IP
              address.
            </li>
            <li>
              Presage has Anthropic's AI write a summary of them. The app doesn't show that summary, and it
              can't be turned off.
            </li>
          </ul>
        </div>
      </div>
      <p>
        The person on camera reads a short version of this first, and agrees by pressing the button
        themselves. Either of you can stop at any moment.{' '}
        <a href="/terms">The full terms and privacy notice</a> is one short page.
      </p>
    </section>
  );
}

function GetIt() {
  return (
    <section className="get" id="get">
      <div>
        <h2>Get the app</h2>
        <p>You need:</p>
        <ul>
          <li>a Windows 10 or 11 PC with a webcam</li>
          <li>
            your own key from <a href={LINKS.presage}>Presage</a>, whose software measures the breathing.
            Their trial is free and needs no credit card
          </li>
          <li>an adult who says yes, or just yourself</li>
        </ul>
        <p>Without them, its first screen has a demo to look around in.</p>
        <p className="buttons">
          <a className="button" href={LINKS.installer}>
            Download for Windows
          </a>
        </p>
      </div>
      <div>
        <h3>Windows will warn you</h3>
        <p>
          The app isn't signed, because a certificate costs money. Windows shows “Windows protected your PC”.
          Choose <b>More info</b>, then <b>Run anyway</b>. If it doesn't give you that choice,{' '}
          <a href={`${GUIDE}#install-it-on-windows`}>the guide</a> says why.
        </p>
        <h3>On Linux or a Mac with Apple silicon</h3>
        <p>
          There's no installer, but it <a href={LINKS.runFromCode}>runs from the code</a>.
        </p>
        <h3>To remove it</h3>
        <p>
          Uninstall it like any app. That deletes your key and your kept counts too. Presage's software leaves
          one small file of its own, in AppData\Local\Presage.
        </p>
      </div>
    </section>
  );
}
