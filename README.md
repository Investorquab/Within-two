# Within Two

Practise counting someone's breathing the way nurses do, and see whether being counted changed it.

People training as care assistants have to count a stranger's breathing for one minute and land within two breaths of the examiner. They practise on relatives at home, where nobody knows the right number. Here a webcam counts at the same time.

You count two minutes. For the first, you hold their wrist as if you're taking their pulse. For the second, you tell them. Then you both see who was right, breath by breath, and whether they breathed differently once they knew.

The breathing signal comes from the [Presage SmartSpectra SDK](https://physiology.presagetech.com). This is for practice only. It is not a medical device, and it must not be used to pass or fail anyone.

**Being built** for the Presage SmartSpectra SDK Challenge: Round Two on DEV, December 2026. Nothing to download yet.

## Run it from the code

You need [Node.js](https://nodejs.org) 22 or newer.

```bash
npm install
npm run app:demo
```

The demo shows a drawn person and a made-up signal, so it needs no camera and no key. For a real session, start it with `npm run app`. It asks for a [Presage key](https://physiology.presagetech.com) and keeps it encrypted on your computer.

**On Ubuntu 23.10 or newer** it stops at once with a message about a sandbox. Ubuntu blocks it for programs that don't come from its own store. Give the file named in the message the rights it asks for, once:

```bash
sudo chown root:root node_modules/electron/dist/chrome-sandbox
sudo chmod 4755 node_modules/electron/dist/chrome-sandbox
```

## Run the checks

```bash
npm ci
npm run check
```

What we attacked, what broke and how it was fixed is in the [internal audit](audit.md).

## Licence

The code in this repository is [MIT](LICENSE). The SmartSpectra SDK it uses is Presage's own, under [their terms](https://presagetech.com/legal/terms-of-service).
