# Within Two

**Practise counting someone's breathing, with a webcam as the answer key. For people training as care assistants.**

You count a relative's breathing for a minute while the camera counts the same minute. Then you tell them you're counting, and do it again. At the end you see whether you were within two breaths, and whether they breathed differently once they knew.

[Watch the film](https://withintwo.vercel.app/film) · [Count a clip in your browser](https://withintwo.vercel.app) · [Download for Windows](https://github.com/Investorquab/Within-two/releases/latest) · [For judges](https://withintwo.vercel.app/judges)

![Two watch faces side by side. The camera counted 16 breaths before the person was told and 14 after. The learner counted 17, within two, and 18, outside two.](apps/web/public/pictures/result.webp)

_The result of a [live session](#live-with-a-known-answer), measured by the SmartSpectra SDK. The man in front of the camera was computer-made, so the right numbers are known: 16 and 14._

|              |                                                                                                                                                                                     |
| ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Made for     | [Presage SmartSpectra SDK Challenge: Round Two](https://dev.to/challenges/presage-2026-12-09) on DEV, December 2026                                                                 |
| Live signals | Chest movement (`CHEST_BREATHING`) and breathing rate with its confidence (`BREATHING_RATE`), from the SmartSpectra SDK 3.5.0                                                       |
| Runs on      | Windows 10 and 11. On Linux or a Mac with Apple silicon, from the code                                                                                                              |
| Needs        | A webcam, an adult who says yes, and your own Presage key. Their trial is free and needs no credit card                                                                             |
| Tested with  | [Live sessions](#live-with-a-known-answer) with a drawn man, two real SmartSpectra sessions, [tests](#testing) that go through every screen, and an [internal audit](docs/audit.md) |

[Why](#why-this-exists) · [What it does](#what-it-does) · [How it works](#how-it-works) · [Why it is built this way](#why-it-is-built-this-way) · [Consent and data](#consent-and-data-handling) · [The challenge](#what-the-challenge-asks-for) · [Install](#install-it-on-windows) · [Run from the code](#run-it-from-the-code) · [The code](#the-code) · [Testing](#testing) · [Limits](#limits) · [Sources](#sources) · [Guide](docs/guide.md)

## See it in five minutes

1. **[Watch the film](https://withintwo.vercel.app/film).** It takes a little over two minutes, and the same page has all of it in writing.
2. **[Play the game](https://withintwo.vercel.app)** in your browser. The first round takes 20 seconds and needs no camera and no key. The last one is a full minute that somebody really breathed, as the SmartSpectra SDK measured it.
3. **[Replay a real signal](https://withintwo.vercel.app/judges#signal)** in your browser: two SmartSpectra sessions that other people recorded, counted in front of you by the app's own code.
4. **Start the app's demo.** A drawn person sits in for the camera. **On your own** plays one of those real recordings to the app. **Count someone** goes through a whole session with two people on a made-up signal. The screen says which of the two it is, and **Skip to the end** saves you the rest of a minute. On Windows, [install the app](#install-it-on-windows) and pick the demo on its first screen. From the code, you need [Node.js](https://nodejs.org) 22.18 or newer:

   ```bash
   git clone https://github.com/Investorquab/Within-two.git
   cd Within-two
   npm install
   npm run app:demo
   ```

5. **Look at the integration.** The camera goes into the SDK in [`live.ts`](apps/desktop/src/screens/live.ts), and what comes out is judged in [`camera.ts`](packages/core/src/camera.ts). [All the places](#what-the-app-takes-from-the-sdk) are listed below.

## Why this exists

People training as care assistants have to count someone's breathing for a full minute. In Northern California, for example, the nurse aide exam asks for a number "within plus or minus 2 breaths of evaluator's reading". Miss it, and the skill isn't passed [1]. At home they practise on relatives, and nobody there knows the right number. Tap-along counters and practice videos exist, but I found none that checks a count of a real person in front of you.

The person changes the number too. In a study with 82 volunteers, those who had been told they'd be counted breathed about two breaths a minute slower (2.13) than those who hadn't [2]. A review of 49 studies found three that looked at this, and all three point the same way [3].

So a textbook for health care assistants has them count straight after the pulse, fingers still on the wrist, "so that the client is not aware" [4]. In the exam, the first step is to explain what you're about to do [1]. Within Two lets you practise both ways, one after the other, and shows what changed.

## What it does

![Two people at a table, seen from above. The laptop's camera sees the chest of one of them. The other sits beside them, out of the picture, with two fingers on their wrist.](apps/web/public/pictures/seats.svg)

1. **You read the briefing** on your own, because the other person will face the screen.
2. **They read their own card** and agree, or say no. It says that they'll be counted once without being told when, who gets the numbers and for how long. The camera is off until then.
3. **The app waits for a clear picture.** It gives one hint at a time, for example about light or distance. Then the picture makes way for a plain watch.
4. **First minute.** You hold their wrist as if you're taking their pulse, press **Fingers in place** and count their breaths instead. They face the same screen, and it doesn't tell them that you've begun: no chime, no new words, and the hand just carries on. Two chimes end it.
5. **Second minute.** You tell them, and count again.
6. **The result** puts both minutes side by side. Your number is already in the watch, and the camera's climbs towards it, with a mark on the rim for every breath. The pink part is the shortcut: 15 seconds, times four.
7. **You watch it back,** with the chest movement Presage measured drawn round the watch, and check the marks against the video yourselves. When you finish, the video is gone.

With nobody around, you can practise for a minute on your own breathing. Then the watch shows the signal live until you start to count. With somebody else on camera it never does, because people breathe differently when they can see their own breathing.

| They agree first. Yes and no are the same size                                                                                                   | The first minute. The person on the right is only there in the demo                                                                                                                                                         |
| ------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ![The card for the person on camera, with two buttons of the same size: I'm 18 or over and I agree, and No thanks.](docs/screenshots/agree.webp) | ![A plain watch face. On its left: Fingers on the wrist. Sit still, no talking, until the chimes. And a button, Fingers in place. On its right the drawn person to count in this demo.](docs/screenshots/first-minute.webp) |

| Then you say it out loud                                                                                                    | The chest's movement, a mark for every breath, and your number                                                                                                                                                            |
| --------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ![The words to say before the second minute: I'm going to count your breathing for one minute.](docs/screenshots/tell.webp) | ![Watching the minute back. A red line goes round the watch with the chest's movement, and each of its sixteen waves has a mark on the rim. The computer-made man is in the middle.](docs/screenshots/watch-it-back.webp) |

### What the answer means

| Your number against the camera's                         | It says                                                          |
| -------------------------------------------------------- | ---------------------------------------------------------------- |
| The same, or one apart                                   | Within two                                                       |
| Two apart                                                | Only just within two                                             |
| Three apart                                              | Too close to call, because the camera can be a breath out itself |
| Four or more apart                                       | Outside two                                                      |
| The camera wasn't sure, or its two measurements disagree | No answer, and the reason                                        |

It never says whether a breathing rate is high, low or normal.

## How it works

```mermaid
sequenceDiagram
    participant O as The other person
    participant L as Learner
    participant A as Within Two
    participant S as SmartSpectra SDK
    participant P as Presage's server
    O->>A: Reads the card and agrees
    A->>S: Webcam picture, on this computer
    S->>P: The key and measurements, no video
    S-->>A: Breathing rate, confidence, chest movement
    Note over A: Waits until the picture is clear
    L->>A: "Fingers in place"
    Note over O,A: First minute. The other person isn't told
    L->>A: What I counted
    L->>O: "I'm going to count your breathing"
    Note over O,A: Second minute
    L->>A: What I counted
    A-->>L: Both minutes, every breath marked
```

### From a picture to a number

The app gets the number in two ways, and only gives an answer when they agree.

**Its own count.** The SDK gives the movement of the chest. The app smooths it over half a second, takes out the slow drift of somebody sinking into a chair, and marks the top of every wave ([`breaths.ts`](packages/core/src/breaths.ts)). A wave only counts once the chest has risen and fallen by 30% of its recent swing, so small wobbles don't. Shallow breaths between deep ones would get lost that way. So in a gap at least 1.66 times as long as usual, it looks again with half that threshold, like heartbeat detectors do [6]. The number of marks inside the minute is the camera's count, and each mark can be checked against the video.

**Presage's rate.** The SDK also works out a breathing rate by itself, with a confidence from 0 to 100. The app listens at 60 or more. There, Presage gives an average error of 0.48 breaths a minute, measured on 93 people [5]. At 75 it would be 0.41, but then a third of the answers in the two real sessions below would be missing.

**Then they have to agree** ([`camera.ts`](packages/core/src/camera.ts)):

| The app checks                                                                                        | If not, there is no answer, because                                               |
| ----------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| The chest movement has no hole longer than 1.5 seconds                                                | a breath could have been missed                                                   |
| Of Presage's readings for the minute, at least eight and at least 80% have a confidence of 60 or more | Presage wasn't sure                                                               |
| The rhythm of the marks is within 1.5 breaths a minute of Presage's rate                              | the two measurements disagree                                                     |
| The number of marks is within two of what Presage's rate gives for the minute                         | breaths may be missing at the start or the end, where the rhythm wouldn't show it |

![A watch face with a red line round it that moves with the chest, and a mark at each of its 18 waves. Beside it: 18 breaths marked by the app, Presage's own rate 17.9 a minute, and all 16 of its readings with a confidence of 60 or more.](docs/screenshots/recording.webp)

_A minute of a real SmartSpectra session, counted by the code above. On [the judges' page](https://withintwo.vercel.app/judges#signal) you can play it, begin at any other second, and switch to a second person._

Two people recorded those sessions for their own entries and published them. Every wave in them was marked once by eye. Then the code above counted every minute that can begin in them, one second apart, and each count was held against those marks:

| Real session                                                                                 | Minutes | The same as by eye | One breath out | No answer |
| -------------------------------------------------------------------------------------------- | ------- | ------------------ | -------------- | --------- |
| [Glassbreath](https://github.com/Sarcastic-Soul/glassbreath), 85 seconds                     | 23      | 23                 | 0              | 0         |
| [CrossRoads](https://github.com/PawanBhandari03/smartspectra-challenge), nearly four minutes | 173     | 42                 | 7              | 124       |

In CrossRoads Presage was unsure in 67 of those minutes, and in 57 its rate and the marks disagreed. By eye, the marks were right or one out in 56 of those 57. But the app can't know that, so it says nothing.

With a camera, the app first waits until Presage has been sure three times in a row. After 90 seconds it offers to carry on anyway, but in both sessions 34 were enough. What is left of Glassbreath is too short for a minute then. In CrossRoads, 49 of the 138 minutes that are left get an answer. So the app itself would have given all of its answers to one person.

### Live, with a known answer

Does it count right with a live camera? To know that, you have to know the right number, and nobody has to be filmed for it. A computer draws a man whose chest rises and falls a set number of times, and the app gets him as its webcam picture. Everything behind that is real: the whole app, the SDK, a key and Presage's own servers.

| Minute                         | Breaths shown | The app's count | Presage's own rate |
| ------------------------------ | ------------- | --------------- | ------------------ |
| With two people, not told when | 16            | 16              | 16.0               |
| With two people, told first    | 14            | 14              | 14.0               |
| On your own                    | 16            | 16              | 16.0               |

![Before a minute on your own. The hand of the watch draws a red line that moves with the chest of the man in the middle.](docs/screenshots/live.webp)

_Live, before a minute on your own. The red line is what the SDK measures at that moment. The man is computer-made and shows nobody._

[The test](e2e/live.spec.ts) runs on GitHub, on Linux from the code and on Windows with the installed program, and [every run](https://github.com/Investorquab/Within-two/actions/workflows/live.yml) shows its counts. The table is from Linux. The Windows machine was slower, and the film fell behind the clock. So he took 15.8, 14 and 15.8 breaths there, and the app counted 16, 14 and 16. He breathes calmly and sits in good light. So this shows that the app measures what it says, and not how it copes with real people. For that there are the two recordings above.

### What the app takes from the SDK

| From the SmartSpectra SDK                            | What it's for                                                                                                                                                                                                                                                                                                                 | File                                                                                            |
| ---------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| The camera (`streamAvailable`)                       | It opens the webcam, holds exposure, white balance and focus still, and hands the same picture to the window. If you've picked another webcam in Settings, or the computer is too slow for the full picture, the app opens the camera, passes it on, and holds it still itself once the SDK is measuring (`processingStatus`) | [`live.ts`](apps/desktop/src/screens/live.ts)                                                   |
| Chest movement (`breathing.upperTrace`)              | Drawn live round the watch before a minute on your own, turned into counted breaths, and drawn again when you watch the minute back                                                                                                                                                                                           | [`live.ts`](apps/desktop/src/screens/live.ts), [`breaths.ts`](packages/core/src/breaths.ts)     |
| Breathing rate and its confidence (`breathing.rate`) | Three sure readings in a row mean the picture is clear and a minute can start. After 90 seconds without them, the app offers to carry on anyway. Afterwards the readings decide whether there is an answer                                                                                                                    | [`sitting.ts`](apps/desktop/src/screens/sitting.ts), [`camera.ts`](packages/core/src/camera.ts) |
| Its checks on the picture (`validationStatus`)       | One plain hint at a time, such as "Put a light in front of you". None of them mentions breathing, because the person on camera reads them too                                                                                                                                                                                 | [`words.ts`](apps/desktop/src/screens/words.ts)                                                 |
| Its errors (`error`)                                 | Key refused, no credits, offline, camera busy or too slow: each has its own screen with a way out. After "too slow", the next try takes a smaller picture                                                                                                                                                                     | [`live.ts`](apps/desktop/src/screens/live.ts), [`words.ts`](apps/desktop/src/screens/words.ts)  |
| The list of signals to measure (`requestedMetrics`)  | Fixed to `CHEST_BREATHING` and `BREATHING_RATE`. Pulse, expressions and the rest are never asked for, and Presage's telemetry is off                                                                                                                                                                                          | [`guard.ts`](apps/desktop/src/main/guard.ts)                                                    |
| The key (`apiKey`)                                   | Added by the main process on its way to the SDK. The window only has it while you paste it in                                                                                                                                                                                                                                 | [`guard.ts`](apps/desktop/src/main/guard.ts), [`key.ts`](apps/desktop/src/main/key.ts)          |

Two things it does in its own way:

- **Pictures go in on a helper thread.** The SDK hands them to its C library on the app's main thread, and that thread and the library's own can end up waiting for each other. On a busy computer the app stood still then, for good ([`calls.ts`](apps/desktop/src/main/calls.ts)).
- **A picture is as large as it's shown.** When a camera doesn't have 1280 by 720, as can happen with a phone used as a webcam, Chromium passes on its larger pictures with a note how large to show them. The SDK would measure somebody small, in the corner of an empty picture. So the app gives it the size from that note ([`live.ts`](apps/desktop/src/screens/live.ts)).

## Why it is built this way

- **The first minute isn't announced, but it isn't a secret either.** The person has read that it will come and has agreed to it. They only don't know when. That's as close to the textbook's advice as it gets without measuring anyone behind their back.
- **The button says "Fingers in place", not "Start counting".** The other person faces the screen and reads it too. The watch is already running when you press it, so nothing changes but the look of the button. Tests compare the screen before and after, and search it for words that would give the minute away.
- **Yes and no are the same size** on the consent card. The space bar does nothing there, so that leaning on it isn't a yes.
- **No live signal while two people practise.** Seeing your own breathing changes it. On your own you get the line until the minute starts, and then it goes too.
- **Your number comes first.** You type it before you see the camera's. At the result it stands in the watch while the marks appear one by one, so for a moment you're counting along: 14, 15, 16, and then there's a seventeenth.
- **Three apart is "too close to call".** The exam allows two, and the camera can be a breath out itself. Calling three a miss would sometimes be wrong.
- **One breath more or less isn't called a change.** It can come from where the minute happened to begin.

## Consent and data handling

| Question                       | Answer                                                                                                                                                                                                                                                                                      |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Who agrees?                    | The person on camera, on a card of their own, before the camera comes on. It names who gets the numbers and for how long, and opens the full terms. They have to be 18 or over. They can say no, and stop at any step                                                                       |
| Is anybody measured in secret? | No. They have read that they'll be counted once without being told when. "Measuring" is on the screen whenever the camera is on, and they see everything afterwards                                                                                                                         |
| The video                      | Only in memory, so you can both watch it back. Never saved, never sent. Gone when you finish, stop or close the app                                                                                                                                                                         |
| Sent to Presage, in the US     | By [its policy](https://presagetech.com/legal/privacy-policy): breathing rate and chest movement, when each session started and ended, session and device identifiers, the IP address. No video, pictures, sound or names                                                                   |
| AI                             | Presage passes the measurements to Anthropic, whose AI writes a short summary. The app doesn't show it. It can't be turned off                                                                                                                                                              |
| SDK telemetry                  | Turned off                                                                                                                                                                                                                                                                                  |
| How long Presage keeps it      | Measurements while the Presage account behind the key is open, and up to 60 days after it closes. Records of use for up to a year, security records for up to seven. Measurements that no longer point to a person can be kept for good                                                     |
| Kept on the computer           | If you press Keep: the day, your numbers and the camera's, whether you were on your own, and whether it was the demo. No name. You can delete them in Settings. If you pick a webcam there, its name. Presage's software also keeps a small file of its own, by which it knows the computer |
| The Presage key                | Encrypted by the operating system. Once it's saved, no screen can read it back                                                                                                                                                                                                              |
| Sent to the maker              | Nothing. There is no server, no account and no tracking                                                                                                                                                                                                                                     |

The whole text is in the app under Terms and privacy, and [on the web page](https://withintwo.vercel.app/terms), word for word the same.

## What the challenge asks for

| It asks for                    | Where it is                                                                                                                                                                                                                    |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| A live Presage signal          | Two: chest movement, and breathing rate with its confidence. Every answer the app gives needs both. [Live sessions](#live-with-a-known-answer) and [the film](https://withintwo.vercel.app/film) show them                     |
| A demo video                   | [The film](https://withintwo.vercel.app/film), also as a [file](apps/web/public/film/within-two.mp4), with everything in writing under it                                                                                      |
| Setup instructions             | [Install](#install-it-on-windows), [run from the code](#run-it-from-the-code) and a [guide](docs/guide.md) for every screen                                                                                                    |
| Consent and data handling      | [Above](#consent-and-data-handling), on a card in the app before the camera comes on, and in full under Terms and privacy                                                                                                      |
| No diagnosis or medical claims | It compares two counts of the same minute. It never says whether a rate is high, low or normal, and tests search every [screen](apps/desktop/test/words.test.tsx) and every [page](apps/web/test/words.test.ts) for such words |
| Nobody measured in secret      | The person on camera reads that they'll be counted once without being told when, and agrees with their own hand                                                                                                                |

## Install it on Windows

1. Download `Within-Two-Setup.exe` from the [latest release](https://github.com/Investorquab/Within-two/releases/latest).
2. Start it. Windows warns you, because the installer isn't signed. Choose **More info**, then **Run anyway**.
3. [Register with Presage](https://physiology.presagetech.com/auth/register) and copy your key. The app asks for it once. Without a key, its first screen offers the demo.

Sit the other person where light falls on their front, face and chest in the picture. A plain, light top helps. The [guide](docs/guide.md) goes through a session step by step, with what to do when there's no answer.

## Run it from the code

You need [Node.js](https://nodejs.org) 22.18 or newer on Windows, Linux or a Mac with Apple silicon, the systems Presage's SDK is made for. On Linux the SDK also needs glibc 2.35, so Ubuntu 22.04, Debian 12 or newer. This starts the demo, which needs no camera and no key:

```bash
git clone https://github.com/Investorquab/Within-two.git
cd Within-two
npm install
npm run app:demo
```

Leave it a few minutes and about 1.5 GB of space: `npm install` brings the SDK for every system, and Electron downloads itself the first time the app starts.

| Command                   | What it does                                                                                                     |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `npm run app:demo`        | The demo: a real recording on your own, a made-up signal with two people                                         |
| `npm run app:demo:unsure` | A demo in which the camera is never sure, so there is no answer                                                  |
| `npm run app`             | The real app. It uses your webcam and asks for a [Presage key](https://physiology.presagetech.com/auth/register) |
| `npm run web`             | The web page, on your own computer                                                                               |

**On Ubuntu 23.10 or newer** it stops at once with a message about a sandbox, which Ubuntu only allows for programs it knows. Give the file named in the message the rights it asks for, once:

```bash
sudo chown root:root node_modules/electron/dist/chrome-sandbox
sudo chmod 4755 node_modules/electron/dist/chrome-sandbox
```

**In a container, or as root,** start the demo without the sandbox. Without a screen, put `xvfb-run -a` in front:

```bash
npm run app:demo -- --no-sandbox
```

## The code

```mermaid
flowchart LR
    subgraph computer["Your computer"]
        camera[Webcam] --> screens["The app's window"]
        screens -- "picture" --> main["Main process"]
        key[(Encrypted key)] --> main
        main --> sdk["SmartSpectra SDK"]
        sdk -- "rate, confidence, chest movement" --> core["Counting and comparing"]
        core --> screens
    end
    sdk -- "measurements, no video" --> presage["Presage"]
```

| Folder                           | What is in it                                                                                                                                                           |
| -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [`packages/core`](packages/core) | Finding breaths, comparing two counts, and the steps of a session. It knows no screen and no camera, so it can be tested alone. `recording` holds the two real sessions |
| [`packages/ui`](packages/ui)     | The watch, the drawn person and the terms, shared by the app and the web page                                                                                           |
| [`apps/desktop`](apps/desktop)   | The app: `src/main` holds the key and the SDK, `src/screens` everything you see, `installer` builds the Windows setup                                                   |
| [`apps/web`](apps/web)           | The web page. It has no server and never uses your camera                                                                                                               |
| [`e2e`](e2e)                     | Tests that press the buttons in the real window, in the installed app and on the web page                                                                               |

**To change things:** the exam's tolerance is one line in [`compare.ts`](packages/core/src/compare.ts), the hints are in [`words.ts`](apps/desktop/src/screens/words.ts), and what breathes on the web page is in [`clips.ts`](apps/web/src/clips.ts) and [`real.ts`](apps/web/src/real.ts).

## Testing

| What                   | How                                                                                                                                                                                                                                                                                                                        |
| ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Counting and comparing | 407 unit tests, among them clocks that jump, signals with holes and minutes with breaths missing at the edges                                                                                                                                                                                                              |
| Awkward breathing      | `npm run fuzz -- 500` makes up 4,500 minutes of uneven, shallow, held, noisy and fidgety breathing where the right number is known. It's run by hand                                                                                                                                                                       |
| Real signals           | [Two SmartSpectra sessions](packages/core/test/recording.test.ts) by two people. Of the 72 minutes that get an answer, 65 have the same count as by eye, and 7 are one breath out                                                                                                                                          |
| The app                | 37 tests press the buttons in its real window: whole sessions, consent, Stop at every step, a crash, a full disk, memory running short. Each screen has to be readable by a screen reader and fit a small window. One more sends a picture to the SDK with a made-up key and waits for Presage to turn it down             |
| Live sessions          | [Three tests](e2e/live.spec.ts) with a real key and Presage's servers, and the drawn man in front of the camera: a session with two people, a minute on your own, and a computer that is far too busy. On Linux from the code, and on Windows with the installed program. They use up credits, so they are started by hand |
| The installed program  | GitHub builds the installer on Windows, installs it, and runs nearly all of those tests and 3 more on the installed copy. Then it installs it again over the first one, uninstalls it, and looks at what is lost and what is left behind                                                                                   |
| The web page           | 14 tests on a laptop and a phone: the game, the real signals, the film and its captions, every link, and all of it without a script                                                                                                                                                                                        |
| Attacks on all of it   | An [internal audit](docs/audit.md): what was tried, what broke, and how it was fixed                                                                                                                                                                                                                                       |

```bash
npm ci
npm run check
```

That runs the types, the style, the unit tests and the builds. The window and the web page have tests of their own:

```bash
npx playwright install chromium
npm run e2e
```

GitHub does all of that on Linux after every change. The installed program is tested on Windows whenever the app changes, and the live sessions are started by hand.

## Limits

- **Nobody real has been measured live with it yet.** The man in the [live sessions](#live-with-a-known-answer) is drawn, and the two [recordings of real people](packages/core/recording/index.ts) were made with other apps.
- It needs light, somebody who sits still and about 45 seconds before the signal settles. Some minutes get no answer all the same, more often when somebody breathes unevenly.
- Slower than about eight breaths a minute never gets an answer. Presage sends about two readings for every breath, and the app wants eight sure ones that look at this minute only.
- The camera can be a breath out, now and then two. Of 4,500 made-up minutes of awkward breathing, 3,379 were clear enough for an answer: 3,027 counted exactly, 326 one out, 24 two out and 2 three out. Presage's rate was made up there as well, so this tests the counting and not the camera.
- One person and two minutes prove nothing about people in general. And they have read that they'll be counted, only not when, so being told may change less here than in the studies.
- The installer is for Windows and isn't signed. Windows warns about it, and a PC with Smart App Control switched on can refuse it.
- On a Mac no live minute has been tried yet. From the code, the demo and every test of the window work there, and Presage's SDK starts.
- It's for practice. It isn't a medical device, and it must not be used to pass or fail anyone. Presage's terms rule that out, and so do the app's own.

## Sources

1. [Nurse assistant candidate handbook, Northern California](https://www.credentia.com/storage/resources/northern-ca.-handbook-april-2024.pdf), Credentia, April 2024, pages 21 and 25. Other states and test companies can have other rules.
2. Hill, Kelly, Horswill and Watson, [The effects of awareness and count duration on adult respiratory rate measurements](https://doi.org/10.1111/jocn.13861), Journal of Clinical Nursing, 2018.
3. Kallioinen, Hill, Christofidis, Horswill and Watson, [Sources of inaccuracy in manually measured adult respiratory rate data](https://doi.org/10.1111/jan.14584), Journal of Advanced Nursing, 2021.
4. Christianson and Morris, [Personal Care Skills for Health Care Assistants, 9.8 Respiration](https://opentextbc.ca/hcalabtheoryandpractice/chapter/respiration/), 2nd edition, 2023.
5. [Model card for breathing](https://presagetech.com/model-cards/breathing_model_card.html), Presage Technologies, November 2026. Half of its videos were made with a webcam.
6. Pan and Tompkins, [A real-time QRS detection algorithm](https://doi.org/10.1109/TBME.1985.325532), IEEE Transactions on Biomedical Engineering, 1985.

## Credits and licence

Made by Investorquab. An AI coding assistant wrote the code and the text, directed by the maker. The breathing signal comes from the [Presage SmartSpectra SDK](https://presagetech.com). Presage didn't make this app and doesn't endorse it.

The code is under the [MIT licence](LICENSE). The SDK isn't: it is Presage's own, under [their terms](https://presagetech.com/legal/terms-of-service). Everything else it is built on, with its licences, is in [THIRD_PARTY.md](THIRD_PARTY.md). The lettering is Overpass, under the SIL Open Font License.
