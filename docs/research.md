# Product research and verification

[Gemini Nano benchmark, 100 cases on an M3 Pro](nano-benchmark.md)

## What problem does a title check solve?

Rosen, Carrier and Cheever observed 263 participants at home for 15 minutes. Their average uninterrupted time on task was below six minutes. The study included middle school, high school and university students. It supports investigating frequent switches, but it cannot establish a college-only baseline, a five-second threshold, or the effectiveness of this extension. [Original study](https://doi.org/10.1016/j.chb.2012.12.001)

[Pomofocus](https://pomofocus.io/) pairs a task with a customizable work interval and visual reports. [LeechBlock NG](https://www.proginosko.com/leechblock/) lets users specify groups of sites, exceptions and schedules. A designer can watch a tutorial on YouTube and then open a comedy clip in the same tab. What matters for that decision is the link between the current task and the page.

| Question | Design decision |
| --- | --- |
| What do I repeatedly open? | Offer a frequency report before the first session. Count actual Chrome history visits, including visits outside sessions. Let people edit the labels. |
| What am I working on now? | One free-text goal, a 25-minute default, three presets and a custom control. Keep the countdown visible on the toolbar after closing the popup. |
| Does this tab help with that goal? | Check the domain against Block first. On other sites, use the active page title to distinguish a lecture from entertainment. Offer a correction. |
| Did zeroin check that tab? | Show the site and decision in a short list under the timer. Let people expand a row to see the decision source. Show skip reasons inline. |

## Why these controls?

- **Keep both choices visible.** A field study and controlled experiment on one sec found that offering a way to abandon opening an app was particularly influential. A message alone had less support. That work concerned smartphone use. Here, Close tab and Keep visiting are both available immediately. A generated sentence can arrive later. There is no forced wait. [PNAS study](https://pubmed.ncbi.nlm.nih.gov/36795756/)
- **Distinguish an exception from a mistake.** Keep visiting accepts a detour. This is on task corrects the current classification and removes that detour. Keep visiting replaces the prompt with a four-second notice on later off-task visits in the same tab. The timer can still resume on a useful video. A correction applies to that URL and title for the session. On a Block first site it applies to the page regardless of title. This follows guidance on recovering from AI errors. [Google PAIR](https://pair.withgoogle.com/guidebook-v2/chapter/errors-failing/)
- **Support keyboard use.** The native modal initially focuses the question so an in-progress Enter keystroke does not immediately close a tab. Tab reaches the actions. Escape permits the visit, and the dialog restores focus when possible. [WAI-ARIA dialog pattern](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/)
- **Fit a small surface.** Chrome limits action popups to 800 by 600 pixels. The popup is 400 pixels wide. Long lists scroll internally. A single illustrated window and a large numeral display anchor the timer. Reduced motion settings stop the animated stars. [Chrome action API](https://developer.chrome.com/docs/extensions/reference/api/action)

## Technical decisions

| Constraint | Implementation |
| --- | --- |
| Model eligibility and setup | Check availability, request a download only from a user action, report progress and keep local rules available. The extension supports Chrome 138+. Actual model access also depends on device, Chrome settings, disk capacity and model availability. [Prompt API](https://developer.chrome.com/docs/ai/prompt-api) |
| Predictable decisions | A fresh model session receives the task, site and title. Accept only `on_task`, `off_task` or `unsure`. Site labels handle uncertainty, timeouts and invalid answers. The optional nudge uses a separate context. [Structured output](https://developer.chrome.com/docs/ai/structured-output-for-prompt-api) |
| Popup closes during a session | The service worker serializes session changes and schedules deadline alarms. A hidden extension document hosts the model and a worker runs backup rules. It closes on pause or finish. [Offscreen API](https://developer.chrome.com/docs/extensions/reference/api/offscreen) and [alarms](https://developer.chrome.com/docs/extensions/reference/api/alarms) |
| Rapid navigation or title changes | Listen to active tab, window and page changes. Check tab ID and page/title identifiers again before showing or acting on a prompt. Ignore common tracking parameters and URL fragments. [Tabs API](https://developer.chrome.com/docs/extensions/reference/api/tabs) |
| Five-second target | Outside Block first, wait 250 ms (up to 600 ms during repeated updates) for navigation and title changes to settle. Give Gemini 3 seconds, with a 3.1-second limit on the full model request. Page load, browser scheduling and injection add variable latency. The target is measured from a stable title change. |
| Report accuracy | Request history access within a click. Search over a rolling 30-day window. For repeat URLs filter individual Chrome visit timestamps. Deduplicate overlapping search pages. Scope of the permission and scope of the report differ. [History API](https://developer.chrome.com/docs/extensions/reference/api/history) and [optional permissions](https://developer.chrome.com/docs/extensions/reference/api/permissions) |

## Evidence from this build

- **Toolbar popup and category picker.** Opening the actual Chrome action in a temporary profile reproduced a 179 px recap with the old viewport limit. After removing that limit, the recap, timer, settings and report all opened at 400 px. The test checks that the session button stays on one line and that the native select receives clicks through the [chevron](picker.jpg). Its right inset measured 13 px in two runs.
- **35 Node tests passed.** They cover domain boundaries, skipping title access, edits while checking a page, log retention and privacy, timer recovery, late model replies, changes to site labels during a check, manual corrections, history pagination and date limits, the three-way verdict parser and local rules.
- **Domain checks in version 1.2.0.** The local test site was labeled Study and added to Block first. When a session started on that site, Chrome showed the prompt before the start request returned. A subsequent navigation took 65 ms with a mock model and 68 ms with Gemini unavailable, including polling. Title changes left the same decision in place. The popup updated after Keep visiting, fit six entries in a scrolling list and measured 561 px high. The local test does not predict Facebook or Messenger load times.
- **Chrome for Testing 159.0.8154.112 on macOS, separate temporary profiles.** The production popup first showed the history invitation, then the timer. With access absent the timer worked. With access granted in the test copy, Chrome returned three seeded visits and the UI showed three. The real interactive grant dialog still needs a person to accept it.
- **Chrome extension on a local test page.** A mock model treated a lecture as relevant and a Short on the same site as unrelated. In version 1.2.0 the prompt appeared in about 1.6 seconds, including the settling delay and test polling. After **Keep visiting**, we switched to another Short in the same tab. The countdown stayed frozen and the prompt returned after five real minutes. A second tab on that site still got its own prompt. Correction, close, pause and resume passed.
- **Chrome with Gemini unavailable.** The extension used site labels. A one-minute session finished with the popup closed, opened the results and closed the hidden document.
- **Interactive preview.** Checked first-open routing, category edits, filtering, time presets, custom duration, keyboard actions, early end and automatic completion. The standalone preview uses sample history. The in-app browser blocked its separate model-test tab, so that navigation was not verified there.
- **Keyword benchmark.** 18/20 on the hand-labeled set. Two ambiguous titles returned unknown and counted as misses. These are “Me at the zoo” and a study-music stream. This score describes the development set only. The shipped fallback uses site labels.

## Gemini Nano on desktop Chrome before the 1.2.1 prompt update

On December 26, 2026, we ran [zeroin’s test page](../extension/lab.html) from a local web server in Google Chrome 159.0.8154.113 on macOS. Chrome downloaded Gemini Nano through its [Prompt API](https://developer.chrome.com/docs/ai/prompt-api). The page used [the same classifier](../extension/lib/model.js) as the extension. The model saw the task, site and title. The answer key stayed in the test page.

| Test | Correct | Median | Slowest |
| --- | ---: | ---: | ---: |
| [Public YouTube titles, first run](gemini-public.jpg) | 19/20 | 438.5 ms | 1,732 ms |
| [Same titles, second run](gemini-public-repeat.jpg) | 20/20 | 437.5 ms | 1,025 ms |
| [Same titles, third run](gemini-public-third.jpg) | 20/20 | 450.5 ms | 738 ms |
| [Invented math, history and Python examples](gemini-samples.jpg) | 20/20 | 449 ms | 1,139 ms |

All three runs met the 18/20 target. For “homework math”, Gemini kept all ten math videos open in every run. It returned `unsure` for “Ultimate Dog Tease” on the first run and `off_task` on both repeats. The median across 60 checks of the same 20 titles was 446.5 ms. No check exceeded the three-second limit. These results describe a small, hand-labeled set for one task.

In [six additional checks](gemini-context.jpg), five answers matched expectations. A video about shutter speed helped someone learning sports photography and was unrelated to a sales forecast. The generic title “YouTube” returned `on_task` where we expected `unsure`. When we started reminder generation and classifier warmup together, warmup took 544 ms. After 1,045 ms Gemini produced “Ready to tackle the math homework again?”

The [CSV](gemini-nano.csv) contains every measured answer and latency. To reproduce the checks, start `npm run dev`, open [the benchmark](http://127.0.0.1:5173/extension/lab.html) in Chrome, then open [the additional checks](http://127.0.0.1:5173/tests/nano-smoke.html).

These times measure the classifier call, including model setup on the first title. The web test runs separately from the installed extension. Chrome exposes different sampling controls for [web pages and extensions](https://developer.chrome.com/docs/ai/prompt-api#sampling_parameters). Testing the extension on live YouTube is still necessary to measure the delay from navigation to the prompt, verify media playback and confirm real-world recovery time.

## Installed extension before the activity log, December 26, 2026

The Chrome toolbar opened zeroin’s popup. Settings showed Gemini Nano, AI-written nudges and notifications enabled. Chrome had already granted history access for reports. The YouTube checks used “The essence of calculus” and “Try Not To Laugh Challenge - Funny Animals Compilation” with the task “homework math”.

One run ended with 60 seconds focused and no detours while Chrome was in the background. The [last session](chrome-session.jpg) recorded 60 seconds focused, 8 seconds drifted and two detours. Its results opened automatically. Chrome repeatedly lost foreground focus during the checks. The recap does not identify the source of each decision, so these measurements cannot establish which titles triggered the two detours or how long a live prompt took to appear.

## Reproduce the model check

Open **Settings → Model setup & accuracy test** in the extension on an eligible device. When a model is ready, use **Test Gemini Nano**. **Compare keyword rules** is independent. The table lists the expected label, response and elapsed time for every title. The target is at least 18 correct out of 20. Invalid output, errors, timeouts and unknowns are misses. The first check can include model warmup.

The [fixture file](../extension/lib/fixtures.js) has ten math-related and ten unrelated public YouTube titles, retrieved via YouTube oEmbed. The test appends the YouTube browser suffix. Click a public title to inspect its source. One example is [The essence of calculus](https://www.youtube.com/watch?v=WUvTyaaNkzM). The second set contains 20 invented examples from the original plan. Each set gets its own score. Neither set includes videos, audio or browsing history.

For a live demo, record the Chrome version, classifier shown, task, title, time from visible title change to dialog, whether a lecture was interrupted and whether a single click recovered the study tab. Measure cold and warm starts separately. A successful local fixture cannot establish real-world recovery time.
