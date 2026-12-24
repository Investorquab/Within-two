# Internal audit

An attempt to break Within Two, made on 23 and 24 December 2026: the Windows app, its installer, the web page and this repository. It was done inside the project, and nobody independent has looked at it. What broke was fixed and then attacked again.

Left alone: Presage's library and servers, whose terms forbid taking them apart, and GitHub's and Vercel's own systems.

## What it promises

1. A minute only gets an answer when the camera is sure.
2. The camera comes on after the person agrees, and goes off when they stop.
3. The video is never saved or sent, and it's gone after Finish or Stop.
4. The key is stored encrypted, goes only to Presage, and no screen can read it back.
5. Kept counts have no name and can be deleted at any time.
6. People read what goes to Presage before it goes. Nothing comes to the maker.
7. The demo talks to nobody.
8. The web page sets no cookies, tracks nothing and never uses the camera.

Bad luck is the likeliest attacker: a crash, a corrected clock, a full disk, somebody who can't sit still. After that come a hostile script inside the app's own window, a learner in a hurry, another person at the same computer, and a stranger reading this repository.

## What was tried

| Area                  | How it was attacked                                                                                                                                                                                                                                                              | Result                                    |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------- |
| The count             | 4,500 made-up minutes in nine kinds of awkward breathing, where the right number is known. A clock that jumps back 20 seconds, back an hour and forward 20 seconds in the middle of a minute. A minute in which Presage says next to nothing                                     | 3 findings, fixed                         |
| The app's window      | 21 ways out to the internet from inside the page, among them `fetch`, WebSocket, frames, forms, workers and six kinds of WebRTC calls. A crash of the page. The whole program watched from outside: until somebody agrees, and always in the demo, it contacts no address at all | 2 findings, fixed                         |
| The SDK               | Its README and guides read next to the app, line by line. Its errors, one by one, sent through a session. The computer's clock moved while the camera runs                                                                                                                       | 2 findings, fixed                         |
| The Presage key       | 16 kinds of messages sent to the SDK's bridge by hand. A made-up key sent to Presage, then looked for on the screen, in the output and in the app's files                                                                                                                        | Held                                      |
| Video and numbers     | The addresses of the recordings, tried again after Finish, after going home and after Stop. The disk searched for any part of a recording. Damaged files and a full disk                                                                                                         | 3 findings, fixed                         |
| Consent               | Enter and the space bar held down, Enter pressed twelve times, twelve rounds of random keys, double clicks                                                                                                                                                                       | Held                                      |
| Terms and privacy     | Every sentence held against Presage's policy and against what the app stores                                                                                                                                                                                                     | 1 finding, fixed                          |
| The installed program | Started as a plain script runner with `ELECTRON_RUN_AS_NODE`, `NODE_OPTIONS` and `--inspect`. Installed over an older version. Uninstalled, and the disk searched for leftovers                                                                                                  | Held                                      |
| The web page          | Cookies, storage, requests to other sites, the camera                                                                                                                                                                                                                            | Held                                      |
| Code and packages     | Every commit searched for keys and private files. Known weaknesses in packages. What a workflow leaves behind                                                                                                                                                                    | 1 finding, accepted for the build machine |

## What broke

| Severity | What was wrong                                                                                                                                                          | How it showed                                                                                  | Fix                                                                                                                                                                                    |
| -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Medium   | A minute could be checked against a wrong count. Breaths missing at the start or the end hardly change the rhythm, and only the rhythm was compared with Presage's rate | Take the last four breaths out of a steady minute of 17, and 13 was still trusted              | The number has to match as well. Of 3,379 made-up minutes with an answer, 2 are three breaths off now. Without the check it would be 9 of 3,495                                        |
| Medium   | When a slow camera makes the SDK end its session, the app only gave a hint. The camera stayed on, nothing was measured, and after 90 seconds it offered to start anyway | Read the SDK's guide, then sent that error through a session                                   | The camera goes off, and the screen says what happened and how to try again                                                                                                            |
| Medium   | The terms left things out: when sessions start and end is sent too, how long Presage keeps what, that some of it is kept for research, that the app remembers a camera  | Read next to Presage's policy, and next to everything the app stores                           | All of it is in the terms. A test lists what the app stores                                                                                                                            |
| Low      | One confident breathing rate in a whole minute was enough for an answer                                                                                                 | Left out all of Presage's rates but one                                                        | Eight are needed. A real recording had 15 to 18                                                                                                                                        |
| Low      | The minute followed the computer's clock, which Windows may correct at any time                                                                                         | Clock back 20 seconds: the learner counted for 80 seconds and got 20 right, the camera said 15 | The app reads the clock once and then only counts forward. The SDK turned out to do the same. If Windows corrects its clock between the two, the signal is lined up by when it arrives |
| Low      | A hostile script in the window could reach the outside over WebRTC                                                                                                      | Six kinds of calls reached a listener, and the page learned the computer's address             | WebRTC may only use a proxy, and there is none. All six are silent now                                                                                                                 |
| Low      | An impossible date in the file with the counts left the app with an empty window, every time                                                                            | `2026-99-99`                                                                                   | Such entries are skipped                                                                                                                                                               |
| Low      | After a crash of the page the window stayed dead, and the screen never slept                                                                                            | Crashed it, also during the signal check with the real SDK running                             | It starts again from the first screen with the camera off                                                                                                                              |
| Low      | If the app stopped halfway through saving, a second copy of the counts stayed, even after deleting them                                                                 | Left such a copy, pressed Delete all counts                                                    | Both are deleted                                                                                                                                                                       |
| Low      | With a full disk, Keep and Save key did nothing and said nothing. The same happened to Delete all counts when another program held the file                             | Put a folder where the file should be                                                          | The screen says it                                                                                                                                                                     |
| Info     | The rules for the app's page left out a worker that the SDK's README asks for                                                                                           | Read the README next to the rules. The camera's pictures reached the SDK all the same          | Allowed, still without a way to the internet. A test counts the pictures                                                                                                               |
| Info     | The tool that makes the installer brings ten known weaknesses in old packages. None are in the app                                                                      | `npm audit`                                                                                    | It has its own folder, so running the app from the code installs none of them. Accepted for the build machine, which is thrown away each time                                          |

The three that broke a promise are a step higher than their effect alone would make them. Each fix has a test that failed before it.

## What it can't promise

- **The awkward breathing was made up,** and so was Presage's rate next to it. Real people are odder. An answer can still be two breaths off, very rarely three.
- **What the SDK sends** is encrypted and tied to Presage's certificate. The app's terms go by Presage's policy and documentation.
- **Other programs under the same Windows account** can do what that person can. They could record the screen, or use the camera themselves.
- **Windows can copy a program's memory** to its page file, and with it parts of a video.
- **The installer isn't signed,** so Windows warns about it.
- **A school or an employer** who manages the computer may have copies of its files. The video is never in a file.

## Run it again

```bash
npm ci
npm run check
npx playwright install chromium
npm run e2e
npm run fuzz -- 500
npm audit
```

The tests about attacks are in [`e2e/sdk.spec.ts`](../e2e/sdk.spec.ts), [`e2e/installed.spec.ts`](../e2e/installed.spec.ts), [`e2e/session.spec.ts`](../e2e/session.spec.ts), [`apps/desktop/test`](../apps/desktop/test) and [`packages/core/test`](../packages/core/test).
