import scenes from './film.json';
import { Shell } from './Shell.tsx';

const clock = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

export const Film = () => (
  <Shell>
    <main className="page reading page-film">
      <h1>The film</h1>
      <p className="lead">Two minutes, with sound. All of it is in writing below.</p>
      <video
        controls
        playsInline
        preload="metadata"
        poster="/film/poster.webp"
        width="1920"
        height="1080"
        aria-label="Within Two in two minutes"
      >
        <source src="/film/within-two.mp4" type="video/mp4" />
        <source src="/film/within-two.webm" type="video/webm" />
        <track kind="captions" src="/film/within-two.vtt" srcLang="en" label="English" />
      </video>

      <h2>What is real in it, and what isn't</h2>
      <ul>
        <li>
          The man at the start is computer-made and shows nobody. I set his breaths, so the right count is
          known.
        </li>
        <li>
          The app is real, and here it runs its demo, with a drawn person. With two people, its signal is made
          up. No camera measures anyone in this film.
        </li>
        <li>
          On your own, the signal is real: a SmartSpectra session by the maker of{' '}
          <a href="https://github.com/PawanBhandari03/smartspectra-challenge">CrossRoads</a> (© PawanCodes).
          The minute without an answer and the last round on the web page come from the same recording. The
          second session is by the maker of{' '}
          <a href="https://github.com/Sarcastic-Soul/glassbreath">Glassbreath</a> (© Anish Kumar).{' '}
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
