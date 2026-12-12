/* Smoke test: evaluate rpg_windows.js in a VM with stubbed MV globals and
 * instantiate a few windows to verify the ES6 class wiring works. */
const fs = require('fs');
const vm = require('vm');

function FakeWindow() {
  this.children = [];
  this.x = 0; this.y = 0; this.width = 0; this.height = 0;
}
FakeWindow.prototype.initialize = function () { };
FakeWindow.prototype.update = function () { };
FakeWindow.prototype.move = function (x, y, w, h) { this.x = x; this.y = y; this.width = w; this.height = h; };
FakeWindow.prototype.addChildToBack = function (c) { this.children.unshift(c); };
FakeWindow.prototype.addChild = function (c) { this.children.push(c); };
FakeWindow.prototype.isOpen = function () { return this.openness === 255; };
FakeWindow.prototype.isClosed = function () { return this.openness === 0; };
FakeWindow.prototype.setCursorRect = function () { };
FakeWindow.prototype.setTone = function () { };
FakeWindow.prototype.setFrame = function () { };
// MV adds Number.prototype.clamp
Number.prototype.clamp = function (min, max) { return Math.min(Math.max(this, min), max); };

function FakeBitmap(w, h) { this.width = w; this.height = h; this.fontSize = 28; this.fontFace = ''; this.textColor = ''; this.paintOpacity = 255; }
FakeBitmap.prototype.drawText = function () { };
FakeBitmap.prototype.measureTextWidth = function () { return 10; };
FakeBitmap.prototype.clearRect = function () { };
FakeBitmap.prototype.clear = function () { };
FakeBitmap.prototype.fillRect = function () { };
FakeBitmap.prototype.gradientFillRect = function () { };
FakeBitmap.prototype.blt = function () { };
FakeBitmap.prototype.resize = function (w, h) { this.width = w; this.height = h; };
FakeBitmap.prototype.getPixel = function () { return '#ffffff'; };

const globals = {
  Window: FakeWindow,
  Bitmap: FakeBitmap,
  Rectangle: function () { },
  Sprite: function () { this.bitmap = null; this.visible = true; this.opacity = 255; },
  Sprite_Button: function () { this.visible = false; },
  ImageManager: {
    loadSystem: () => new FakeBitmap(1, 1),
    loadFace: () => new FakeBitmap(1, 1),
    loadCharacter: () => ({ width: 288, height: 192 }),
    isBigCharacter: () => false,
    reserveFace: () => new FakeBitmap(1, 1),
    releaseReservation: () => { },
  },
  Utils: { generateRuntimeId: () => 'id1' },
  Graphics: { boxWidth: 816, boxHeight: 624 },
  TextManager: new Proxy({}, { get: (t, k) => (k.endsWith('A') ? 'A' : k) }),
  $gameSystem: { isChinese: () => false, isKorean: () => false, isJapanese: () => false, isRussian: () => false, windowTone: () => [0, 0, 0] },
  $gameParty: { members: () => [], size: () => 0, gold: () => 0, exists: () => false, battleMembers: () => [], allItems: () => [], canUse: () => false, numItems: () => 0 },
  $gameActors: { actor: () => null },
  $gameVariables: { value: () => 0 },
  $gameMessage: { hasText: () => false, scrollMode: () => false, choices: () => [], positionType: () => 2, background: () => 0, faceName: () => '', faceIndex: () => 0 },
  $dataSystem: { menuCommands: null, equipTypes: [], weaponTypes: [], armorTypes: [], switches: [], variables: [] },
  $dataSkills: [], $dataItems: [], $dataWeapons: [], $dataArmors: [], $dataAnimations: [],
  $gameTroop: { select: () => { }, aliveMembers: () => [] },
  $gameSwitches: { value: () => false, setValue: () => { } },
  Input: { isRepeated: () => false, isTriggered: () => false, isPressed: () => false, isLongPressed: () => false, update: () => { } },
  TouchInput: { wheelY: 0, isTriggered: () => false, isCancelled: () => false, isPressed: () => false, isLongPressed: () => false, update: () => { }, date: 0 },
  SoundManager: { playCursor: () => { }, playOk: () => { }, playCancel: () => { }, playBuzzer: () => { }, playEnemyAttack: () => { } },
  BattleManager: { canEscape: () => false, actor: () => null, inputtingAction: () => null },
  DataManager: { isItem: i => i && !!i.itypeId, isWeapon: i => i && !!i.wtypeId, isArmor: i => i && !!i.atypeId, isSkill: i => i && !!i.stypeId, maxSavefiles: () => 20, isThisGameFile: () => false, loadSavefileInfo: () => null, isEventTest: () => false, isAnySavefileExists: () => false },
  JsonEx: { makeDeepCopy: x => x },
  Game_Action: function () { },
  ConfigManager: {},
  console,
};
// Sprite_Button needs prototype methods
globals.Sprite_Button.prototype.setColdFrame = function () { };
globals.Sprite_Button.prototype.setHotFrame = function () { };
globals.Sprite_Button.prototype.setClickHandler = function () { };
globals.Game_Action.prototype.setItemObject = function () { };
globals.Game_Action.prototype.isForUser = function () { return true; };
globals.Game_Action.prototype.isForAll = function () { return false; };

const src = fs.readFileSync('Project DOLLs/js/rpg_windows.js', 'utf8');
const ctx = vm.createContext(globals);
// patch Number.prototype.clamp inside the VM's own realm (it has a separate Number)
vm.runInContext('Number.prototype.clamp = function (min, max) { return Math.min(Math.max(this, min), max); };', ctx);
vm.runInContext(src + `
globalThis.__results = {};
function check(name, fn) { try { fn(); __results[name] = 'OK'; } catch (e) { __results[name] = 'FAIL: ' + e.message; } }

check('Window_Base instantiation', () => { const w = new Window_Base(0,0,100,100); if (!(w instanceof Window_Base)) throw new Error('not instance'); });
check('Window_Selectable extends', () => { const w = new Window_Selectable(0,0,100,100); if (!(w instanceof Window_Base)) throw new Error('parent chain broken'); });
check('Window_Command list built', () => { class T extends Window_Command { makeCommandList() { this.addCommand('A','a'); } } const t = new T(0,0); if (t.maxItems() !== 1) throw new Error('list empty'); });
check('Window_HorzCommand cols', () => { if (Window_HorzCommand.prototype.maxCols() !== 4) throw new Error('wrong cols'); });
check('Window_NameInput tables', () => { if (Window_NameInput.LATIN1.length !== 90) throw new Error('table size ' + Window_NameInput.LATIN1.length); });
check('Window_Base statics', () => { if (Window_Base._iconWidth !== 32) throw new Error('bad static'); });
check('Window_Selectable itemRect', () => { const w = new Window_Selectable(0,0,100,100); const r = w.itemRect(0); if (!r) throw new Error('no rect'); });
check('super.initialize called via constructor', () => { const w = new Window_Base(5,6,100,100); if (w.x !== 5 || w.width !== 100) throw new Error('initialize not applied'); });
check('deep inheritance Window_MenuActor', () => { const w = new Window_MenuActor(); if (!(w instanceof Window_MenuStatus && w instanceof Window_Selectable && w instanceof Window_Base)) throw new Error('chain broken'); });
check('Window_Message subwindows', () => { const w = new Window_Message(); if (!w._goldWindow || !w._choiceWindow) throw new Error('missing subwindows'); });
`, ctx);

for (const [k, v] of Object.entries(ctx.__results)) {
  console.log(v.startsWith('OK') ? v.padEnd(4) : 'FAIL', k, v.startsWith('OK') ? '' : v);
}
