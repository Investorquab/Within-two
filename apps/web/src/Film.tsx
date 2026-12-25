import scenes from './film.json';
import { Shell } from './Shell.tsx';

const clock = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

export const Film = () => (
  <Shell>
    <main className="page reading page-film">
      <h1>The film</h1>
      <p className="lead">A little over two minutes, with sound. All of it is in writing below.</p>
      <video
        controls
        playsInline
        preload="metadata"
        poster="/film/poster.webp"
        width="1920"
        height="1080"
        aria-label="The film about Within Two"
      >
        <source src="/film/within-two.mp4" type="video/mp4" />
        <source src="/film/within-two.webm" type="video/webm" />
        <track kind="captions" src="/film/within-two.vtt" srcLang="en" label="English" />
      </video>

      <h2>What is real in it, and what isn't</h2>
      <ul>
        <li>
          The man is computer-made and shows nobody. I set his breaths, so the right count is known: 16 in a
          minute, and 14 in the one after he's told. Nobody really told him anything.
        </li>
        <li>
          His sessions are live. The app gets him as its webcam picture, and everything after that is real:
          the whole app, filmed from the screen, with the SmartSpectra SDK and Presage's own servers. Only the
          waiting is cut out, and one replay runs 15 times as fast.{' '}
          <a href="/judges#live">How that works, and what it can't show</a>
        </li>
        <li>
          The person with 18 breaths is real. That's a SmartSpectra session by the maker of{' '}
          <a href="https://github.com/Sarcastic-Soul/glassbreath">Glassbreath</a> (© Anish Kumar). The minute
          without an answer and the last round on the web page come from another one, by the maker of{' '}
          <a href="https://github.com/PawanBhandari03/smartspectra-challenge">CrossRoads</a> (© PawanCodes).{' '}
          <a href="/judges#signal">You can play both yourself.</a>
        </li>
        <li>Both voices are computer-made.</li>
      </ul>

      <h2>In writing</h2>
      <table>
        <thead>
          <tr>
            <th scope="col">From</th>
            <th scope="col">What you see</th>
            <th scope="col">What you hear</th>
          </tr>
        </thead>
        <tbody>
          {scenes.map(({ at, see, say }) => (
            <tr key={at}>
              <th scope="row">{clock(at)}</th>
              <td data-is="You see">{see}</td>
              <td data-is="You hear">{say}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </main>
  </Shell>
);
