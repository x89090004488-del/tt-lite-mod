const vm = require('vm'), fs = require('fs'), assert = require('assert');
const code = fs.readFileSync(require('path').join(__dirname, '../src/resume-recovery.js'), 'utf8');
function env(storage = {}, elapsed = 10000) {
  let now = elapsed, listeners = {}, timeouts = [], intervals = [], reloads = 0;
  const video = {currentTime: 123, duration: 600, paused: false, readyState: 1, seekable: {length: 1, start: () => 0, end: () => 600}, pause() { this.paused = true; }};
  const document = {hidden: false, visibilityState: 'visible', querySelector: selector => selector === 'video' ? video : null, addEventListener: (k, fn) => {listeners[k] = fn;}};
  const location = {pathname: '/tv', search: '', hash: '#/watch?v=test', reload: () => reloads++};
  const context = {window: {}, document, location, sessionStorage: {getItem: k => storage[k] || null, setItem: (k,v) => storage[k] = v, removeItem: k => delete storage[k]}, Date: {now: () => now}, setTimeout: fn => (timeouts.push(fn), timeouts.length), clearTimeout: id => timeouts[id - 1] = null, setInterval: fn => (intervals.push(fn), intervals.length), clearInterval: id => intervals[id - 1] = null, isFinite, JSON, Math, Number, String};
  vm.runInNewContext(code, context);
  return {storage, video, document, location, context, get reloads() {return reloads;}, visibility(hidden, delta) {now += delta; document.hidden = hidden; document.visibilityState = hidden ? 'hidden' : 'visible'; listeners.visibilitychange();}, flush() {const q=timeouts; timeouts=[]; q.forEach(fn => fn && fn());}, tick() {intervals.slice().forEach(fn => fn && fn());}};
}
let e = env(); e.visibility(false, 0); e.flush(); assert.equal(e.reloads, 0);
e.visibility(true, 0); e.flush(); assert.equal(e.reloads, 0); e.visibility(false, 2000); e.flush(); assert.equal(e.reloads, 1);
let next = env(e.storage, 13000); next.video.currentTime = 0; next.tick(); assert.equal(next.video.currentTime, 123);
next.visibility(true, 0); next.visibility(false, 1000); next.flush(); assert.equal(next.reloads, 0, 'reload loop prevented');
e = env(); e.visibility(true, 0); e.visibility(false, 100); e.flush(); assert.equal(e.reloads, 0, 'brief focus change ignored');
e = env(); e.visibility(true, 0); e.visibility(false, 1000); e.visibility(true, 0); e.flush(); assert.equal(e.reloads, 0, 'no reload in background');
e = env(); e.video.paused = true; e.visibility(true, 0); e.visibility(false, 1000); e.flush(); next = env(e.storage, 15000); next.tick(); assert.equal(next.video.paused, true);
console.log('PASS: visibility recovery, position restore, pause, reload-loop guard, brief focus, background cancellation');

function pendingVideo() {
  const a = env(); a.visibility(true, 0); a.visibility(false, 1000); a.flush();
  return a.storage;
}
let st = pendingVideo(); next = env(st, 15000); next.video.currentTime = 0;
next.video.seekable.length = 0; next.tick(); assert.equal(next.video.currentTime, 123, 'empty seekable does not block seek');
next.video.currentTime = 0; next.tick(); assert.equal(next.video.currentTime, 123, 'retry when YouTube resets the first seek');
next.tick(); next.tick(); next.tick(); assert.equal(st['tt.resume.v1'], undefined, 'clear only after confirmed position');
e = env(); e.video.currentTime = 0; e.visibility(true, 0); e.visibility(false, 1000); e.flush();
assert.equal(JSON.parse(e.storage['tt.resume.v1']).position, 123, 'use sample captured before media teardown');
st = pendingVideo(); next = env(st, 15000); next.video.currentTime = 0; next.location.hash = '#/loading'; next.tick();
assert.equal(next.video.currentTime, 0); next.location.hash = '#/watch?v=test'; next.tick(); assert.equal(next.video.currentTime, 123, 'wait for route after page bootstrap');
st = pendingVideo(); next = env(st, 15000); next.video.currentTime = 0; next.video.duration = 30; next.tick(); assert.equal(next.video.currentTime, 0, 'do not seek short preroll');
next.video.duration = 600;
let apiCalls = 0; const player = {seekTo(t) { apiCalls++; next.video.currentTime = t; }};
next.document.querySelector = s => s === 'video' ? next.video : player;
next.tick(); assert.equal(apiCalls, 1, 'use YouTube player API'); assert.equal(next.video.currentTime, 123);
console.log('PASS: teardown before hide, empty seekable, reset seek, confirmed restoration, delayed route, preroll, YouTube seek API');
