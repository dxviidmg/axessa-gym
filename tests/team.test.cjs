const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),ts=require('typescript'),vm=require('node:vm');
const code=ts.transpileModule(fs.readFileSync(require.resolve('../lib/team.ts'),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
const context={exports:{},Date};vm.runInNewContext(code,context);
const {validateTeamInvite,usedSlots,effectiveStatus,canRemoveOwner}=context.exports;
const solo=require('../mocks/fixtures/team/solo-owner.json');
const full=require('../mocks/fixtures/team/limite.json');
const now=Date.parse('2026-11-24T12:00:00Z');
const input={email:'nueva@equipo.example',role:'receptionist',gym_id:7,reason:'Nueva incorporación'};
test('invitar no necesita nombre ni contraseña, sí correo, rol, sucursal y motivo',()=>{
  assert.equal(Object.keys(validateTeamInvite(input,solo,now)).length,0);
  const errors=validateTeamInvite({},solo,now);
  for(const key of ['email','role','gym_id','reason'])assert.ok(errors[key]);
});
test('no duplica correo en la organización aunque cambie sucursal o rol',()=>{
  assert.ok(validateTeamInvite({...input,email:' OWNER@EQUIPO.EXAMPLE ',role:'manager',gym_id:8},solo,now).email);
});
test('limita recepcionistas por sucursal, sin impedir otra sucursal con cupo',()=>{
  assert.ok(validateTeamInvite(input,full,now).role);
  assert.equal(validateTeamInvite({...input,gym_id:8},full,now).role,undefined);
});
test('invitación vigente reserva lugar y vencida lo libera',()=>{
  const invited={...solo.members[0],id:2,role:'manager',status:'invited',expires_at:'2026-11-27T12:00:00Z'};
  const team={...solo,members:[...solo.members,invited]};
  assert.equal(usedSlots(team,7,'manager',now),1);
  assert.equal(usedSlots(team,7,'manager',Date.parse(invited.expires_at)),0);
  assert.equal(effectiveStatus(invited,Date.parse(invited.expires_at)),'expired');
});
test('editar una asignación no cuenta dos veces su propio lugar ni correo',()=>{
  const m=full.members[1];
  assert.equal(Object.keys(validateTeamInvite({...input,email:m.email},full,now,m.id)).length,0);
});
test('protege al último propietario activo de cada sucursal',()=>{
  assert.equal(canRemoveOwner(solo,solo.members[0]),false);
  const other={...solo.members[0],id:2,email:'otra@equipo.example'};
  assert.equal(canRemoveOwner({...solo,members:[...solo.members,other]},solo.members[0]),true);
  assert.equal(canRemoveOwner({...solo,members:[...solo.members,{...other,gym_id:8}]},solo.members[0]),false);
});
test('no concede rol superadmin ni sucursales ajenas',()=>{
  for (const role of ['superadmin', '__proto__', 'constructor']) {
    const errors=validateTeamInvite({...input,role,gym_id:99},solo,now);
    assert.ok(errors.role&&errors.gym_id);
  }
});
test('horarios quedan desactivados en todos los escenarios',()=>{
  for(const filename of ['solo-owner','equipo','limite']){
    const data=require(`../mocks/fixtures/team/${filename}.json`);
    assert.ok(data.members.every(m=>m.enforce_work_schedule===false));
  }
});
