import test from 'node:test';
import assert from 'node:assert/strict';
import {AppointmentStore,SLOTS,validDate,statusOf,localNow} from '../server/appointments.mjs';
import {normalizeAppointment,normalizeAdmin} from '../server/api-client.mjs';

test('El adaptador de la API muestra el estado según la hora de Sonora',()=>{
  const cita={id:'12345678',fecha:'2026-11-20',hora:'10:00:00',estadoRegistro:'Agendada'};
  for(const [clock,expected] of [
    ['16:59:59','Agendada'],
    ['17:00:00','En proceso'],
    ['17:29:59','En proceso'],
    ['17:30:00','Finalizada']
  ]){
    const now=new Date(`2026-11-20T${clock}Z`);
    assert.equal(normalizeAppointment(cita,null,now).status,expected);
    assert.equal(normalizeAdmin({...cita,estado:'Agendada'},now).status,expected);
  }
  const now=new Date('2026-11-20T17:30:00Z');
  assert.equal(normalizeAppointment({...cita,estadoRegistro:'Cancelada'},null,now).status,'Cancelada');
  assert.equal(normalizeAdmin({...cita,estado:'EnProceso'},now).status,'Finalizada');
});
const user1={id:'p1',fullName:'Paciente Primero',email:'uno@demo.mx'};
const user2={id:'p2',fullName:'Paciente Segundo',email:'dos@demo.mx'};
const time=new Date('2026-11-20T16:00:00.000Z'); // 09:00 Hermosillo
const today=localNow(time).date;
test('Disponibilidad de 16 horarios y fechas futuras',()=>{const s=new AppointmentStore();assert.equal(SLOTS.length,16);assert.equal(s.slots('centro',today,time).length,16);assert.equal(validDate('2026-02-30',time),false);assert.equal(validDate('2090-01-01',time),false);assert.equal(s.slots('inventada',today,time),null);});
test('Evita duplicados, cancela y vuelve a liberar el mismo horario',()=>{const s=new AppointmentStore();const first=s.book(user1,'centro',today,'10:00',time);assert.equal(first.status,'Agendada');assert.equal(s.slots('centro',today,time).find(x=>x.time==='10:00').available,false);assert.throws(()=>s.book(user2,'centro',today,'10:00',time),/ocuparse/);const cancelled=s.cancel('p1',first.id,time);assert.equal(cancelled.appointment.status,'Cancelada');assert.equal(s.slots('centro',today,time).find(x=>x.time==='10:00').available,true);const second=s.book(user2,'centro',today,'10:00',time);assert.equal(second.status,'Agendada');assert.equal(s.cancel('p1',second.id,time).status,404);});
test('Citas cambian automáticamente a En proceso y Finalizada',()=>{const s=new AppointmentStore();const a=s.book(user1,'norte',today,'10:00',time);assert.equal(statusOf(a,new Date('2026-11-20T17:00:00Z')),'En proceso');assert.equal(statusOf(a,new Date('2026-11-20T17:31:00Z')),'Finalizada');assert.equal(s.cancel('p1',a.id,new Date('2026-11-20T17:31:00Z')).status,409);});
test('El triaje queda asociado a la cita de su propietario',()=>{const s=new AppointmentStore();const a=s.book(user1,'sur',today,'11:00',time);assert.equal(s.saveTriage('p2',a.id,{level:'test'},time).status,404);assert.equal(s.saveTriage('p1',a.id,{level:'test'},time).appointment.triage.level,'test');});
