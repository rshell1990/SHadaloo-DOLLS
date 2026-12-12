//=============================================================================
// WeaponSkill.js
//=============================================================================

/*:
 * @plugindesc Change skill id of attack for each weapon.
 * @author Sasuke KANNAZUKI
 *
 * @help This plugin does not provide plugin commands.
 *
 * When <skill_id:3> is written in a weapon's note field, 
 * skill id # 3 is used for the weapon's attack.
 * If nothing is written, default id(=1) is used.
 *
 * Check Points:
 * - When multiple weapons are equipped, the skill id of the weapon
 *  held in the dominant hand (previously defined) is used.
 * - It is most favorable for "skill type" to be "none"(=0),
 *  otherwise you cannot attack when your skill is blocked.
 *
 * Usage examples of this plugin:
 * - to create all-range weapons
 * - to create dual-attack or triple-attack weapons
 * - If healing skill is set when actor attacks, you can choose a friend to heal.
 * - It is possible to make a weapon that functions similar to a guard command. 
 */

/*:ja
 * @plugindesc 武器ごとに通常攻撃のスキルIDを変更します。
 * @author 神無月サスケ
 *
 * @help このプラグインにはプラグインコマンドはありません。
 *
 *  武器の「メモ」欄に、<skill_id:3> と書いた場合、
 * 通常攻撃の際、3番のスキルが発動します。
 * ※特に記述がなければ、通常通り1番のスキルが採用されます。
 *
 * チェックポイント:
 * - 二刀流の場合、利き腕(先に定義された方)に持っているスキルIDが採用されます。
 * - スキルタイプは「なし」にするのが望ましいです。
 * さもなくば、技などを封じられたとき、攻撃が出来なくなります。
 *
 * 想定される用途:
 * - 全体攻撃可能な武器
 * - 2回攻撃、3回攻撃する武器
 * - 回復魔法をスキルに指定した場合、
 * 「攻撃」を選んだ際、味方の選択が出来、その仲間を回復します
 * - 防御コマンドなどと同等になる武器も実現可能です。
 */

(function() {

  //
  // set skill id for attack.
  //
  // alias Game_Actor's own method (not the base one) so plugins loaded
  // before this one that wrapped Game_BattlerBase/Game_Actor still layer
  // correctly instead of being bypassed.
  //
  var _Game_Actor_attackSkillId = Game_Actor.prototype.attackSkillId;
  Game_Actor.prototype.attackSkillId = function() {
    var normalId = _Game_Actor_attackSkillId.call(this);
    if(this.hasNoWeapons()){
      return normalId;
    }
    var weapon = this.weapons()[0];  // at plural weapon, one's first skill.
    if(!weapon || !weapon.meta || weapon.meta.skill_id == null){
      return normalId;
    }
    return Number(weapon.meta.skill_id) || normalId;
  };

  //
  // for command at battle
  //
  var _Scene_Battle_commandAttack = Scene_Battle.prototype.commandAttack;
  Scene_Battle.prototype.commandAttack = function() {
    var actor = BattleManager.actor();
    var action = actor ? BattleManager.inputtingAction() : null;
    // decide which skill this command resolves to BEFORE mutating the
    // pending action, so other plugins never observe a stale setAttack().
    var skillId = actor ? actor.attackSkillId() : 1;
    var skill = $dataSkills[skillId];
    var normalPath = !action || (skill && skill.scope !== 1) ||
        (action.needsSelection() && action.isForOpponent());
    if(normalPath){
      _Scene_Battle_commandAttack.call(this);
      return;
    }
    // special skill weapon (e.g. ally-targeting heal)
    action.setSkill(skillId);
    this.onSelectAction();
  };

})();

