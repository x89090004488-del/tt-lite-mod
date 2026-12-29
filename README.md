# tt-lite-mod (TizenTube+)

Fork of [TizenTube](https://github.com/reisxd/TizenTube) 1.15.2 (GPL-3.0) for TizenBrew: stronger ad filter, lighter defaults for old Samsung TVs.

Install in TizenBrew: add module `gh/x89090004488-del/tt-lite-mod`.

## 1.15.7: recovery after switching apps

On return after at least 500 ms in the background, reload the YouTube page
once to recreate the media pipeline affected by the old Tizen Chromium resume
bug. For the same route, restore a finite video's position once it is seekable
and preserve a paused state. The fix does not play media in the background.
A persistent five-second cooldown prevents reload loops. This changes resume
behavior: returning to TizenTube includes a page reload.

Source: `src/resume-recovery.js`; prepended to the existing distribution.
Tests: `node test/resume-recovery.test.js`.
TV playback verification is still required; automated tests simulate visibility
and media state and do not emulate Samsung's media engine.
