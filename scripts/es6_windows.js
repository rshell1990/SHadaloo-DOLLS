/* Converts RPG Maker MV prototype-style classes in Project DOLLs/js/rpg_windows.js
 * to ES6 classes, preserving static properties and Window_Base's special
 * constructor call pattern (Window is a plain function, not a class). */
const fs = require('fs');
const path = require('path');

const SRC = path.join(__dirname, '..', 'Project DOLLs', 'js', 'rpg_windows.js');
const DST = path.join(__dirname, '..', 'Project DOLLs', 'js', 'rpg_windows.js');

const src = fs.readFileSync(SRC, 'utf8');
const lines = src.replace(/\r\n/g, '\n').split('\n');

// 1. Collect class definitions: name, parent, and the line range each spans.
const classes = [];
for (let i = 0; i < lines.length; i++) {
  const m = lines[i].match(/^function (Window_\w+)\(\) \{/);
  if (m) {
    const name = m[1];
    // find the constructor body: function Window_X() { this.initialize.apply(this, arguments); }
    // possibly with a comment between the ctor line and proto chain lines.
    const protoLine = lines.findIndex((l, idx) => idx >= i && l.match(/^(\w+)\.prototype = Object\.create\((\w+)\.prototype\);$/));
    // simpler: search next 15 lines
    let parent = null;
    for (let j = i + 1; j < Math.min(i + 20, lines.length); j++) {
      const pm = lines[j].match(/^(\w+)\.prototype = Object\.create\((\w+)\.prototype\);$/);
      if (pm && pm[1] === name) { parent = pm[2]; break; }
      if (/^function Window_/.test(lines[j]) || /-----/.test(lines[j]) && j > i + 3) break;
    }
    classes.push({ name, parent, ctorLine: i });
  }
}

// Determine end of each class = start of next class or EOF. Also find member
// blocks: every line matching /^(\w+)\.prototype\.(\w+) = function/ or static assignments.
const memberRe = /^(\w+)\.prototype\.(\w+) = (function|)/;

const headerEnds = [];
for (const c of classes) {
  // class spans until next class's preceding comment block (----- line) or EOF
  headerEnds.push(c);
}

const classEnd = (idx) => {
  const next = classes[idx + 1];
  if (!next) return lines.length;
  // find the header comment start above next class's function line
  let start = next.ctorLine;
  // walk back over the header comment block (lines like 'function ...' preceded by
  // '//' header, plus an optional '//-----------------------------------------------------------------------------')
  let j = start - 1;
  while (j >= 0 && lines[j].trim() === '') j--;
  // header block: consecutive // lines ending with a 74-dash comment
  let k = j;
  while (k >= 0 && lines[k].startsWith('//')) k--;
  // keep the separator dash line with the *next* class
  if (k + 1 <= j && /^\/\/\-{10,}/.test(lines[j])) start = j; // dash line belongs to next
  else if (k + 1 < start && /^\/\/\-{10,}/.test(lines[k + 1])) start = k + 1;
  return start;
};

// 2. Build rewritten output.
const out = [];
let pos = 0;
for (let ci = 0; ci < classes.length; ci++) {
  const c = classes[ci];
  const end = classEnd(ci);
  const chunk = lines.slice(c.ctorLine, end);
  const memberIdx = {}; // map member name -> original chunk index
  // locate header comment start within chunk (first line is ctor fn)
  // emit everything before the ctor function's comment block from src unchanged? No:
  // The comment block before ctorLine is already emitted in previous iteration.
  // So chunk starts at ctor function.
  // Build the class declaration.
  const inherits = c.parent || (c.name === 'Window_Base' ? 'Window' : 'Window_Base');
  const head = [];
  head.push(`class ${c.name} extends ${inherits} {`);
  // constructor: replace the apply pattern.
  // Original body may be:
  //   function X() { this.initialize.apply(this, arguments); }  (single line)
  // or multi-line. Find lines.
  // We'll reconstruct ctor as: constructor(...args) { super(...args); } for base,
  // but Window_Base's initialize calls Window.prototype.initialize — Window is NOT a class.
  // Strategy for all classes: constructor(...args) { super(...args); } plus the
  // original initialize body renamed? RPG Maker MV's MZ does exactly this:
  //   class Window_Base extends Window { constructor(...args) { super(...args); this.initialize(...args); } }
  // That keeps initialize() as a normal method and plugins that call initialize() still work.
  head.push('    constructor(...args) {');
  head.push('        super(...args);');
  head.push('        this.initialize(...args);');
  head.push('    }');
  // body of constructor() originally contained apply only; skip to next member.

  // Walk chunk members.
  let statics = [];
  const methods = [];
  let i = 0;
  // skip original ctor function lines: function X() { ... } — ends at line with '}' at col 0 or the single-line form
  if (chunk[0].includes('}')) {
    // single line: function Window_X() { this.initialize.apply(this, arguments); }
    i = 1;
  } else {
    i = chunk.findIndex((l, idx) => idx > 0 && l.trim().replace(/\r$/, '') === '}') + 1;
  }
  // Skip the proto chain line (e.g. `Window_Base.prototype = Object.create(...);`)
  // and the constructor back-reference (`Window_Base.prototype.constructor = ...;`).
  // These are not class members — extends handles the chain and the ctor link is automatic.
  const norm = (l) => l.replace(/\r$/, '');
  const isProtoChain = (l) => norm(l).startsWith(c.name + '.prototype = ');
  const isCtorRef = (l) => norm(l).startsWith(c.name + '.prototype.constructor');
  while (i < chunk.length && (isProtoChain(chunk[i]) || isCtorRef(chunk[i]) || chunk[i].trim() === '')) i++;
  // Skip the original initialize method (we keep it as-is below though!)
  // Actually keep initialize as a method; just drop its "prototype" wrapper.
  let pendingComment = [];
  for (; i < chunk.length; i++) {
    const line = norm(chunk[i]);
    // multi-line function signature continuation (e.g.
    // drawCurrentAndMax = function(current, max, x, y,\n width, color1, color2) {)
    if (/^\w+\.prototype\.\w+ = function\(/.test(line) && !/\{\s*$/.test(line)) {
      // gather until a line ending with '{'
      let sig = line;
      while (!/\{\s*$/.test(sig) && i + 1 < chunk.length) {
        i++;
        sig += ' ' + norm(chunk[i]).trim();
      }
      const sm = sig.match(/^(\w+)\.prototype\.(\w+) = function\(([^)]*)\) \{$/);
      if (sm && sm[1] === c.name) {
        out.push(...head); head.length = 0;
        out.push(`    ${sm[2]}(${sm[3]}) {`);
        // copy body like the normal path
        let depth = 1;
        let j = i + 1;
        for (; j < chunk.length; j++) {
          const l2 = chunk[j];
          for (const ch of l2) { if (ch === '{') depth++; else if (ch === '}') depth--; }
          if (depth <= 0) {
            out.push('    ' + norm(l2).replace(/^ {4}/, '').replace(/\};\s*$/, '}').trimEnd());
            break;
          } else {
            out.push('    ' + norm(l2).replace(/^ {4}/, ''));
          }
        }
        out.push('');
        i = j;
        continue;
      }
    }
    let m = line.match(/^(\w+)\.prototype\.(\w+) = function(?:\(([^)]*)\) )?\{$/);
    if (m && m[1] === c.name) {
      const indent = '    ';
      for (const cl of pendingComment) { out.push(cl.replace(/^\/\//, '//').trim() === '' ? '' : cl); }
      pendingComment = [];
      out.push(...head); head.length = 0;
      const name = m[2];
      out.push(`${indent}${name}(${m[3] || ''}) {`);
      // copy body until matching close brace at column 0 (4-space style: closing '};')
      let depth = 1;
      let j = i + 1;
      for (; j < chunk.length; j++) {
        const l2 = chunk[j];
        // crude brace count
        for (const ch of l2) { if (ch === '{') depth++; else if (ch === '}') depth--; }
        if (depth <= 0) {
          out.push('    ' + l2.replace(/^ {4}/, '').replace(/\};\s*$/, '}').trimEnd());
          break;
        } else {
          out.push('    ' + l2.replace(/^ {4}/, ''));
        }
      }
      out.push('');
      i = j;
      continue;
    }
    m = line.match(/^(\w+)\.prototype\.(\w+) = ([^;\n]+);\s*$/);
    if (m && m[1] === c.name) {
      // non-function prototype property (rare) — emit as class field
      out.push(...head); head.length = 0;
      out.push(`    ${m[2]} = ${m[3]}`);
      continue;
    }
    m = line.match(new RegExp('^' + c.name + '\\.(\\w+) = function\\(([^)]*)\\) \\{$'));
    if (m) {
      out.push(...head); head.length = 0;
      out.push(`    static ${m[1]}(${m[2]}) {`);
      let depth = 1;
      let j = i + 1;
      for (; j < chunk.length; j++) {
        const l2 = chunk[j];
        for (const ch of l2) { if (ch === '{') depth++; else if (ch === '}') depth--; }
        if (depth <= 0) {
          out.push('    ' + norm(l2).replace(/^ {4}/, '').replace(/\};\s*$/, '}').trimEnd());
          break;
        } else {
          out.push('    ' + norm(l2).replace(/^ {4}/, ''));
        }
      }
      out.push('');
      i = j;
      continue;
    }
    m = line.match(new RegExp('^' + c.name + '\\.(\\w+)\\s+= ([^;\\n]+);\\s*$'));
    if (m) {
      out.push(...head); head.length = 0;
      out.push(`    static ${m[1]} = ${m[2]}`);
      continue;
    }
    m = line.match(new RegExp('^' + c.name + '\\.(\\w+)\\s+=\\s*$'));
    if (m) {
      // multi-line static (Window_NameInput.LATIN1 = [ ... ];)
      out.push(...head); head.length = 0;
      out.push(`    static ${m[1]} =`);
      i++;
      for (; i < chunk.length; i++) {
        out.push('    ' + chunk[i].replace(/^ {8}/, ''));
        if (/;\s*$/.test(chunk[i])) break;
      }
      continue;
    }
    // comment lines / blank lines: buffer to place inside class
    if (line.startsWith('//') || line.trim() === '') {
      pendingComment.push(line.replace(/^\/\/ {0,}/, '//'));
      continue;
    }
    // unknown: emit as-is (safety net)
    out.push(line);
  }
  // trailing header comment lines before next class belong outside class body — drop buffer
  out.pop && (out.length = out.length);
  // close class if we opened it
  if (head.length === 0) {
    out.push('}');
    out.push('');
  } else {
    // class had no members?? shouldn't happen; emit anyway
    out.push(...head);
    out.push('}');
    out.push('');
  }
  // remove duplicate empty header buffer
  pos = end;
}

fs.writeFileSync(DST, out.join('\n'));
console.log('classes:', classes.length, 'lines out:', out.length);
