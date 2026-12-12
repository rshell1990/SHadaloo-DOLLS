/* Targeted VM test: instantiate a few converted classes and exercise methods. */
const vm = require('vm');
const fs = require('fs');

function FakeWindow() { this.x = 0; this.width = 0; this.height = 0; }
FakeWindow.prototype.initialize = function () { };
FakeWindow.prototype.setTone = function () { };
FakeWindow.prototype.move = function (x, y, w, h) { this.x = x; this.y = y; this.width = w; this.height = h; };
FakeWindow.prototype.update = function () { };
FakeWindow.prototype.addChildToBack = function () { };
FakeWindow.prototype.addChild = function () { };
FakeWindow.prototype.setFrame = function () { };
FakeWindow.prototype.setCursorRect = function () { };
FakeWindow.prototype.isOpen = function () { return this.openness === 255; };
FakeWindow.prototype.isClosed = function () { return this.openness === 0; };
// MV runtime patches missing in vanilla Node
String.prototype.contains = function (s) { return this.indexOf(s) >= 0; };
String.prototype.padZero = function (l) { return ('0'.repeat(l) + this).slice(-l); };
class FakeBitmap {
  constructor(w, h) { this.width = w; this.height = h; this.fontSize = 28; this.fontFace = ''; }
  measureTextWidth() { return 10; }
  getPixel() { return '#fff'; }
  drawText() { } clear() { } clearRect() { } fillRect() { } gradientFillRect() { } blt() { } resize() { }
}
const globals = {
  Window: FakeWindow, Bitmap: FakeBitmap, console, Rectangle: function () { },
  Graphics: { boxWidth: 816, boxHeight: 624 },
  ImageManager: { loadSystem: () => new FakeBitmap(1, 1), loadFace: () => new FakeBitmap(1, 1), loadCharacter: () => ({ width: 288, height: 192 }), isBigCharacter: () => false, reserveFace: () => new FakeBitmap(1, 1), releaseReservation: () => { } },
  TextManager: new Proxy({}, { get: (t, k) => (k.endsWith('A') ? 'A' : k) }),
  $gameSystem: { isChinese: () => false, isKorean: () => false, isJapanese: () => false, isRussian: () => false, windowTone: () => [0, 0, 0], isSaveEnabled: () => true, isFormationEnabled: () => false },
  $gameParty: { size: () => 0, members: () => [], exists: () => false, allItems: () => [], canUse: () => false, menuActor: () => null, targetActor: () => null, select: () => { }, numItems: () => 0, gold: () => 0, battleMembers: () => [] },
  $gameActors: { actor: () => null },
  $gameVariables: { value: () => 0, setValue: () => { } },
  DataManager: { isItem: i => i && !!i.itypeId, isWeapon: i => i && !!i.wtypeId, isArmor: i => i && !!i.atypeId, isSkill: i => i && !!i.stypeId, isEventTest: () => false, isAnySavefileExists: () => false, maxSavefiles: () => 20, isThisGameFile: () => false, loadSavefileInfo: () => null },
  $dataSystem: { menuCommands: null, equipTypes: [], weaponTypes: [], armorTypes: [], skillTypes: [], switches: [], variables: [] },
  $dataItems: [], $dataWeapons: [], $dataArmors: [], $dataSkills: [], $dataAnimations: [],
  Input: { isRepeated: () => false, isTriggered: () => false, isPressed: () => false, isLongPressed: () => false, update: () => { } },
  TouchInput: { wheelY: 0, isTriggered: () => false, isCancelled: () => false, isPressed: () => false, isLongPressed: () => false, update: () => { }, date: 0 },
  SoundManager: { playCursor: () => { }, playOk: () => { }, playCancel: () => { }, playBuzzer: () => { }, playEnemyAttack: () => { } },
  BattleManager: { canEscape: () => false, actor: () => null, inputtingAction: () => null },
  JsonEx: { makeDeepCopy: x => x },
  Game_Action: function () { },
  ConfigManager: {},
  $gameMessage: { hasText: () => false, scrollMode: () => false, choices: () => [], positionType: () => 2, background: () => 0, faceName: () => '', faceIndex: () => 0, choiceDefaultType: () => 0, choicePositionType: () => 0, choiceBackground: () => 0, choiceCancelType: () => -1, onChoice: () => { }, numInputMaxDigits: () => 1, numInputVariableId: () => 0, itemChoiceItypeId: () => 1, itemChoiceVariableId: () => 0, isChoice: () => false, isNumberInput: () => false, isItemChoice: () => false, clear: () => { } },
  $gameTroop: { select: () => { }, aliveMembers: () => [] },
  $gameSwitches: { value: () => false, setValue: () => { } },
  Utils: { generateRuntimeId: () => 'id1' },
  Sprite: function () { this.bitmap = null; this.visible = true; this.opacity = 255; },
  Sprite_Button: function () { this.visible = false; },
  $gameMap: { isNameDisplayEnabled: () => false, displayName: () => null },
  $gameActors2: null,
  console,
};
globals.Sprite_Button.prototype.setColdFrame = function () { };
globals.Sprite_Button.prototype.setHotFrame = function () { };
globals.Sprite_Button.prototype.setClickHandler = function () { };
globals.Game_Action.prototype.setItemObject = function () { };
globals.Game_Action.prototype.isForUser = function () { return true; };
globals.Game_Action.prototype.isForAll = function () { return false; };

