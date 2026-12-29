/* Tizen 4: recreate the YouTube page after backgrounding instead of reusing
 * the broken media pipeline. Preserve a same-route playback position only.
 * Does not suppress visibility events or allow background playback. */
(function () {
  'use strict';
  if (window.__ttResumeRecovery) return;
  window.__ttResumeRecovery = true;
  var key = 'tt.resume.v1', reloadKey = 'tt.resume.lastReload', lastReload = 0, hiddenAt = null, saved = null, timer = null;
  try { lastReload = Number(sessionStorage.getItem(reloadKey)) || 0; } catch (e) {}
  function route() { return location.pathname + location.search + location.hash; }
  function store(value) { try { sessionStorage.setItem(key, JSON.stringify(value)); } catch (e) {} }
  function read() { try { return JSON.parse(sessionStorage.getItem(key)); } catch (e) { return null; } }
  function clear() { try { sessionStorage.removeItem(key); } catch (e) {} }
  function snapshot() {
    var v = document.querySelector('video');
    return { route: route(), at: Date.now(), position: v && isFinite(v.currentTime) ? v.currentTime : 0,
      paused: !v || v.paused, restorable: !!(v && isFinite(v.duration) && v.duration > 0) };
  }
  function visible() {
    return !document.hidden && document.visibilityState !== 'hidden';
  }
  function changed() {
    if (!visible()) {
      if (hiddenAt === null) { hiddenAt = Date.now(); saved = snapshot(); }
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
  document.addEventListener('visibilitychange', changed, true);
  var pending = read();
  if (!pending) return;
  clear();
  if (pending.route !== route() || Date.now() - pending.at > 120000 || !pending.restorable) return;
  var attempts = 0;
  var restore = setInterval(function () {
    var v = document.querySelector('video');
    if (pending.route !== route() || ++attempts > 120) { clearInterval(restore); return; }
    if (!v || v.readyState < 1 || !isFinite(v.duration) || v.duration <= 0) return;
    // Seeking is only safe once the media exposes the requested range.
    var target = Math.min(pending.position, Math.max(0, v.duration - 1)), ready = false;
    for (var i = 0; i < v.seekable.length; i++) {
      if (target >= v.seekable.start(i) && target <= v.seekable.end(i)) ready = true;
    }
    if (!ready && target > 0) return;
    try {
      v.currentTime = target;
      if (pending.paused) v.pause();
      clearInterval(restore);
    } catch (e) {}
  }, 500);
})();
