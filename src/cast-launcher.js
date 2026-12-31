// DIAL launch bridge for our GitHub module, including a running TizenBrew.
function ttCastLaunch(data, success, failure) {
  var name = 'x89090004488-del/tt-lite-mod';
  var appId = tizen.application.getAppInfo().packageId + '.TizenBrewStandalone';
  tizen.application.getAppsContext(function (contexts) {
    var warm = contexts.some(function (c) { return c.appId === appId; });
    if (warm) {
      tbSend([{type: 0, payload: {package: 'gh/' + name, args: data}},
              {type: 3, payload: {tvIP: tvIp()}}]).then(success, failure);
    } else {
      var module = new tizen.ApplicationControlData('module', [JSON.stringify({
        moduleName: name, moduleType: 'gh', args: data
      })]);
      var control = new tizen.ApplicationControl('http://tizen.org/appcontrol/operation/view', null, null, null, [module]);
      tizen.application.launchAppControl(control, appId, success, failure);
    }
  }, failure);
}
  function wsFrame(text, opcode) {  // client frames are masked; new Buffer: Buffer.from is broken on Node 4.4.3
    var crypto = require('crypto');
    var p = new Buffer(text, 'utf8'), n = p.length, hl = n < 126 ? 2 : 4, h = new Buffer(hl + 4), m = crypto.randomBytes(4);
    h[0] = 0x80 | opcode;
    if (n < 126) h[1] = 0x80 | n; else { h[1] = 0x80 | 126; h.writeUInt16BE(n, 2); }
    m.copy(h, hl);
    for (var i = 0; i < n; i++) p[i] ^= m[i & 3];
    return Buffer.concat([h, p]);
  }

  function tbSend(events) {
    return new Promise(function (resolve, reject) {
      var net = require('net'), crypto = require('crypto');
      var sock = net.connect(8081, '127.0.0.1'), head = '', upgraded = false, done = false;
      var timer = setTimeout(function () { finish(new Error('TizenBrew не отвечает')); }, 5000);
      function finish(err) {
        if (done) return;
        done = true;
        clearTimeout(timer);
        try { sock.end(); } catch (e) { /* closed */ }
        if (err) reject(err); else resolve();
      }
      sock.on('connect', function () {
        sock.write('GET / HTTP/1.1\r\nHost: 127.0.0.1:8081\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n' +
          'Sec-WebSocket-Key: ' + crypto.randomBytes(16).toString('base64') + '\r\nSec-WebSocket-Version: 13\r\n\r\n');
      });
      sock.on('data', function (d) {
        if (upgraded) return;  // TizenBrew's answers are not needed
        head += d.toString('binary');
        if (head.indexOf('\r\n\r\n') === -1) return;
        if (!/^HTTP\/1\.1 101/.test(head)) return finish(new Error('TizenBrew отказал'));
        upgraded = true;
        events.forEach(function (e) { sock.write(wsFrame(JSON.stringify(e), 1)); });
        setTimeout(function () { sock.write(wsFrame('', 8)); finish(); }, 400);
      });
      sock.on('error', function (e) { finish(e); });
    });
  }

  function tvIp() {
    var ifs = require('os').networkInterfaces();
    for (var k in ifs) {
      for (var i = 0; i < ifs[k].length; i++) {
        if (ifs[k][i].family === 'IPv4' && !ifs[k][i].internal) return ifs[k][i].address;
      }
    }
    return '127.0.0.1';
  }

