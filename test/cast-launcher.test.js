const fs = require('fs'), vm = require('vm'), assert = require('assert');
const source = fs.readFileSync(require('path').join(__dirname, '../src/cast-launcher.js'), 'utf8');
async function test(running, fail) {
  let control, target, events, success = false, error = false;
  const tizen = {application: {
    getAppInfo: () => ({packageId:'xvvl3S1bvH'}),
    getAppsContext: (ok, bad) => fail ? bad(new Error('unavailable')) : ok(running ? [{appId:'xvvl3S1bvH.TizenBrewStandalone'}] : []),
    launchAppControl: (c, a, ok) => {control=c;target=a;ok();}
  }, ApplicationControlData: function(k,v) {this.key=k;this.value=v;}, ApplicationControl: function(op,u,m,cat,data) {this.data=data;}};
  const ctx = {tizen, Promise, require: () => ({networkInterfaces: () => ({eth0:[{family:'IPv4',internal:false,address:'192.168.50.180'}]})})};
  vm.runInNewContext(source,ctx);
  ctx.tbSend = e => {events=e;return Promise.resolve();};
  const payload = 'pairingCode=a%3Db&v=abcdefghijk&mdx-launch-data=test%26x';
  ctx.ttCastLaunch(payload, () => success=true, () => error=true);
  await Promise.resolve();
  if (fail) {assert(error);assert(!success);return;}
  assert(success);
  if (running) {
    assert.equal(events[0].payload.package, 'gh/x89090004488-del/tt-lite-mod');
    assert.equal(events[0].payload.args,payload);assert.equal(events[1].type,3);
    assert.equal(events[1].payload.tvIP,'192.168.50.180');
  } else {
    assert.equal(target,'xvvl3S1bvH.TizenBrewStandalone');
    const spec=JSON.parse(control.data[0].value[0]);
    assert.equal(spec.moduleName,'x89090004488-del/tt-lite-mod');assert.equal(spec.moduleType,'gh');assert.equal(spec.args,payload);
  }
}
(async () => {await test(false,false);await test(true,false);await test(false,true);console.log('PASS: cold cast, warm cast, unmodified pairing payload, launch failure');})().catch(e=>{console.error(e);process.exit(1);});
