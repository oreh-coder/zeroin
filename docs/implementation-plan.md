# zeroin

A focus timer for Chrome that pauses when a tab takes you off task.

You open YouTube to look up a spreadsheet formula. The tutorial helps you finish your budget. A few clicks later, you’re watching a comedy clip with the spreadsheet still open. Both videos came from the same site. The task you chose at the start tells zeroin which one belongs in your session.

## 1. Get the demo laptop ready

Allow 3–4 hours for one builder working with an AI assistant. Start the model download first, on the laptop you’ll use for the demo.

Use desktop Chrome 138 or later. Check for 22 GB of free disk space and either a GPU with more than 4 GB of VRAM or at least 16 GB of RAM and four CPU cores. Chrome also checks device eligibility and settings. Use an unmetered connection for the initial download. [Chrome’s Prompt API requirements](https://developer.chrome.com/docs/ai/prompt-api)

Open `chrome://extensions`, turn on Developer mode and choose **Load unpacked**. Select the folder containing `manifest.json`. Open zeroin’s settings, choose **Model setup & accuracy test** and start the download if prompted. Keep the setup tab open. Reload the extension after each code change.

## 2. Decide what counts as focus

Enter a task such as “Draft the project proposal” or “Fix the CSV import”. Choose 25 or 50 minutes. Use 1 minute for the demo, or enter a custom duration. The start button stays disabled until the task has some text.

A 25-minute goal takes 28 minutes to finish if you spend three minutes off task. A manual break adds to the elapsed time without changing either total.

| What happens | What zeroin does |
| --- | --- |
| The active domain is in **Block first** | Skip title classification and show the reminder immediately unless the page has a correction or this tab has a valid pass for the site. |
| A tab helps with the task | Keep counting down. Show the minutes left on the toolbar icon. |
| A tab looks unrelated | Pause the countdown, start counting drifted time and show a red exclamation mark. Blur the page, pause its media and ask whether you want to stay. |
| You choose **Close tab** | Close that tab and check the tab that comes into view. If you just closed the last tab in a window, leave a new tab open. |
| You choose **Keep visiting** | Remember the site in this tab for the session. Show a dismissible four-second notice on subsequent off-task visits. Time on unrelated pages still counts as drifted. |
| You choose **This is on task** | Correct the current interval. Remember the page for a domain rule, or the page and title for a title check, until the session ends. |
| You return to a useful page | Resume the countdown immediately after the check. |
| You open the same site in another tab | Show the full prompt if the page is off task. |
| You reach the goal or stop early | Open the results in a tab. Show focused and drifted time, using seconds for short intervals. Offer another session. |

Chrome can’t tell what you’re doing on a phone or in another app. The timer counts that time as focused. It also keeps running on new tabs, local files, browser settings and extension pages. Use Pause when you step away.

## 3. Keep the session on the device

Use plain JavaScript, HTML and CSS with Manifest V3. The extension runs directly from its folder. Only the packaging and test tools need Node.

The service worker owns the session. It processes changes in order so that a late answer from one tab can’t overwrite a decision about another. Save the current task, timing information, counters, page decisions and tab exceptions in `chrome.storage.local`. Use session-specific identifiers for pages and titles. Keep the original title out of storage.

The popup displays the time left. Chrome alarms handle the deadline, toolbar badge and session end even after the popup closes. Clear the deadline during drift and schedule a new one when focus resumes. Rebuild the alarms from the saved state when the worker restarts.

## 4. Build in small, testable steps

1. **Check the model.** Let the user start the download and see its progress. Use an offscreen extension document for the Prompt API. Confirm the model can start a fresh session on the demo laptop.
2. **Run the clock.** Start a one-minute session. Close the popup, reopen it and confirm the countdown stayed accurate. Pause and resume once.
3. **Add the reminder.** Watch the active tab in the focused window. Handle page changes inside a site, including YouTube’s player. Use one keyboard-accessible dialog, leave full screen and pause any media that starts while the dialog is open. If Chrome prevents the prompt from appearing, let the timer run.
4. **Check the domain first.** Apply the editable list to exact domains and their subdomains. Start with Facebook and Messenger. On other pages, use Gemini Nano when available. Discard stale answers when tabs, pages, titles or rules change.
5. **Finish the session.** Save the totals, clear the badge and remove any prompt. Verify that reaching the goal and stopping early give different results.
6. **Add the optional features.** Prepare a short reminder when the session starts so it never delays the buttons. Offer the 30-day site report on first use. After that, run it only when someone opens or refreshes it.

The report asks for Chrome history permission. Rank websites by number of visits in the last 30 days, including visits outside a focus session. Let people edit the labels and filter for Entertainment. A person who skips the report can still use the timer.

Under the timer, show the latest checks in **Activity log**. Update a single row when a person chooses Keep visiting or corrects a decision. Show the reason for a skipped page. Keep up to 100 rows with the recap and offer a separate Clear button. No history permission is necessary.

## 5. Handle uncertainty

On pages outside **Block first**, give the title 250 ms (up to 600 ms during repeated updates) to settle after navigation. Remove leading notification counts such as `(3)`. Give Gemini Nano up to three seconds to decide. Aim to show the reminder within five seconds. Measure that delay on the demo laptop.

Use English tasks and page titles for the demo. Send only the task, domain and tab title to the on-device model. Use a fresh copy of the model session for each check. A Python tutorial can help with a programming assignment. A video of a python in a backyard probably won’t.

- `on_task` keeps the timer running.
- `off_task` pauses it.
- `unsure`, a failed check or a three-second timeout pauses the timer and prompts the student. Use site labels when AI is off or unavailable.

Start with Facebook, Instagram, TikTok, X, Reddit and Netflix marked as distractions. YouTube follows the same rules as other sites. A specific page can still be relevant on a site you usually visit for entertainment. Save definite answers for the session. Let zeroin reconsider an uncertain page when you return.

## 6. Test and present

Run the 20-title test. Aim for at least 18 correct. Count uncertain, invalid and late answers as misses. Check the result and response time for each title. Use the public YouTube titles for a measured score. The separate sample set covers math, history and Python and uses invented titles. If you change the [model instructions](../extension/lib/model.js), rerun the same set. Record the model name alongside the score so the [keyword comparison](research.md) stays separate.

For a one-minute demonstration, type “homework math” and start the timer. Play a calculus lecture, then open a funny Short in another tab. Point out the paused countdown. Click **Close tab** to return to the lecture. When the session ends, show where the extra time went.

When the reminder appears, compare zeroin with a blocker that makes one decision for a whole domain. The original demo line was “Same website, different decision. A normal blocker can’t do that.”

Before presenting, try **Keep visiting** and scroll to a second Short. Check that drifted time grows while the countdown stays put. Check that the notice disappears and a new tab still gets the full prompt. Switch off AI and check that the Facebook label still works. Save a backup recording of the walkthrough.

Reserve the final 45 minutes for testing and fixes. If time runs short, defer the optional features first, then the repeat reminder, then the badge. Keep the countdown, title check, soft block and results page in the demo.
