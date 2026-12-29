/* Tizen 4: recreate the YouTube page after backgrounding instead of reusing
 * the broken media pipeline. Preserve a same-route playback position only.
 * Does not suppress visibility events or allow background playback. */
(function () {
  'use strict';
  if (window.__ttResumeRecovery) return;
  window.__ttResumeRecovery = true;
  var recent = null, restoring = false;
  var key = 'tt.resume.v1', reloadKey = 'tt.resume.lastReload', lastReload = 0, hiddenAt = null, saved = null, timer = null;
  try { lastReload = Number(sessionStorage.getItem(reloadKey)) || 0; } catch (e) {}
  function route() { return location.pathname + location.search + location.hash; }
  function store(value) { try { sessionStorage.setItem(key, JSON.stringify(value)); } catch (e) {} }
  function read() { try { return JSON.parse(sessionStorage.getItem(key)); } catch (e) { return null; } }
  function clear() { try { sessionStorage.removeItem(key); } catch (e) {} }
  function snapshot() {
    var v = document.querySelector('video');
    return { route: route(), at: Date.now(), position: v && isFinite(v.currentTime) ? v.currentTime : 0,
      duration: v && v.duration, paused: !v || v.paused, restorable: !!(v && isFinite(v.duration) && v.duration > 0) };
  }
  function visible() {
    return !document.hidden && document.visibilityState !== 'hidden';
  }
  function remember() {
    if (!visible() || restoring) return;
    var state = snapshot();
    if (state.restorable) recent = state;
  }
  remember();
  setInterval(remember, 1000);
  function changed() {
    if (!visible()) {
      if (hiddenAt === null) { hiddenAt = Date.now(); saved = snapshot();
        if (recent && recent.route === saved.route && Date.now() - recent.at < 5000 &&
            (!saved.restorable || (saved.position === 0 && recent.position > 1))) saved = recent; }
      if (timer !== null) { clearTimeout(timer); timer = null; }
      return;
    }
    if (hiddenAt === null || timer !== null) return;
    // Allow brief focus changes; a sustained background transition is the bug.
    if (Date.now() - hiddenAt < 500) { hiddenAt = null; saved = null; return; }
    timer = setTimeout(function () {
      timer = null;
      if (!visible()) return;
      // A stale event immediately after navigation must not cause a reload loop.
      if (lastReload && Date.now() - lastReload < 5000) { hiddenAt = null; return; }
      var state = saved || snapshot();
      if (state.route !== route()) state = snapshot();
      state.at = Date.now();
      store(state);
      lastReload = Date.now();
      try { sessionStorage.setItem(reloadKey, String(lastReload)); } catch (e) {}
      hiddenAt = null;
      location.reload();
    }, 100);
  }
  if (window.addEventListener) window.addEventListener('visibilitychange', changed, true);
  document.addEventListener('visibilitychange', changed, true);
  var pending = read();
  if (!pending) return;
  if (Date.now() - pending.at > 120000 || !pending.restorable) { clear(); return; }
  restoring = true;
  var attempts = 0, stable = 0;
  function done() { restoring = false; clear(); clearInterval(restore); }
  var restore = setInterval(function () {
    if (++attempts > 120) { done(); return; }
    if (!visible() || pending.route !== route()) return;
    var v = document.querySelector('video');
    if (!v || v.readyState < 1 || !isFinite(v.duration) || v.duration <= 0) return;
    // Avoid applying the main video's position to a short preroll.
    if (pending.duration && Math.abs(v.duration - pending.duration) > 3) return;
    var target = Math.min(pending.position, Math.max(0, v.duration - 1));
    if (Math.abs(v.currentTime - target) < 3) {
      if (pending.paused) v.pause();
      if (++stable >= 3) done();
      return;
    }
    stable = 0;
    try {
      // Tizen's seekable range may be empty even when YouTube can seek.
      // Prefer YouTube's player API; retry until playback confirms the seek.
      var player = document.querySelector('.html5-video-player');
      if (player && typeof player.seekTo === 'function') player.seekTo(target, true);
      else v.currentTime = target;
      if (pending.paused) v.pause();
    } catch (e) {}
  }, 500);
})();
