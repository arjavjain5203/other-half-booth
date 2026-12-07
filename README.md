# Other Half ♡
A camera photo booth for two people in different places. Take four timed poses, send your half, and let your person complete a shared strip.

## Features
- Mirrored front camera and rear camera switching
- Four timed captures with a three-second countdown and synthesized chimes
- Original, monochrome, and warm filters
- Four-photo upload fallback
- Cross-device invitation links and portable invitation files
- Frame colors, custom captions, and PNG downloads
- Responsive layout, keyboard controls, accessible dialogs, reduced-motion support

## Run
Serve this directory over HTTP for local development. Camera use requires localhost or HTTPS. No dependencies or build step. Deploy as a static project on Vercel.

Run `npm run check` and `npm test` for syntax and invitation protocol tests.

## Privacy and tradeoffs
Photos are encoded in the URL fragment; they are not uploaded to an application database or sent in HTTP requests. Anyone with the complete link or invitation file can see its photos. Messaging services may process shared links. Invitations are compact and intentionally reduce photo resolution, and some messaging apps may truncate them. The downloadable `.otherhalf` invitation is a fallback. Photos remain in the current tab's session storage for reload recovery; closing the tab ends that session. No live synchronization: the second person sends the completed invitation back to the first.

Google Fonts loads the typefaces; system fonts are the fallback. No analytics. No copyrighted music is included; countdown chimes are synthesized in the browser.

Inspired by the shared split-strip concept at maddykim-other-half.pages.dev; independently built with an original layout, copy, and implementation.