const ctx = vm.createContext(globals);
vm.runInContext('Number.prototype.clamp=function(m,x){return Math.min(Math.max(this,m),x);};', ctx);
vm.runInContext('String.prototype.contains=function(s){return this.indexOf(s)>=0;}; String.prototype.padZero=function(l){return ("0".repeat(l)+this).slice(-l);};', ctx);
vm.runInContext(fs.readFileSync('Project DOLLs/js/rpg_windows.js', 'utf8'), ctx);
vm.runInContext(`
function check(name, fn) { try { fn(); console.log('OK  ', name); } catch (e) { console.log('FAIL', name, '-', e.message); } }
check('Window_Base instantiate', () => { const w = new Window_Base(0,0,100,100); if (!(w instanceof Window_Base)) throw new Error('bad'); });
check('Window_Base inherits FakeWindow', () => { const w = new Window_Base(0,0,10,10); if (!(w instanceof Window)) throw new Error('parent not Window'); });
check('Window_Selectable chain', () => { const w = new Window_Selectable(0,0,10,10); if (!(w instanceof Window_Base)) throw new Error('broken'); });
check('Window_Command works', () => { class T extends Window_Command { makeCommandList(){ this.addCommand('A','a'); } } const t = new T(0,0); if (t.maxItems() !== 1) throw new Error('empty'); if (t.commandName(0) !== 'A') throw new Error('name'); });
check('Window_HorzCommand overrides', () => { if (Window_HorzCommand.prototype.maxCols() !== 4 || Window_HorzCommand.prototype.numVisibleRows() !== 1) throw new Error('overrides lost'); });
check('Window_NameInput statics', () => { if (Window_NameInput.LATIN1.length !== 90) throw new Error('size ' + Window_NameInput.LATIN1.length); });
check('Window_MenuCommand static fn', () => { Window_MenuCommand._lastCommandSymbol = 'x'; Window_MenuCommand.initCommandPosition(); if (Window_MenuCommand._lastCommandSymbol !== null) throw new Error('reset failed'); });
check('Window_DebugRange statics', () => { if (!('lastTopRow' in Window_DebugRange)) throw new Error('missing'); });
check('Window_MenuActor deep chain', () => { const w = new Window_MenuActor(); if (!(w instanceof Window_MenuStatus && w instanceof Window_Selectable && w instanceof Window_Base)) throw new Error('chain'); });
check('Window_Message subwindows', () => { const w = new Window_Message(); if (!w._goldWindow || !w._choiceWindow || !w._numberWindow || !w._itemWindow) throw new Error('missing'); });
check('Window_Selectable drawItem noop', () => { const w = new Window_Selectable(0,0,10,10); if (typeof w.drawItem !== 'function') throw new Error('gone'); });
check('Window_Selectable isCursorMovable (empty list)', () => { const w = new Window_Selectable(0,0,10,10); if (w.isCursorMovable()) throw new Error('should be false for 0 items'); });
check('Window_Options volume cycling', () => { ConfigManager.bgmVolume = 100; class O extends Window_Options {} const o = new O(); o.processOk.call(Object.assign(Object.create(Object.getPrototypeOf(o)), {index: () => 0, commandSymbol: () => 'bgmVolume', getConfigValue: () => 100, changeValue: (s,v) => { if (v !== 0) throw new Error('wrap failed: ' + v); }, isVolumeSymbol: s => s.includes('Volume'), volumeOffset: () => 20})); });
check('Window_ShopBuy price lookup', () => { const b = Object.create(Window_ShopBuy.prototype); b._data = [{id:1}]; b._price = [100]; if (b.price(b._data[0]) !== 100) throw new Error('price'); });
`, ctx);

