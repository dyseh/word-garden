# Word Garden

A browser-based spelling game for children in kindergarten through sixth grade. Children practice their own word lists and grow a pixel-art garden. Families sharing a device can create separate profiles, each with its own gardens and progress.

**Status:** local play with optional Firebase family accounts. No public deployment required.

**Current checkout:** `/Users/shussain/word-garden` (`~/word-garden`).

## Quick start

Use Node.js 24 and npm. No API keys or environment variables are needed.

```bash
cd ~/word-garden
npm ci --registry=https://registry.npmjs.org
npm run dev -- --port 5173 --strictPort
```

Open **http://127.0.0.1:5173/**. Keep the terminal running. Press `Ctrl+C` in that terminal to stop the server.

The first command installs dependencies from the lockfile. Before starting, `predev` copies the OCR worker, WebAssembly files, and English language model into `public/ocr/`. This directory is generated, not maintained by hand.

### Open it on other devices on your Wi-Fi

Stop the existing development server, then run:

```bash
npm run dev -- --host 0.0.0.0 --port 5173 --strictPort
```

Vite prints a network URL such as `http://192.168.x.x:5173/`. Open the URL containing your Mac's Wi-Fi address on another device. To find that address on this Mac:

```bash
ipconfig getifaddr en0
```

- Keep the Mac awake and connected to the same network.
- Allow incoming Node.js connections if macOS asks. Firewall rules, VPN software, or guest Wi-Fi isolation can block access.
- Use trusted Wi-Fi only. Binding to `0.0.0.0` listens on all available network interfaces. Do not port-forward this development server to the internet.
- A listening server does not prove another device can reach it. Test from the phone or tablet itself.
- Plain HTTP at a network IP is not a secure browser context. Cache APIs and other capabilities may be unavailable; use trusted HTTPS for reliable full-feature testing. HTTPS setup is not included.

**Signed-out saves belong to this device and URL origin.** Even `localhost`, `127.0.0.1`, and the LAN IP are separate. Return to the original URL to export a backup. Family sign-in needs HTTPS or localhost.

### Optional family accounts (Firebase Spark only)

