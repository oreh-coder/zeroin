# zeroin

Choose a task and how much time you want to spend on it. If a browser tab takes you off task, zeroin pauses the countdown. You can close the tab or keep browsing with the timer paused. If zeroin interrupts a lecture you need, click **This is on task** to resume the countdown.

[Download zeroin for Chrome](https://github.com/oreh-coder/zeroin/releases/latest/download/zeroin.zip) · [Installation guide](#install-in-chrome)

[![The zeroin timer set for 25 minutes of calculus homework](docs/zeroin-preview.webp)](docs/zeroin-preview.png)

*The illustrations use the same UI components as the [interactive demo](#try-the-demo), with sample visits and simulated checks.*

## AI Usage

**During development.** We used ChatGPT and OpenAI Codex to research Chrome APIs, plan the interface and write substantial parts of the extension. Codex implemented and debugged the focus timer, tab tracking, reminders, activity log, history report and Gemini Nano integration. We also used it to write tests, build the benchmark and standalone demo, generate the pixel art and README images with code, and draft the documentation and release notes.

**In the extension.** Gemini Nano runs on the student’s device through Chrome’s Prompt API. It compares the task with the active tab’s domain and title. It can also write a short reminder from the task when **AI-written nudges** is on. The 30-day history report stays separate from these prompts. **Block first** uses domain rules and skips the model.

Students can check the source of a decision in **Activity log** and correct a mistaken pause with **This is on task**. Only the student can choose **Close tab**.

**Demo and testing.** The [standalone demo](#try-the-demo) uses sample visits and scripted decisions. We ran the [classifier benchmark](docs/nano-benchmark.md) with Gemini Nano in Chrome. The 96% score measures agreement with the expected labels on that test set. It doesn’t measure how often students return to work.

## Pre-existing Code

We started with a written proposal. The [initial commit](https://github.com/oreh-coder/zeroin/commit/7e926f0) contained only a README. The [first product code](https://github.com/oreh-coder/zeroin/commit/0c8fef7) added the timer and session logic at 10:48 on December 26, 2026 (UTC+7).

The extension uses Chrome’s Manifest V3 APIs and built-in Prompt API. Our [development tools](package.json) include esbuild for bundling, pngjs for artwork and Prettier for formatting. We bundle DM Sans and Jersey 10 with their [licenses](extension/assets/) and use Rethink Sans VN when installed locally.

## Gemini Nano benchmark

Gemini Nano classified **192 of 200 checks correctly (96%)**. We ran the same 100 labeled cases twice across 62 tasks and 20 domains. In 30 pairs, the same title was relevant to one task and unrelated to another. Gemini got both decisions right in 29 pairs on each run.

| Metric | Run 1 | Run 2 | Combined |
| --- | ---: | ---: | ---: |
| Correct decisions | 93/100 | 99/100 | 192/200 |
| Median response | 474 ms | 461 ms | 464 ms |
| 95th percentile | 2,136 ms | 502 ms | 536 ms |
| Timeouts | 5 | 0 | 5 |

The first five checks exceeded the three-second limit. We counted them as misses, along with one unsure answer and two incorrect decisions. Both runs mistook “Python eats an alligator” for help with Python programming.

Each completed check added **70.94 tokens** on average to a 120-token starting context. Chrome reported usage for 195 completed calls. Timings cover the classifier call only. Opening a tab and displaying the reminder take additional time.

We tested on a MacBook Pro with an Apple M3 Pro (12 CPU cores, 18 GPU cores), 18 GB of unified memory, macOS 27.0 and Chrome 159.0.8154.113.

[Full results and reproduction steps](docs/nano-benchmark.md) · [All 200 checks (CSV)](docs/nano-100.csv)

## Install in Chrome

Use desktop Chrome 138 or later.

1. Download [zeroin.zip](https://github.com/oreh-coder/zeroin/releases/latest/download/zeroin.zip) from the [latest release](https://github.com/oreh-coder/zeroin/releases/latest).
2. Extract the ZIP and move the folder somewhere you can keep it. Chrome loads the extension from that folder.
3. Open `chrome://extensions` in Chrome and turn on **Developer mode** in the top right.
4. Click **Load unpacked** and select the extracted folder containing `manifest.json`. If you cloned this repository or downloaded GitHub’s source archive, select the [extension](extension/) subfolder instead.
5. Open the puzzle-piece menu in Chrome’s toolbar and pin **zeroin**.
6. Click zeroin. Choose **Skip to timer** or **Analyze my history** for the optional 30-day report. Enter a task, choose a duration and click **Start focus**.

To update, replace the files in the folder you loaded, then click **Reload** on the zeroin card in `chrome://extensions`. Check the version number on the card.

To turn on title checks, open **Settings → Model setup & accuracy test**. Chrome may need to download Gemini Nano. Start the download on the device you’ll use, then run **Test Gemini Nano**. If it’s unavailable, zeroin uses site labels.

## Check what zeroin is doing

During a session, **Activity log** shows the most recent tab, page or video first. Each row shows the site and decision. Click the row to see how zeroin decided. A skipped check shows its reason right away. The log holds up to 100 entries and stays with the session recap. **Clear** removes those entries without changing the timer or site report.

In **Settings → Block first**, add a domain or paste a web address. Only the domain is saved. Facebook and Messenger are on the list by default. On YouTube, Gemini Nano checks each video title against your task when available. When you visit a listed site or one of its subdomains, zeroin shows the reminder without waiting for a title or asking Gemini to classify the page. Removing a domain restores the usual title and site-label checks. If Gemini Nano is off or unavailable, zeroin uses site labels.

If a check takes longer than three seconds, fails or returns `unsure`, zeroin pauses and asks whether the page helps with your task. The reminder and **Activity log** show why. Choose **This is on task** to count the pause as focused time. A late reply won’t override your choice.

| During focus | Edit domains | Domain reminder |
| --- | --- | --- |
| [![Newest decisions first](docs/activity.webp)](docs/activity.png) | [![Block first settings](docs/block-first.webp)](docs/block-first.png) | [![Facebook reminder](docs/block-domain.webp)](docs/block-domain.png) |

## How time adds up

If you focus for 10 minutes, drift for 3 and then focus for another 15, you finish a 25-minute goal in 28 minutes. A red **!** on the toolbar means the countdown has stopped. A manual pause freezes both totals. Time outside Chrome counts toward your goal because the extension can’t see what you’re doing there.

| First use | Optional history report | Off-task tab |
| --- | --- | --- |
| [![History invitation](docs/welcome.webp)](docs/welcome.png) | [![Sample visit counts](docs/report.webp)](docs/report.png) | [![YouTube reminder with Close tab, Keep visiting and This is on task](docs/detour.webp)](docs/detour.png) |

- **Close tab** closes the current page and checks the tab you return to.
- **Keep visiting** or Escape remembers this site in the current tab until you close the tab or end the session. Returning to an off-task page shows a small notice. Click Dismiss or wait four seconds. Opening the same site in a new tab brings back the full prompt if the page is off task. The countdown stays paused on unrelated pages. A relevant page resumes it.
- **This is on task** resumes the timer and counts the mistaken pause as focused time. For the rest of the session, zeroin remembers that page. If you switch to another video, zeroin checks it separately.
- **End** opens a [results tab](docs/results.png). Finish a session or stop early to see focused and drifted time.

The chart button opens the 30-day report. It ranks sites by visit frequency, including visits outside focus sessions. Edit a label to change the Entertainment filter and how zeroin handles that site when AI is off or unavailable. You can revoke history access in Settings.

Open the popup with Alt+Shift+F or Control+Shift+F on macOS when available. Assign a pause shortcut at `chrome://extensions/shortcuts`.

## Try the demo

Open `dist/zeroin-demo.html` after building, or use the local preview. Enter “homework math” and choose **1 min**. Switch from **Calculus lecture** to **Funny Short**. Choose **Keep visiting** and try **Next Short**, then return to the lecture. Try **Facebook** and **Messenger** to see domain checks. **New tab** shows a skipped check. Open a row in the activity log to see the source.

The standalone demo uses sample visits and scripted tab decisions. It doesn’t access Chrome history or close real tabs. To test the installed extension with Gemini Nano, open [a calculus lecture](https://www.youtube.com/watch?v=WUvTyaaNkzM) and [a funny animal video](https://www.youtube.com/watch?v=30cHKnzZtOk) in separate tabs.

## Development

The extension runs directly from [its source folder](extension/). The preview, tests and packaging use Node 22.14+ and npm. The build also uses the system `zip` and `unzip` commands.

```sh
npm ci
npm test
npm run dev
npm run build
```

The preview runs on [127.0.0.1:5173](http://127.0.0.1:5173). The build writes `dist/zeroin.zip` and `dist/zeroin-demo.html`. Run `npm run art` to regenerate the artwork, [pixel logo](docs/zeroin.png) and [SVG](docs/zeroin.svg).

Run `npm run docs:render` to rebuild the eight README images from the UI source. The script uses Chrome and Poppler’s `pdftocairo` to render 3× PNGs. It also uses `cwebp` to make smaller WebP images for the README. Click any preview to open the full-size PNG. Set `CHROME_BIN` if Chrome or Chromium is installed in a custom location. Install Rethink Sans VN locally to match the lettering.

For integration tests, set `CHROME_BIN` to a Chrome for Testing executable. The test starts a temporary browser profile and a local page. The history option grants access in that test copy only and seeds three synthetic visits. The optional mock supplies deterministic answers in the test copy. The optional expiry check runs for one minute.

```sh
npm run test:chrome
TEST_HISTORY=1 TEST_EXPIRY=1 npm run test:chrome
TEST_MODEL=mock npm run test:chrome
```

Read the [implementation plan](docs/implementation-plan.md), [research and verification notes](docs/research.md) and [privacy details](docs/privacy.md). DM Sans and Jersey 10 ship under the SIL Open Font License. The [assets folder](extension/assets/) includes both licenses.
