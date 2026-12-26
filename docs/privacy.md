# What zeroin reads and keeps

zeroin runs on your device. It has no server or analytics. Chrome can download Gemini Nano when you choose to set it up. Following a link to a test video opens YouTube in your browser.

## Site report

You can skip the report and use the timer. If you opt in, Chrome grants access to its history API. zeroin searches for web pages visited in the last 30 days. Chrome can return older visits for a repeated URL, so zeroin checks the timestamps before counting. The report may include synced history available to Chrome. Reloading a page may count as another visit.

After the first invitation, zeroin queries history only when you open or refresh the report. Closing the popup or leaving the report discards the visit counts and raw results. The labels you change stay on your device. They also help zeroin decide whether to pause when a title is unclear.

**Settings → Remove access** revokes the history permission. **Clear labels & recap** deletes your saved labels and last session recap. Both leave your Chrome history intact.

## Focus sessions

While the timer runs, zeroin checks the active tab in the focused window. Chrome can supply both the URL and title. For **Block first** sites, zeroin checks the hostname and skips the title entirely. The default rules cover `facebook.com`, `messenger.com` and their subdomains. Adding a web address saves just the domain. Remove individual rules in Settings.

For other eligible pages, the on-device classifier receives the task, hostname and title when enabled. A separate request can use the task to write a reminder. For a YouTube video, zeroin can also read its public title, channel, genre and live status from the active page and pass them to Gemini Nano. Those fields stay in memory for the check. It does not read chat, comments, form entries, screenshots or audio.

**Activity log** keeps up to 100 recent entries for the current session. Each entry contains a site name or a generic Chrome label, a decision and, when relevant, its source and a reason. It records foreground activity only while checks are running. A manual pause stops new entries. It never queries Chrome history. **Clear** removes the log from the session or recap and leaves counters, passes and site labels alone.

Chrome’s extension storage holds your settings, first-use flag, edited labels, domain rules, current task, activity log, counters, timestamps and any generated reminder. Session data includes the active hostname, tab-specific passes and page decisions keyed by opaque identifiers. zeroin doesn’t save full URLs or page titles. Ending the session clears the decision cache and passes. The recap, including the activity log, stays until you dismiss, replace or clear it. zeroin also removes recaps older than a day and retires day-old manual pauses the next time it checks its state.

A page can prevent Chrome from displaying a reminder. Browser settings, local files, the Chrome Web Store and incognito tabs are excluded. The extension can’t tell whether you’re working outside Chrome. The countdown continues there unless you pause it.

## Permissions

| Permission | Why zeroin asks |
| --- | --- |
| HTTP and HTTPS sites, scripting | Read the active tab’s navigation information and show a reminder that can pause media. |
| Storage | Restore your session and remember settings and labels. |
| Alarms | Update the toolbar badge, end the timer and repeat a reminder after five minutes. |
| Notifications | Show an optional completion notice without the task name. |
| Offscreen | Run local checks after the popup closes. |
| History, optional | Count visits for the 30-day report you request. |

The separate demo stores simulated state in browser local storage. It has no access to your extension session or Chrome history.
