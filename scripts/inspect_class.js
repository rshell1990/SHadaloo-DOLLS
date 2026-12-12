const fs = require('fs');
const c = fs.readFileSync('Project DOLLs/js/rpg_windows.js', 'utf8').split('\n');
const start = c.findIndex(l => /^class Window_Base /.test(l));
let depth = 0;
let end = -1;
for (let i = start; i < c.length; i++) {
  for (const ch of c[i]) { if (ch === '{') depth++; else if (ch === '}') depth--; }
  if (depth === 0) { end = i; break; }
}
console.log('Window_Base spans lines', start + 1, 'to', end + 1);
console.log(c.slice(end - 3, end + 2).map((l, idx) => (end - 3 + idx + 1) + ': ' + l).join('\n'));