/* Additional checks appended: full class-wiring verification (fresh context) */
const fs2 = require('fs');
const globals2 = Object.assign({}, globals);
const ctx2 = vm.createContext(globals2);
vm.runInContext('Number.prototype.clamp=function(m,x){return Math.min(Math.max(this,m),x);};', ctx2);
vm.runInContext(fs2.readFileSync('Project DOLLs/js/rpg_windows.js', 'utf8'), ctx2);
vm.runInContext(`
function ck(n, f) { try { f(); console.log('OK  ', n); } catch (e) { console.log('FAIL', n, '-', e.message); } }
ck('Window_Base instantiate', () => { new Window_Base(0,0,10,10); });
ck('inherits Window', () => { const w = new Window_Base(0,0,10,10); if (!(w instanceof Window)) throw new Error('not Window'); });
ck('Selectable chain', () => { const w = new Window_Selectable(0,0,10,10); if (!(w instanceof Window_Base)) throw new Error('broken'); });
ck('Command works', () => { class T extends Window_Command { makeCommandList(){ this.addCommand('A','a'); } } const t = new T(0,0); if (t.maxItems() !== 1) throw new Error('empty'); });
ck('HorzCommand overrides', () => { if (Window_HorzCommand.prototype.maxCols() !== 4) throw new Error('lost'); });
ck('NameInput tables', () => { if (Window_NameInput.LATIN1.length !== 90) throw new Error('size'); });
ck('MenuCommand static reset', () => { Window_MenuCommand._lastCommandSymbol = 'x'; Window_MenuCommand.initCommandPosition(); if (Window_MenuCommand._lastCommandSymbol !== null) throw new Error('reset'); });
ck('DebugRange statics', () => { if (!('lastTopRow' in Window_DebugRange)) throw new Error('missing'); });
ck('MenuActor deep chain', () => { const w = new Window_MenuActor(); if (!(w instanceof Window_MenuStatus && w instanceof Window_Selectable && w instanceof Window_Base)) throw new Error('chain'); });
ck('Message subwindows', () => { const w = new Window_Message(); if (!w._goldWindow || !w._choiceWindow || !w._numberWindow || !w._itemWindow) throw new Error('missing'); });
ck('Selectable empty-list not movable', () => { const w = new Window_Selectable(0,0,10,10); if (w.isCursorMovable()) throw new Error('movable with 0 items'); });
ck('ShopBuy price lookup', () => { const b = Object.create(Window_ShopBuy.prototype); b._data = [{id:1}]; b._price = [100]; if (b.price(b._data[0]) !== 100) throw new Error('price'); });
`, ctx2);