1. Create a dedicated [Firebase project](https://console.firebase.google.com/) on **Spark**, without billing or Analytics. Enable Email/Password in Authentication. Create one default Standard Cloud Firestore database in production mode. Publish the contents of [firestore.rules](firestore.rules) in its Rules tab before signing in. Do not deploy these rules to a project shared with another game.
2. Register a Web app in Project settings. Copy the public projectId, apiKey and appId into the corresponding entries from [.env.example](.env.example) in a new `.env.local`. Never put service-account files, passwords or private keys in Vite configuration. Restart Vite and rebuild the APK to include those settings. Without configuration the game stays local.
3. Choose **Family sign-in** on the gardener screen. A grown-up can create an account, reset a password or sign in. On an empty account the app offers to copy signed-out gardeners; originals stay separate. To replace existing account data, first export a backup and then import the desired backup while signed in.

Sign-in and reload check the online save. Changes save locally first, then upload after an idle pause, when leaving practice, at harvest or on reconnect. Wait for **Saved to family account** before changing devices. Concurrent changes pause syncing until a grown-up chooses a copy in **Family account**. Sign-out switches to local gardeners; it does not erase the account cache. On a shared device, anyone with access to the signed-in app can use the family profiles.

Each family uses one owner-only document, `families/{uid}`, capped at 1,000,000 UTF-8 bytes of family JSON. Very large saves remain local; use Export family backup. Photos, unsaved drafts, voice settings and word-help edits are not synced. No snapshot listeners, paid functions, SMS or file storage. Keep billing unlinked: [Spark](https://firebase.google.com/docs/projects/billing/firebase-pricing-plans) limits service at the [free quotas](https://firebase.google.com/docs/firestore/quotas).

For local testing with the Firebase CLI and a supported JDK, run `firebase emulators:start --only auth,firestore --project demo-word-garden` and in another terminal `VITE_FIREBASE_EMULATORS=true npm run dev`. Use fake credentials. The demo project is development-only and separate from production.
Run `node scripts/test-firestore.mjs` with the emulators active to check owner access, account isolation and revision checks.

## What the app does

| Feature | Current behavior |
| --- | --- |
| Child profiles | Nickname and one of eight pixel animal avatars. No personal account required. |
| Multiple gardens | Each child has separate lists, rounds, and progress. New lists do not replace old gardens. |
| Listen & spell | Hear the word, type it, and check the spelling. |
| Look & remember | See the word, hide it, then type it from memory. |
| Garden rewards | Correct answers without a peek grow plants. Finish the list to complete the garden. |
| Corrections | Letter tiles show what to change. **Next word** moves on and missed words return after the others. Each missed word keeps a red X in its plot until spelled correctly without a peek. **Practice this word now** is optional and counts as assisted practice. |
| Answer sounds | Correct spellings play a short rising chime; mistakes play a softer descending tone. Toggle Answer sounds in the practice panel (for the current garden session). Tones are generated locally with no audio downloads. |
| Photo import | Crop, rotate, recognize printed words locally, then edit and confirm them. |
| Word clues | Hear an example sentence or hear/read a definition. |
| Speech | Device voices or optional on-device Kokoro neural speech. |
| Backups | Export a single garden or the entire family, then restore from JSON. |

There are no countdowns, lost plants, or penalties for mistakes. A completed garden means the child finished that practice round, not that the words are permanently learned. Scheduled spaced reviews are not implemented yet.

## Using the app

### Create a gardener and a word list

1. Choose **Add a gardener**, enter a nickname, and pick a picture.
2. Add your own words or try the sample garden.
3. Give the garden a name, such as “Week 3,” and enter the list.
4. Check the words, then plant the garden.

Use one word per line, or separate plain words with commas. Add an optional example sentence after `|`:

```text
seed | Plant a seed in the soil.
apple | First, pick an apple.
there | Put the basket over there.
```

Put entries containing sentences on separate lines. Commas within those sentences are preserved. Duplicate words are removed without automatically correcting their spelling.

Limits: 30 profiles, 300 gardens in total, and 500 distinct words per garden. Each new or restarted round shuffles the prompts; a saved round keeps its order. English letters, apostrophes, and hyphens are supported. Words are limited to 40 characters and sentences to 250.

### Import worksheet photos

In the list editor:

1. Choose **Choose photos** and select one or more images. Use **Add more** to append another batch.
2. Drag around the words or use the crop sliders. Rotate if necessary. Use **Previous** and **Next** to check each photo.
3. Choose **Find my words** or **Scan all … photos**. Repeated words count once across pages and typed words.
4. Edit errors, deselect headings, and confirm that you checked the spellings.
5. Add the selected words to the list. Existing typed words stay in place.

Supported files: JPG, PNG, and WebP, up to 20 MB and 40 megapixels. Images are resized to a maximum side length of 2400 pixels before recognition. Convert HEIC or PDF files to a supported image first.

Printed English lists work best. Handwriting, blur, lighting, and complex columns can reduce accuracy. Crop columns separately if needed. OCR does not invent sentences or definitions.

Bundled US and UK English dictionaries help select words. Headings and unfamiliar spellings start unchecked. Digit/letter mixtures and stray letters other than A or I are filtered. No spellings are automatically corrected. Dictionary and spell-checker licenses are distributed under `public/ocr/`.

Photos are processed locally, one at a time, and are neither uploaded nor saved in IndexedDB. The web app uses self-hosted Tesseract.js with automatic deskewing and a second layout pass for low-confidence photos. The [Android app](android/README.md) uses bundled Google ML Kit text recognition, which works offline. [ML Kit sends usage and performance metrics to Google](https://developers.google.com/ml-kit/terms).

### Switch between children

Use **My gardens** to return to the current child's collection or **Switch gardener** to return to the profile picker. Switching stops playback and preserves saved progress.

Search a gardener’s collection by garden name or spelling word. **Edit list** lets you rename a garden or revise words and examples. Unchanged spellings keep their progress, even when reordered. Confirming a removal clears that word’s round results, not lifetime rewards. In a missed-word review, return to the full harvest before changing the original list.

**Copy list** starts a fresh garden for the same child or a sibling without transferring scores. You can edit the copy before saving. **Save away** hides older lists. Under **Saved away**, use **Bring back** to restore a garden or **Delete** to permanently remove just that garden after confirmation. Profile deletion remains under **Grown-up tools**.

In either practice mode, **Try later** moves the current word to the back of the queue without counting a try or changing its retry mark. It is available when another word is waiting and the current try hasn’t received help.

To start the current round over, open a garden, choose **For grown-ups**, then expand **Restart this garden**. Restarting requires confirmation and clears that round's plants and answers while keeping the garden name, word list, and round number.

Profiles separate progress, not permissions. They have no passwords, and siblings can open each other's gardens. Voice settings, downloaded speech assets, and approved word help are shared on the device.

### Choose a voice

From a garden, open **For grown-ups** and choose a **Voice type**:

- **Device voice:** uses browser/OS English voices. On-device voices are preferred. Online voices require permission and may send text to their provider.
- **Natural voice · Kokoro:** uses the Heart US English voice in a local WebAssembly worker. Choose **Load natural voice**, try it, then **Save changes**.

Kokoro uses the bundled [CMU Pronouncing Dictionary](public/cmudict.LICENSE) for isolated English words and falls back to its normal speech engine for unknown words. Some words, like “read,” can sound different depending on the sentence supplied with the list.

In **Listen & spell**, tap **Sounds wrong?** to hear an alternative without seeing the spelling. If there is no alternate reading, the voice tries the word in a short phrase. **Grown-up: fix pronunciation** shows the answer, so the child will need an independent try later. Enter a sound-alike (e.g. “red”), preview it, then save or restore the default. This only changes speech. Pronunciations apply to every garden in the family, are included in family backups and sync via the existing private Firebase family save when signed in. Guest changes stay local.

Kokoro's quantized model is approximately 92 MB, plus runtime and voice files. Assets currently come from Hugging Face/CDN and runtime hosts including jsDelivr. Speech generation runs locally, but initial setup is not network-free.

Enable **Load this voice when I open the app** to reuse cached assets and prepare the model when entering a garden. Loading into memory still takes time. Browsers can evict cached files, which then need downloading again.

The app prepares the current word and next two in the background. It keeps up to six generated prompts in a session cache. Pausing stops playback without discarding the loaded model. An active background computation can finish silently. Generated audio is not persisted across refreshes.

Both engines use this prompt:

```text
word → 0.9-second pause → supplied sentence → 0.9-second pause → word
```

Without a supplied sentence, the word repeats after one pause. **Kokoro always uses speed `1.0`.** Reduced model speed produced an extra leading vowel during testing; see [upstream issue #344](https://github.com/hexgrad/kokoro/issues/344). Slower playback controls apply only to device speech.

**Save changes** persists preferences. **Cancel** or Escape restores the previous settings. Previews and downloads happen immediately; Cancel does not delete downloaded assets.

### My farm and harvest

Every word grown, including a correction without a peek, adds a permanent plant to the gardener’s collection. **My farm** previews hats, clothes, homes and yard decorations. The hen starts on the farm; a chick, sheep, cow, duck and piglet arrive at 3, 6, 10, 25 and 60 plants. Rewards stay through restarts and travel with family backups.

**Farm Picnic** opens after the first plant. Play from the harvest or **My farm**. Choose an unlocked animal, remember its snacks and serve them in order. Peeking and retries are free. Each picnic earns a friendship heart up to three per animal. At three hearts, that animal can become your spelling buddy and celebrate the crops you grow. Hearts and buddy choices save automatically with each gardener, separately from spelling scores.

The harvest separates independent first-try successes, distinct missed words, wrong submissions, correct assisted tries and total submissions. The practice list puts the most missed words first. A new round resets these results. Older in-progress rounds retain total attempts only.

**Practice missed words** starts a shuffled review of just the words answered incorrectly, even if they were corrected later. A correct answer with help alone doesn't count as a miss. Review progress saves in the same garden. After a review, practice only the words missed again or choose **Back to full harvest** to see the original results.

### Use sentences and definitions

**Say it in a sentence** speaks an example without showing the spelling. **Definition** speaks and displays the meaning, masking occurrences of the target word in the displayed text.

Both practice modes prepare clues for the full garden, up to 500 words. Supplied sentences and grown-up edits take priority. Original school examples are supplemented by a filtered local [WordNet](https://wordnet.princeton.edu/license-and-commercial-use) dictionary. The build generates public/word-clues.json and includes the WordNet 3.1 license in public/wordnet.LICENSE. Missing examples get a practice sentence. If no usable meaning is available the app gives a spelling hint, not a made-up meaning.

Under **For grown-ups**, enable **Look up word clues automatically online** and save once per device to fetch additional results for each garden you open. The [Free Dictionary API](https://dictionaryapi.dev/) receives individual words and your IP, not pictures or profile details. Clues load in the background, prioritize the active word, and cache on this device separately from manual edits. Unfinished requests stop on leaving and resume on reopening. Both dictionaries are general references: filters and short wording help but aren't a guarantee of suitability or the right sense. The grown-up editor can override them.

Opening the word-help editor reveals the spelling and marks the current attempt as assisted. The “grown-up” label is not an authentication gate; adult supervision is still needed.

## Reload recovery

The current browser tab remembers your selected gardener, open garden, practice mode, answer-sound setting, and typed word-list draft across page reloads. Practice restarts at the current queued word; speech waits for you to press Hear again. Switching gardeners explicitly returns to the picker. Recovery is scoped to the tab and is best-effort when browser storage is unavailable.

Photos, crop selections, OCR work in progress, and partial spelling answers are not restored. Reselect the photo after an interrupted import. Recovery is not a backup; saved gardens and progress still use IndexedDB.

## Data, migration, and backups

Local saves use IndexedDB through `idb-keyval`. Signed-in family saves are also stored in Firestore.

| Data | Storage and scope |
| --- | --- |
| Profiles and gardens | `word-garden-family-v2`; owned by profile and garden IDs |
| Signed-in family cache | `word-garden-cloud-v1:<projectId>:<uid>`; includes pending save and revision |
| Voice preferences | `word-garden-voice-settings-v1`; shared across profiles |
| Approved word help | `word-garden-word-help-v1:<word>`; shared across profiles |
| Legacy garden | `word-garden-v1`; retained after migration |
| Downloaded models | Browser-managed caches where supported |
| Generated audio | Bounded in-memory caches; cleared on refresh |
| Uploaded photos | Memory only; not included in backups |

On first launch after upgrading, a valid legacy single garden moves into **Gardener 1**, preserving progress. Rename that profile and choose a picture. The original record is not deleted. Invalid saved family data is not overwritten silently.

### Backup choices

| Action | Includes | Restore behavior |
| --- | --- | --- |
| Export backup inside a garden | That garden's word list and progress | Adds a new garden to the selected child |
| Export family backup under Grown-up tools | All profiles, gardens, and approved word help | Replaces profiles/gardens after confirmation; word help merges by word |

Voice preferences and downloaded models are not included. Clearing browser data can erase progress and cached help. Export a family backup before clearing data or changing devices.

Use one active app tab at a time. Concurrent-tab conflict resolution is not implemented.

## Development commands

| Command | Purpose |
| --- | --- |
| `npm ci --registry=https://registry.npmjs.org` | Install the locked dependencies |
| `npm run dev` | Generate OCR assets and start the local development server |
| `npm test` | Run unit tests with Vitest |
| `npm run build` | Generate OCR assets, type-check, and build `dist/` |
| `npm run preview -- --port 4173 --strictPort` | Serve the existing production build locally |
| `npm audit --registry=https://registry.npmjs.org` | Check dependency advisories |

The project uses React, TypeScript, Vite, IndexedDB, Tesseract.js, and Kokoro.js. Fonts and pixel-art sprites are bundled; there are no remote font requests.

### Source map

```text
src/
  FamilyApp.tsx          Profile picker, collections, persistence, family backups
  family.ts              Validated profile/garden model and legacy migration
  ProfileAvatar.tsx      Eight original pixel-art avatars
  App.tsx                List editor, practice flow, feedback, voice settings
  game.ts                Word parsing, answer rules, round progression
  Garden.tsx             Pixel-art garden scene
  spellingFeedback.ts    Letter-level answer comparison
  PhotoImport.tsx        Photo selection, crop/rotate, review and cleanup
  ocr.worker.ts          Local Tesseract recognition
  ocrWords.ts            Conservative extraction of possible words
  WordHelp.tsx           Sentence/definition controls and adult review
  dictionary.ts          Validated dictionary lookup and attribution
  coreDictionary.ts     Bundled starter definitions and examples
  useNaturalVoice.ts     Model lifecycle, queued generation, audio caching
  kokoro.worker.ts       Neural inference in a worker
  speechPrompt.ts        Prompt segments and explicit pauses
  kokoroText.ts          Isolated-word formatting
  voiceSettings.ts      Voice preference schema
  *.test.ts              Unit tests
scripts/
  prepare-ocr.mjs        Copies OCR assets into public/ocr before dev/build
```

`public/ocr/`, `dist/`, and `node_modules/` are generated and ignored by Git. Speech and OCR processing stay off the main UI thread.

Family validation lives in `family.ts`. Account sync and conflict handling live in `familySync.ts`, `cloudSave.ts` and `firebase.ts`.

## Verification and current gaps

The latest profile implementation passed the production build, **275 unit tests**, and Chrome browser flows for two children with three gardens, separate progress, migration, backup restoration, avatar edits, archive/unarchive, speech cancellation, and 320px layout.

Earlier browser checks covered real OCR, Kokoro generation/cache reuse, word clues, and dictionary failures. These are development checks, not a claim of broad device compatibility or educational effectiveness.

See [VERIFICATION.md](./VERIFICATION.md) for dated results and evidence locations. See [SPEECH-OPTIONS.md](./SPEECH-OPTIONS.md) for speech research and licensing caveats.

Still needed:

- Real-device Safari/iPad/Android testing and a screen-reader audit.
- Family usability testing, real worksheet coverage, and pronunciation review.
- Scheduled delayed review and learning progress across rounds.
- PWA installation and a tested offline experience.
- Children's privacy/legal review, hosting security, and dependency/voice license review before public release.

## Troubleshooting

| Problem | What to check |
| --- | --- |
| The page won't open | Ensure the server is running. Check the URL printed by Vite. |
| Port 5173 is in use | Stop the previous app server or choose another port. Changing the port creates a different storage origin. |
| Another device can't connect | Same Wi-Fi, Mac awake, incoming connections allowed, no guest-network isolation or VPN blocking. |
| Profiles seem missing | Check the exact browser, host, port, and HTTP/HTTPS URL used before. Local data does not follow URL changes. |
| No speech | Pick an available English voice, use a button to start playback, or choose Look & remember. |
| Kokoro takes time after refresh | It must load cached model files into memory. Missing files download again. Check its status in voice settings. |
| OCR files fail to load | Run `npm run dev` or `npm run build` to generate assets. Deploy the entire `dist/`, including `ocr/`. |
| Photo words are wrong | Crop tightly, rotate upright, use clearer printed text, and edit the results. |
| No definition or example | Add it manually in grown-up word help; dictionary coverage and examples vary. |
| Changes aren't saving | Check the warning, available browser storage, and private-browsing restrictions. Export a family backup before closing. |

## Deploying later

This app can be hosted as static files. Run `npm run build` and publish the complete `dist/` directory over HTTPS, with JavaScript and WASM served correctly. `npm run preview` is for local checking, not a hardened public server.

Before launch, review host access logs, cache/security headers, children's privacy obligations, and third-party licenses. OCR assets are self-hosted already; Kokoro assets are not all self-hosted or revision-pinned yet. Dictionary lookup and opted-in remote device voices have separate network boundaries. The web version has no analytics. See the Android OCR disclosure above.

This project does not currently declare a repository-wide license. Review licensing and notices before distributing it publicly. Open-source dependencies and model weights have their own terms.
