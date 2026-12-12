const fs = require('fs');
const neu = fs.readFileSync('Project DOLLs/js/rpg_windows.js', 'utf8');
const bak = fs.readFileSync('Project DOLLs/js/rpg_windows.js.bak', 'utf8');

console.log('no prototype scaffolding:', !/^\w+\.prototype\s*=|\.prototype\.constructor\s*=/m.test(neu));
console.log('no function Window_:', !/^function Window_/m.test(neu));

const statics = ['_iconWidth', '_iconHeight', '_faceWidth', '_faceHeight', 'LATIN1', 'LATIN2', 'RUSSIA', 'JAPAN1', 'JAPAN2', 'JAPAN3', '_lastCommandSymbol', 'lastTopRow', 'lastIndex', 'initCommandPosition'];
console.log('statics preserved:', statics.every(s => neu.includes(s)));

const bakCount = (bak.match(/^function Window_\w+\(\)/gm) || []).length;
const neuCount = (neu.match(/^class Window_\w+ /gm) || []).length;
console.log('classes:', bakCount, '->', neuCount, bakCount === neuCount ? 'MATCH' : 'MISMATCH');

// method-name comparison per class: extract from bak (proto names) and neu (class methods)
const bakClasses = {};
let cur = null;
for (const line of bak.split('\n')) {
  let m = line.match(/^function (Window_\w+)\(\)/);
  if (m) { cur = m[1]; bakClasses[cur] = new Set(); continue; }
  m = line.match(/^(\w+)\.prototype\.(\w+) = function/);
  if (m && m[1] === cur) bakClasses[cur].add(m[2]);
  m = line.match(/^(\w+)\.(\w+) = function/);
  if (m && m[1] === cur) bakClasses[cur].add(m[2]);
}
const neuClasses = {};
cur = null;
for (const line of neu.split('\n')) {
  let m = line.match(/^class (Window_\w+) extends/);
  if (m) { cur = m[1]; neuClasses[cur] = new Set(); continue; }
  m = line.match(/^    (\w+)\(/);
  if (m && cur && m[1] !== 'constructor') neuClasses[cur].add(m[1]);
  m = line.match(/^    static (\w+)/);
  if (m && cur) neuClasses[cur].add(m[1]);
}
let missing = 0;
for (const name of Object.keys(bakClasses)) {
  const before = bakClasses[name], after = neuClasses[name] || new Set();
  for (const meth of before) {
    if (!after.has(meth)) { console.log('MISSING', name + '.' + meth); missing++; }
  }
}
console.log(missing === 0 ? 'ALL METHODS CONVERTED' : missing + ' methods missing');
