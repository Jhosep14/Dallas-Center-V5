# Dallas Exam Monitor

A Chrome Manifest V3 extension for the Dallas exam portal. It reports the active tab title and website domain while a linked exam is running. The teacher dashboard shows the current report and the exam activity history.

## Classroom use

Exams automatically report tab visibility and window focus when the extension is absent. The extension adds active tab titles and website domains.

For family computers, distribute the published Chrome Web Store listing so a parent or teacher can choose Add to Chrome. Set EXAM_EXTENSION_STORE_URL to that listing URL in the app environment. The setup page enables the install link only when Google’s public release metadata advertises an installable package, and rechecks pending availability on later visits. For school-managed accounts or browsers, an administrator can force-install the extension using Google Admin.

## Local installation for teachers and developers

1. Open chrome://extensions in Chrome.
2. Enable Developer mode and choose Load unpacked.
3. Select this folder containing manifest.json.
4. For an Incognito exam, open Details and enable Allow in Incognito.
5. Refresh the Dallas exam page, resume the paper and check for “Tab details shared with your teacher”.

Installing the extension does not start reporting. The exam asks the student to choose Share tab details with my teacher or continue without tab details. The student can stop sharing during the exam. The ON toolbar badge indicates an exam is linked. Closing the exam, leaving the exam page, submitting it or reaching its deadline ends reporting.

The supported exam locations are games.dallascenter.cc, localhost and 127.0.0.1. The manifest restricts page access and network requests to those locations. The tabs permission supplies tab titles and URLs. The extension sends the title and hostname to the exam server. Link credentials expire at the exam deadline and authorize tab reporting for that attempt.

Browser-owned pages are labeled New tab or Browser page. Local files are labeled Local file. A browser losing focus is reported as Browser unfocused. Switching to a different application can also hide the exam window, depending on the browser.

The extension keeps its exam links and unsent reports in browser session storage so a restarted service worker can continue the active exam. The exam server keeps reports in the protected teacher activity history.

## Release packaging

Run `python3 tools/package-exam-monitor.py` from the project root to refresh the developer download. Run `python3 tools/package-exam-monitor.py --store` for the Chrome Web Store ZIP, which removes localhost permissions. Listing copy, permission explanations, and synthetic screenshots are in `docs/exam-monitor-store/README.md`. The extension privacy page is `/test/extension/privacy`.
