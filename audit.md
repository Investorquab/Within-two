# Internal audit

An attempt to break Within Two, made on 23 December 2026: the Windows app, its installer, the web page and this repository. It is an internal audit, done inside the project. Nobody independent has looked at it. What broke was fixed and then attacked again.

|                 |                                                                                                                                   |
| --------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Commit          | the one that adds this file                                                                                                       |
| Attacked        | the app from the code (Linux), the installed app on GitHub's Windows machines, the built web page, the git history, the workflows |
| Versions        | Electron 43.10.1, SmartSpectra Node SDK 3.5.0, Node 22                                                                            |
| Automated tests | 252 unit tests, 31 that drive the real app window, 10 for the web page                                                            |
| Left alone      | Presage's library and servers (their terms forbid taking them apart), GitHub's and Vercel's own systems                           |

## In short

| Area                      | What was tried                                                          | Result                                                |
| ------------------------- | ----------------------------------------------------------------------- | ----------------------------------------------------- |
| The count                 | 4,500 made-up minutes of awkward breathing, a clock that jumps          | 2 findings, fixed                                     |
| The app's window          | 21 ways out to the internet, a crash                                    | 2 findings, fixed                                     |
| The Presage key           | reading it back through the bridge, from error messages, from the disk  | held                                                  |
| Video and numbers         | playing the video after the end, damaged files, a full disk             | 3 findings, fixed                                     |
| Consent                   | agreeing by accident, skipping the question                             | held                                                  |
| Terms and privacy         | every sentence against Presage's policy and against what the app stores | 1 finding, fixed                                      |
| The installed program     | borrowing it to run other code, updating, uninstalling                  | held                                                  |
| The web page              | cookies, storage, outside requests, the camera                          | held                                                  |
| Code, packages, workflows | secrets in the history, known weaknesses, what a workflow leaves behind | 2 findings, 1 fixed, 1 accepted for the build machine |

Ten findings: 2 medium, 7 low, 1 for information. The worst was a wrong grade given with full confidence. Another point concerns the repository and not the app. It is with its owner and will be added here once it's settled.

## What it promises

1. A minute is only graded when the camera is sure.
2. The camera comes on after the person agrees, and goes off when they stop.
3. The video is never saved or sent, and it's gone after Finish or Stop.
4. The key is stored encrypted, goes only to Presage, and no screen can read it back.
5. Kept counts have no name and can be deleted at any time.
6. People read what goes to Presage before it goes. Nothing comes to the maker.
7. The demo talks to nobody.
8. The web page sets no cookies, tracks nothing and never uses the camera.

Bad luck is the likeliest attacker: a crash, a corrected clock, a full disk, somebody who can't sit still. After that come a hostile script inside the app's own window, a learner in a hurry, another person at the same computer, and a stranger reading this repository.

## What was tried

**The count.** Nine kinds of breathing, 500 minutes each, where the right number is known: steady, uneven, with sighs, held, shallow, noisy, fidgeting, slow and fast (`npm run fuzz -- 500`). Before F-1 was fixed, 28 of 3,612 graded minutes were three or more breaths off. Now it's 2 of 3,452. Four out of five are exactly right, 18% are one off and 2% are two off. For the clock, the tests let the computer's time jump back 20 seconds, back an hour and forward 20 seconds in the middle of a minute.

**The window.** From inside the page: `fetch`, beacon, image, WebSocket, EventSource, frame, six kinds of `link`, form, worker, WebTransport, and six kinds of WebRTC calls over UDP, TCP and TLS. The whole program was also watched from outside with `strace`. The demo, and the real app until somebody agrees, contact no address at all.

**The key.** A hostile script talked to the SDK's bridge by hand with 16 kinds of messages. It got seven answers, none with the key. A made-up key was sent to Presage and refused, and no part of it showed up on screen, in the output or in the app's files.

**Video and numbers.** The addresses of the recordings were kept and tried again after Finish, after going home and after Stop. All were gone. No part of a recording was ever found on the disk.

**Consent.** Enter and the space bar held down for three seconds, Enter pressed twelve times, twelve rounds of random keys, double clicks. Nobody agreed by accident. No minute starts without that button.

**The installed program.** Many Electron programs can be started as a plain script runner. This one ignores `ELECTRON_RUN_AS_NODE`, `NODE_OPTIONS` and `--inspect`. Installing over an older version keeps the key and the counts. Uninstalling removes them and leaves one file of Presage's own, which the terms name.

