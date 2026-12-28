const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const root=path.resolve(__dirname,"..");
const source=readFileSync(path.join(root,'device-gate.js'),'utf8');
function api(extra={}){const scope={URL,...extra};vm.runInNewContext(source,scope);return scope.PuzzleDeviceGate;}
const desktop={userAgent:'Mozilla/5.0 (Macintosh; Intel Mac OS X) Safari',platform:'MacIntel',width:1440,height:900,touchPoints:0,coarse:false};
test('phones are blocked in either orientation; tablets and computers remain allowed',()=>{
 const gate=api();
 const cases=[
  [{...desktop,userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS) Mobile Safari',width:390,height:844,touchPoints:5,coarse:true},true],
  [{...desktop,userAgent:'Mozilla/5.0 (Linux; Android 15; Pixel) Mobile Chrome',platform:'Linux arm',width:412,height:915,touchPoints:5,coarse:true},true],
  [{...desktop,width:390,height:844,touchPoints:5,coarse:true},true],
  [{...desktop,userAgent:'Mozilla/5.0 (iPad; CPU OS) Safari',width:768,height:1024,touchPoints:5,coarse:true},false],
  [{...desktop,width:820,height:1180,touchPoints:5,coarse:true},false],
  [{...desktop,width:744,height:1133,touchPoints:5,coarse:true},false],
  [{...desktop,userAgent:'Mozilla/5.0 (Windows NT 10.0) Chrome',platform:'Win32',width:1366,height:768,touchPoints:10,coarse:true},false],
  [{...desktop,userAgent:'Mozilla/5.0 (Linux; Android 15; Tablet) Chrome',platform:'Linux arm',width:800,height:1280,touchPoints:5,coarse:true},false],
  [{...desktop,width:390,height:844},false],
  [{...desktop,mobile:true},true]
 ];
 for(const [device,expected] of cases){assert.equal(gate.isPhone(device),expected,JSON.stringify(device));assert.equal(gate.isPhone({...device,width:device.height,height:device.width}),expected,'rotation must not bypass gate');}
});
test('entry routing preserves the existing repository URL, query, and fragment',()=>{
 const gate=api();
 assert.equal(gate.destination('https://example.test/Rune-Match/?clue=one#runes',true),'https://example.test/Rune-Match/play.html?clue=one#runes');
 assert.equal(gate.destination('https://example.test/Rune-Match/play.html?clue=one#runes',false),'https://example.test/Rune-Match/?clue=one#runes');
 assert.equal(gate.destination('https://example.test/dragon-dungeon/?preview=audit',true),'https://example.test/dragon-dungeon/play.html?preview=audit');
});
test('phone entry never routes to the game; directly opened play links return to instructions',()=>{
 const routes=[],listeners=[];
 const gate=api({navigator:{userAgent:'iPhone Mobile',platform:'iPhone',maxTouchPoints:5},screen:{width:390,height:844},matchMedia:()=>({matches:true}),location:{href:'https://example.test/puzzle/play.html?x=1',replace:url=>routes.push(url)},document:{readyState:'loading',addEventListener:(event,fn)=>listeners.push(event)}});
 gate.boot('landing');assert.equal(routes.length,0);assert.deepEqual(listeners,['DOMContentLoaded']);
 gate.boot('game');assert.deepEqual(routes,['https://example.test/puzzle/?x=1']);
});
test('iPad entry continues to the game without changing saved browser data',()=>{
 const routes=[];const gate=api({navigator:{userAgent:desktop.userAgent,platform:'MacIntel',maxTouchPoints:5},screen:{width:820,height:1180},matchMedia:()=>({matches:true}),location:{href:'https://example.test/puzzle/?x=1',replace:url=>routes.push(url)}});
 gate.boot('landing');assert.deepEqual(routes,['https://example.test/puzzle/play.html?x=1']);
 gate.boot('game');assert.equal(routes.length,1);
 assert.doesNotMatch(source,/localStorage|sessionStorage|fetch\s*\(|new Audio|new Image/);
});
test('QR landing page contains only entry instructions, not game assets or startup code',()=>{
 const html=readFileSync(path.join(root,'index.html'),'utf8');
 assert.doesNotMatch(html,/<(?:img|audio|video|link)\b/i);
 assert.doesNotMatch(html,/url\s*\(/i);
 assert.equal((html.match(/<script\b/g)||[]).length,1);
 assert.match(html,/data-entry="landing"/);assert.match(html,/AirDrop/);assert.match(html,/Copy Link/);
 const play=readFileSync(path.join(root,'play.html'),'utf8');assert.match(play,/data-entry="game"/);
 assert.ok(play.indexOf('data-entry="game"')<play.search(/<(?:link|img|audio)\b/i));
});
