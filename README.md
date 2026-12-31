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

## 1.15.8: reliable position restoration

Sample the position while visible so teardown cannot erase the last sample.
Wait through temporary bootstrap routes and match media duration before seeking.
Prefer YouTube's seekTo API, support empty HTML seekable ranges, and retain the
pending position until three consecutive checks confirm it. Retry a seek that
YouTube resets. Tests cover these cases; physical-TV confirmation is pending.

## 1.15.9: cast to the installed GitHub module

The DIAL receiver incorrectly launched the removed npm/@foxreis/tizentube module.
It now targets gh/x89090004488-del/tt-lite-mod. If TizenBrew is already running,
send its app-control payload and relaunch-in-debug events through its local
control socket, preserving the phone's launch payload. Cold launches use normal
Tizen app control. Do not log pairing payloads. Service changes require a full
TV restart. Tested with mocked cold/warm Tizen launch paths; phone casting on
the actual TV remains to be verified.