**The web page.** It asks for nothing from other sites, leaves nothing in the browser and never asks for the camera.

**This repository.** Every commit was searched for keys and private files. The workflows use fixed versions of other people's actions, and the only secret is used by a workflow that has to be started by hand.

## Findings

|      | Severity | What was wrong                                                                                                                                                         | How it showed                                                                                  | Fix                                                                                                                                                       |
| ---- | -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| F-1  | Medium   | A minute could be graded on a wrong count. Breaths missing at the start or the end hardly change the rhythm, and only the rhythm was compared with Presage's rate      | Take the last four breaths out of a steady minute of 17, and 13 was still trusted              | The number has to match as well (`23b7af6`). Checked again with other minutes, and on a real recording that still gets its grade                          |
| F-2  | Low      | The minute followed the computer's clock, which Windows may correct at any time                                                                                        | Clock back 20 seconds: the learner counted for 80 seconds and got 20 right, the camera said 15 | The app sets its clock once and then only counts forward (`611db45`). A jump now means no grade                                                           |
| F-3  | Low      | A hostile script in the window could reach the outside over WebRTC                                                                                                     | Six kinds of calls reached a listener, and the page learned the computer's address             | WebRTC may only use a proxy, and there is none (`86ed78d`). All six are silent now                                                                        |
| F-4  | Low      | An impossible date in the file with the counts left the app with an empty window, every time                                                                           | `2026-99-99`                                                                                   | Such entries are skipped (`c87fab2`)                                                                                                                      |
| F-5  | Low      | After a crash of the page the window stayed dead, and the screen never slept                                                                                           | Crashed it, also during the signal check with the real SDK running                             | It starts again from the first screen with the camera off (`a1dcbdc`)                                                                                     |
| F-6  | Medium   | The terms left things out: when sessions start and end is sent too, how long Presage keeps what, that some of it is kept for research, that the app remembers a camera | Read next to Presage's policy, and next to everything the app stores                           | All of it is in the terms (`21d00ba`, `4a44616`). A test lists what the app stores                                                                        |
| F-7  | Low      | The script that prepares the film clips stored the outline of a face next to the film                                                                                  | Read what its workflow keeps                                                                   | It keeps two numbers, the middle and the chin (`1bf9769`)                                                                                                 |
| F-8  | Info     | The tool that makes the installer brings ten known weaknesses in old packages. None are in the app                                                                     | `npm audit`                                                                                    | It has its own folder, so running the app from the code installs none of them (`1a9cf12`). Accepted for the build machine, which is thrown away each time |
| F-9  | Low      | If the app stopped halfway through saving, a second copy of the counts stayed, even after deleting them                                                                | Left such a copy, pressed Delete all counts                                                    | Both are deleted (`c1db0e5`)                                                                                                                              |
| F-10 | Low      | With a full disk, Keep and Save key did nothing and said nothing. The same happened to Delete all counts when another program held the file                            | Put a folder where the file should be                                                          | The screen says it (`7923595`, `55b42bb`)                                                                                                                 |

F-1 and F-6 are one step higher than their effect alone would make them, because they broke a promise. Each fix has a test that failed before it.

## What it can't promise

- **No real Presage session was watched.** The connection is encrypted and tied to Presage's certificate. What it sends is taken from Presage's policy and documentation.
- **The awkward breathing was made up,** and so was Presage's rate next to it. Real people are odder. A grade can still be two breaths off, very rarely three.
- **Other programs under the same Windows account** can do what that person can. They could start the app with a debugging port, as the tests here do, record the screen, or use the camera themselves.
- **Windows can copy a program's memory** to its page file, and with it parts of a video.
- **The installer isn't signed,** so Windows warns about it.
- **A school or an employer** who manages the computer may have copies of its files. The video is never in a file.
- **No second opinion** was asked for.

## Run it again

```bash
npm ci
npm run check            # types, style, unit tests, builds
npx playwright install chromium
npm run e2e              # the app window and the web page
npm run fuzz -- 500      # awkward breathing, about a minute
npm audit
```

The tests about attacks are in [`e2e/sdk.spec.ts`](e2e/sdk.spec.ts), [`e2e/installed.spec.ts`](e2e/installed.spec.ts), [`e2e/session.spec.ts`](e2e/session.spec.ts), [`apps/desktop/test`](apps/desktop/test) and [`packages/core/test`](packages/core/test). The installed program is tested by [`windows.yml`](.github/workflows/windows.yml).
