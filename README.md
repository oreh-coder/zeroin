# zeroin

Choose a task and how much time you want to spend on it. If a browser tab takes you off task, zeroin pauses the countdown. You can close the tab, keep browsing for five minutes or correct the decision.

![The zeroin focus timer and pixel-art sunset](docs/zeroin-preview.jpg)

## Install in Chrome

1. In desktop Chrome 138 or later, open `chrome://extensions` and enable **Developer mode**.
2. Choose **Load unpacked** and select [extension](extension/). If you’re using the ZIP, extract it first and choose the folder containing `manifest.json`.
3. Pin zeroin. The first time you open it, choose **Analyze my history** or **Skip to timer**.
4. Enter a task, pick a duration and click **Start focus**. The timer keeps working when you close the popup.

To turn on title checks, open **Settings → Model setup & accuracy test**. Chrome may need to download Gemini Nano. Start the download on the device you’ll use, then run **Test Gemini Nano**. If it’s unavailable, zeroin uses site labels. A generic YouTube page stays open by default.

If you already loaded this folder, click **Reload** on the zeroin card in `chrome://extensions` to pick up version 1.2.1.

## Check what zeroin is doing

During a session, **Activity log** shows the most recent tab, page or video first. Each row shows the site and decision. Click the row to see how zeroin decided. A skipped check shows its reason right away. The log holds up to 100 entries and stays with the session recap. **Clear** removes those entries without changing the timer or site report.

In **Settings → Block first**, add a domain or paste a web address. Only the domain is saved. Facebook and Messenger start on the list. When you visit a listed site or one of its subdomains, zeroin shows the reminder without waiting for a title or asking Gemini to classify the page. Removing a domain restores the usual title and site-label checks. A site marked Entertainment can still trigger a reminder if the title check is inconclusive.

| During focus | Edit domains | Domain reminder |
| --- | --- | --- |
| ![Newest decisions first](docs/activity.jpg) | ![Block first settings](docs/block-first.jpg) | ![Facebook reminder](docs/block-domain.jpg) |

## How time adds up

If you focus for 10 minutes, drift for 3 and then focus for another 15, you finish a 25-minute goal in 28 minutes. A red **!** on the toolbar means the countdown has stopped. A manual pause freezes both totals. Time outside Chrome counts toward your goal because the extension can’t see what you’re doing there.

| First use | Optional history report | Off-task tab |
| --- | --- | --- |
| ![History invitation](docs/welcome.jpg) | ![Sample visit counts](docs/report.jpg) | ![Paused countdown](docs/detour.jpg) |

- **Close tab** closes the current page and checks the tab you return to.
- **Keep visiting** or Escape hides the reminder for five minutes on that site in that tab. The countdown stays paused on unrelated pages. A relevant page resumes it.
- **This is on task** corrects the current decision for the rest of the session.
- **End** opens a [results tab](docs/results.jpg). Finish a session or stop early to see focused and drifted time.

The chart button opens the 30-day report. It ranks sites by visit frequency, including visits outside focus sessions. Edit a label to change the Entertainment filter and how zeroin handles uncertain titles. You can revoke history access in Settings.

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

For integration tests, set `CHROME_BIN` to a Chrome for Testing executable. The test starts a temporary browser profile and a local page. The history option grants access in that test copy only and seeds three synthetic visits. The optional mock supplies deterministic answers in the test copy. The expiry and reminder checks run for one and five minutes respectively.

```sh
npm run test:chrome
TEST_HISTORY=1 TEST_EXPIRY=1 npm run test:chrome
TEST_MODEL=mock TEST_PASS=1 npm run test:chrome
```

Read the [implementation plan](docs/implementation-plan.md), [research and verification notes](docs/research.md) and [privacy details](docs/privacy.md). DM Sans and Jersey 10 ship under the SIL Open Font License. The [assets folder](extension/assets/) includes both licenses.
