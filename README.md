# Within Two

**Practise counting someone's breathing, with a webcam as the answer key. For people training as care assistants.**

You count a relative's breathing for a minute while the camera counts the same minute. Then you tell them you're counting, and do it again. At the end you see whether you were within two breaths, and whether they breathed differently once they knew.

[Count a clip in your browser](https://withintwo.vercel.app) · [Download for Windows](https://github.com/Investorquab/Within-two/releases/latest) · [For judges](https://withintwo.vercel.app/judges)

![Two watch faces side by side. The camera counted 17 breaths before the person was told and 14 after. The learner counted 16, within two, and 18, outside two.](apps/web/public/pictures/result.webp)

_The result of a session. All pictures here come from the built-in demo, with a drawn person and a made-up signal._

|              |                                                                                                                     |
| ------------ | ------------------------------------------------------------------------------------------------------------------- |
| Made for     | [Presage SmartSpectra SDK Challenge: Round Two](https://dev.to/challenges/presage-2026-12-09) on DEV, December 2026 |
| Live signals | Breathing rate with its confidence, and chest movement, both from the SmartSpectra SDK 3.5.0                        |
| Runs on      | Windows 10 and 11. On a Mac or Linux, from the code                                                                 |
| Needs        | A webcam, an adult who says yes, and your own Presage key. Their trial is free and needs no credit card             |
| Tested by    | 252 unit tests, 31 that drive the app's real window, 10 for the web page, and an [internal audit](audit.md)         |

[Why](#why-this-exists) · [What it does](#what-it-does) · [How it works](#how-it-works) · [Consent and data](#consent-and-data-handling) · [Install](#install-it-on-windows) · [Run from the code](#run-it-from-the-code) · [The code](#the-code) · [Limits](#limits) · [Sources](#sources)

## Why this exists

People training as care assistants have to count someone's breathing for a full minute. In Northern California, for example, the nurse aide exam asks for a number "within plus or minus 2 breaths of evaluator's reading". Miss it, and the skill isn't passed [1]. At home they practise on relatives, and nobody there knows the right number. Tap-along counters and practice videos exist, but I found none that checks a count of a real person in front of you.

The person changes the number too. In a study with 82 volunteers, those who had been told they'd be counted breathed about two breaths a minute slower (2.13) than those who hadn't [2]. A review of 49 studies found three that looked at this, and all three point the same way [3].

So a textbook for health care assistants has them count straight after the pulse, fingers still on the wrist, "so that the client is not aware" [4]. In the exam, the first step is to explain what you're about to do [1]. Within Two lets you practise both ways, one after the other, and shows what changed.

## What it does

1. **You read the briefing** on your own, because the other person will face the screen.
2. **They read their own card** and agree, or say no. It says what is measured, where the numbers go, and that they'll be counted once without being told when. The camera is off until then.
3. **The app waits for a clear signal.** It gives one hint at a time, for example about light or distance.
4. **First minute.** You hold their wrist as if you're taking their pulse, and count their breaths instead. Nothing on the screen mentions breathing.
5. **Second minute.** You tell them, and count again.
6. **The result** puts both minutes side by side, with a mark on the rim for every breath the camera saw. It also shows what counting 15 seconds and multiplying by four would have given.
7. **You watch it back,** with the chest movement Presage measured drawn round the watch, and check the marks against the video yourselves. When you finish, the video is gone.

With nobody around, you can practise for a minute on your own breathing. Then the watch shows the signal live until you start to count. With somebody else on camera it never does, because a line that moves with their chest would tell them what's being measured.

| They agree first. Yes and no are the same size                                                                                                   | The first minute. Nothing mentions breathing                                                                               |
| ------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------- |
| ![The card for the person on camera, with two buttons of the same size: I'm 18 or over and I agree, and No thanks.](docs/screenshots/agree.webp) | ![A plain watch face with the words Fingers on the wrist, keep still until the chime.](docs/screenshots/first-minute.webp) |

| Then you say it out loud                                                                                                    | The chest's movement, a mark for every breath, and your number                                                                                                                      |
| --------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ![The words to say before the second minute: I'm going to count your breathing for one minute.](docs/screenshots/tell.webp) | ![Watching the minute back. A red line goes round the watch with the chest's movement, and each of its seventeen waves has a mark on the rim.](docs/screenshots/watch-it-back.webp) |

### What the grade means

| Your number against the camera's                         | It says                                                     |
| -------------------------------------------------------- | ----------------------------------------------------------- |
| Up to two apart                                          | Within two                                                  |
| Three apart                                              | Too close to call, because the camera itself can be one out |
| Four or more apart                                       | Outside two                                                 |
| The camera wasn't sure, or its two measurements disagree | No grade, and the reason                                    |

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

A wrong answer key would be worse than none, so the app counts twice and compares:

- **Its own count.** The SDK gives the movement of the chest. The app marks the top of every wave in it, and the number of marks is the camera's count ([`breaths.ts`](packages/core/src/breaths.ts)).
- **Presage's rate.** The SDK also works out a breathing rate by itself, with a confidence from 0 to 100. The app only uses it at 75 or more. There, Presage gives an average error of 0.41 breaths a minute, measured on 93 people [5].
- **They have to agree,** on the rhythm and on the number of breaths. If they don't, or the signal has a hole longer than 1.5 seconds, there is no grade ([`camera.ts`](packages/core/src/camera.ts)).

### Where the SDK is used

| What                                                                | File                                                                     |
| ------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| The live camera goes into the SDK, breathing comes out              | [`apps/desktop/src/screens/live.ts`](apps/desktop/src/screens/live.ts)   |
| The key is added on the way, where no screen can read it back       | [`apps/desktop/src/main/guard.ts`](apps/desktop/src/main/guard.ts)       |
| The SDK's checks on the picture become one plain hint at a time     | [`apps/desktop/src/screens/words.ts`](apps/desktop/src/screens/words.ts) |
| The chest movement becomes counted breaths                          | [`packages/core/src/breaths.ts`](packages/core/src/breaths.ts)           |
| Presage's rate and confidence decide whether a minute can be graded | [`packages/core/src/camera.ts`](packages/core/src/camera.ts)             |

![Before a minute on your own. The hand of the watch draws a red line that moves with the chest of the person in the middle.](docs/screenshots/live.webp)

_Before a minute on your own, the watch draws the chest movement live. This picture is from the demo, so its signal is made up._

## Consent and data handling

| Question                       | Answer                                                                                                                                                                                                                                  |
| ------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Who agrees?                    | The person on camera, on a card of their own, before the camera comes on. They have to be 18 or over. They can say no, and stop at any step                                                                                             |
| Is anybody measured in secret? | No. They have read that they'll be counted once without being told when. "Measuring" is on the screen whenever the camera is on, and they see everything afterwards                                                                     |
| The video                      | Only in memory, so you can both watch it back. Never saved, never sent. Gone when you finish, stop or close the app                                                                                                                     |
| Sent to Presage, in the US     | Breathing rate and chest movement, when each session started and ended, session and device identifiers, the IP address. No video, pictures, sound or names                                                                              |
| AI                             | Presage passes the measurements to Anthropic, whose AI writes a short summary. The app doesn't show it. It can't be turned off                                                                                                          |
| SDK telemetry                  | Turned off                                                                                                                                                                                                                              |
| How long Presage keeps it      | Measurements while the Presage account behind the key is open, and up to 60 days after it closes. Records of use for up to a year, security records for up to seven. Measurements that no longer point to a person can be kept for good |
| Kept on the computer           | The day, your numbers and the camera's, and only if you press Keep. No name. You can delete them in Settings                                                                                                                            |
| The Presage key                | Encrypted by the operating system. No screen can read it back                                                                                                                                                                           |
| Sent to the maker              | Nothing. There is no server, no account and no tracking                                                                                                                                                                                 |

The whole text is in the app under Terms and privacy, and [on the web page](https://withintwo.vercel.app/terms), word for word the same.

## Install it on Windows

1. Download `Within-Two-Setup.exe` from the [latest release](https://github.com/Investorquab/Within-two/releases/latest).
2. Start it. Windows warns you, because the installer isn't signed. Choose **More info**, then **Run anyway**.
3. [Register with Presage](https://physiology.presagetech.com/auth/register) and copy your key. The app asks for it once.

Sit the other person where light falls on their front, face and chest in the picture. A plain, light top helps.

## Run it from the code

You need [Node.js](https://nodejs.org) 22 or newer.

```bash
npm install
npm run app:demo
```

The demo shows a drawn person and a made-up signal, so it needs no camera and no key. For a real session, start it with `npm run app`. It asks for a [Presage key](https://physiology.presagetech.com/auth/register) and keeps it encrypted on your computer.

When the camera isn't sure, there's no grade. The demo can show that too, here at ten times the speed:

```bash
WITHIN_TWO_SCENE=unsure WITHIN_TWO_SPEED=10 npm run app:demo
```

In PowerShell:

```powershell
$env:WITHIN_TWO_SCENE='unsure'; $env:WITHIN_TWO_SPEED='10'; npm run app:demo
```

**On Ubuntu 23.10 or newer** it stops at once with a message about a sandbox, which Ubuntu only allows for programs it knows. Give the file named in the message the rights it asks for, once:

```bash
sudo chown root:root node_modules/electron/dist/chrome-sandbox
sudo chmod 4755 node_modules/electron/dist/chrome-sandbox
```

## The code

```mermaid
flowchart LR
    subgraph computer["Your computer"]
        camera[Webcam] --> screens["The app's window"]
        screens -- "picture" --> main["Main process"]
        key[(Encrypted key)] --> main
        main --> sdk["SmartSpectra SDK"]
        sdk -- "rate, confidence, chest movement" --> core["Counting and grading"]
        core --> screens
    end
    sdk -- "measurements, no video" --> presage["Presage"]
```

| Folder                           | What is in it                                                                                                         |
| -------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| [`packages/core`](packages/core) | Finding breaths, grading, and the steps of a session. It knows no screen and no camera, so it can be tested alone     |
| [`packages/ui`](packages/ui)     | The watch, the drawn person and the terms, shared by the app and the web page                                         |
| [`apps/desktop`](apps/desktop)   | The app: `src/main` holds the key and the SDK, `src/screens` everything you see, `installer` builds the Windows setup |
| [`apps/web`](apps/web)           | The web page. It has no server and never uses your camera                                                             |
| [`e2e`](e2e)                     | Tests that press the buttons in the real window, in the installed app and on the web page                             |
| [`scripts`](scripts)             | Cutting filmed clips below the chin, trying the counter on awkward breathing, taking the pictures above               |

**To change things:** the exam's tolerance is one line in [`grade.ts`](packages/core/src/grade.ts), the hints are in [`words.ts`](apps/desktop/src/screens/words.ts), and the clips on the web page are listed in [`clips.ts`](apps/web/src/clips.ts).

Run everything that is checked before each change:

```bash
npm ci
npm run check
```

The window and the web page have tests of their own:

```bash
npx playwright install chromium
npm run e2e
```

GitHub runs all of it on Linux after every change. When the app changes, it also builds the installer on Windows, installs it, tests the installed copy and uninstalls it. What was attacked, what broke and how it was fixed is in the [internal audit](audit.md).

## Limits

- **No live session is on record yet.** So far it has been tested with made-up signals, with one recorded signal, and with the real SDK up to the point where Presage refuses a made-up key.
- It needs light, somebody who sits still and about 45 seconds before the signal settles.
- The camera can be one breath out. In made-up tests with awkward breathing, 2 of 3,452 graded minutes were three breaths off.
- One person and two minutes prove nothing about people in general. And they have read that they'll be counted, only not when, so being told may change less here than in the studies.
- The installer is for Windows and isn't signed.
- It's for practice. It isn't a medical device, and it must not be used to pass or fail anyone. Presage's terms rule that out, and so do the app's own.

## Sources

1. [Nurse assistant candidate handbook, Northern California](https://www.credentia.com/storage/resources/northern-ca.-handbook-april-2024.pdf), Credentia, April 2024, pages 21 and 25. Other states and test companies can have other rules.
2. Hill, Kelly, Horswill and Watson, [The effects of awareness and count duration on adult respiratory rate measurements](https://doi.org/10.1111/jocn.13861), Journal of Clinical Nursing, 2018.
3. Kallioinen, Hill, Christofidis, Horswill and Watson, [Sources of inaccuracy in manually measured adult respiratory rate data](https://doi.org/10.1111/jan.14584), Journal of Advanced Nursing, 2021.
4. Christianson and Morris, [Personal Care Skills for Health Care Assistants, 9.8 Respiration](https://opentextbc.ca/hcalabtheoryandpractice/chapter/respiration/), 2nd edition, 2023.
5. [Model card for breathing](https://presagetech.com/model-cards/breathing_model_card.html), Presage Technologies, November 2026. Half of its videos were made with a webcam.

## Credits and licence

Made by Investorquab, with the help of an AI coding assistant. The breathing signal comes from the [Presage SmartSpectra SDK](https://presagetech.com). Presage didn't make this app and doesn't endorse it.

The code is under the [MIT licence](LICENSE). The SDK isn't: it is Presage's own, under [their terms](https://presagetech.com/legal/terms-of-service). Everything else it is built on, with its licences, is in [THIRD_PARTY.md](THIRD_PARTY.md). The lettering is Overpass, under the SIL Open Font License.
