// Pruebas E2E del adaptador PWA -> API .NET simulada.
// No sustituyen una prueba real con .NET + PostgreSQL.
import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import http from 'node:http';
import {randomUUID} from 'node:crypto';
import {createServer} from 'node:net';

async function freePort() {
  return new Promise((resolve,reject)=>{
    const s=createServer();s.once('error',reject);
    s.listen(0,'127.0.0.1',()=>{const port=s.address().port;s.close(()=>resolve(port));});
  });
}
const tomorrow=()=>{
  const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Hermosillo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
  return new Date(Date.parse(parts+'T00:00:00Z')+86400000).toISOString().slice(0,10);
};
function mockDotnetApi() {
  const users=new Map(),appointments=[];
  const admin={id:randomUUID(),nombreCompleto:'Administrador Prueba',correo:'admin@test.demo',rol:'admin'};
  users.set(admin.correo,{...admin,contrasena:'AdminTestClave2026!'});
  const send=(res,status,value)=>{res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(value));};
  const server=http.createServer(async (req,res)=>{
    const url=new URL(req.url,'http://localhost');
    const p=url.pathname,token=(req.headers.authorization||'').replace(/^Bearer /,'');
    const user=token.startsWith('token:')?users.get(token.slice(6)):null;
    const chunks=[];for await(const part of req)chunks.push(part);
    const body=chunks.length?JSON.parse(Buffer.concat(chunks).toString()):{};
    if (Object.values(body).includes(null)) return send(res,400,{mensaje:'El adaptador envió un campo nulo.'});
    const deny=role=>!user? (send(res,401,{mensaje:'No autorizado'}),true)
      : user.rol!==role?(send(res,403,{mensaje:'Sin permisos'}),true):false;
    if(p==='/api/salud/bd')return send(res,200,{baseDatos:'FilaCeroDB'});
    if(p==='/api/auth/registro'&&req.method==='POST'){
      if(users.has(body.correo))return send(res,409,{mensaje:'El correo ya está registrado.'});
      const u={id:randomUUID(),nombreCompleto:body.nombreCompleto,correo:body.correo,rol:'usuario',contrasena:body.contrasena};
      users.set(u.correo,u);return send(res,201,u);
    }
    if(p==='/api/auth/login'&&req.method==='POST'){
      const u=users.get(body.correo);
      if(!u||u.contrasena!==body.contrasena)return send(res,401,{mensaje:'Credenciales inválidas.'});
      return send(res,200,{usuario:u,token:`token:${u.correo}`});
    }
    if(p==='/api/auth/yo'){
      if(!user)return send(res,401,{mensaje:'Token inválido'});
      return send(res,200,{id:user.id,nombre:user.nombreCompleto,correo:user.correo,rol:user.rol});
    }
    if(p==='/api/sucursales')return send(res,200,[{id:'demo-centro',nombre:'Sucursal prueba',ubicacion:'Dirección ficticia',descripcion:null}]);
    const available=/^\/api\/sucursales\/([^/]+)\/disponibilidad$/.exec(p);
    if(available){
      const date=url.searchParams.get('fecha');
      const occupied=appointments.some(a=>a.sucursalId===available[1]&&a.fecha===date&&a.hora==='11:00:00'&&a.estadoRegistro!=='Cancelada');
      return send(res,200,{horarios:occupied?[]:['11:00:00']});
    }
    if(p==='/api/citas'&&req.method==='POST'){
      if(deny('usuario'))return;
      if(appointments.some(a=>a.sucursalId===body.sucursalId&&a.fecha===body.fecha&&a.hora===body.hora+':00'&&a.estadoRegistro!=='Cancelada'))return send(res,409,{mensaje:'Horario ocupado'});
      const cita={id:randomUUID(),usuarioId:user.id,sucursalId:body.sucursalId,sucursalNombre:'Sucursal prueba',fecha:body.fecha,hora:body.hora+':00',estadoRegistro:'Agendada',creadaEn:new Date().toISOString(),triaje:null};
      appointments.push(cita);return send(res,201,{id:cita.id});
    }
    if(p==='/api/citas/mias'){
      if(deny('usuario'))return;
      return send(res,200,appointments.filter(c=>c.usuarioId===user.id));
    }
    if(p==='/api/admin/citas'){
      if(deny('admin'))return;
      return send(res,200,appointments.map(c=>({id:c.id,paciente:[...users.values()].find(u=>u.id===c.usuarioId).nombreCompleto,
        correo:[...users.values()].find(u=>u.id===c.usuarioId).correo,sucursal:'Sucursal prueba',fecha:c.fecha,hora:c.hora,
        estado:c.estadoRegistro,tieneTriaje:!!c.triaje})));
    }
    const detail=/^\/api\/admin\/citas\/([a-f0-9-]{36})$/.exec(p);
    if(detail&&req.method==='GET'){
      if(deny('admin'))return;
      const c=appointments.find(c=>c.id===detail[1]);
      if(!c)return send(res,404,{mensaje:'Cita no encontrada'});
      return send(res,200,{id:c.id,paciente:[...users.values()].find(u=>u.id===c.usuarioId).nombreCompleto,
        correo:[...users.values()].find(u=>u.id===c.usuarioId).correo,sucursal:'Sucursal prueba',fecha:c.fecha,
        hora:c.hora,estado:c.estadoRegistro,triaje:c.triaje});
    }
    const cancel=/^\/api\/citas\/([a-f0-9-]{36})\/cancelar$/.exec(p);
    if(cancel&&req.method==='PATCH'){
      if(deny('usuario'))return;
      const c=appointments.find(c=>c.id===cancel[1]&&c.usuarioId===user.id&&c.estadoRegistro==='Agendada');
      if(!c)return send(res,404,{mensaje:'No existe una cita agendada tuya.'});
      c.estadoRegistro='Cancelada';return send(res,200,{estado:'Cancelada'});
    }
    const triage=/^\/api\/citas\/([a-f0-9-]{36})\/triaje$/.exec(p);
    if(triage&&req.method==='PUT'){
      if(deny('usuario'))return;
      const c=appointments.find(c=>c.id===triage[1]&&c.usuarioId===user.id&&c.estadoRegistro==='Agendada');
      if(!c)return send(res,404,{mensaje:'Cita no encontrada'});
      c.triaje={...body,nivel:null,color:null,titulo:null,mensaje:null,revisado:false};
      return send(res,200,{mensaje:'Triaje registrado'});
    }
    return send(res,404,{mensaje:'Ruta no encontrada'});
  });
  return server;
}
async function boot(port,apiPort){
  const child=spawn(process.execPath,['server/index.mjs'],{cwd:new URL('..',import.meta.url),
    env:{...process.env,NODE_ENV:'test',HOST:'127.0.0.1',PORT:String(port),API_BASE_URL:`http://127.0.0.1:${apiPort}`,GOOGLE_PLACES_API_KEY:''},stdio:'ignore'});
  for(let i=0;i<100;i++){
    if(child.exitCode!=null)throw new Error('La PWA se cerró.');
    try{const r=await fetch(`http://127.0.0.1:${port}/api/health`);if(r.ok)return child;}catch{}
    await new Promise(r=>setTimeout(r,70));
  }
  child.kill();throw new Error('Servidor PWA no disponible.');
}
test('PWA enlazada: roles, persistencia remota de citas/triaje, horario liberado y consulta admin', {timeout:20000}, async()=>{
  const mock=mockDotnetApi(),apiPort=await freePort(),port=await freePort(),date=tomorrow();
  await new Promise(resolve=>mock.listen(apiPort,'127.0.0.1',resolve));
  let child;
  const url=`http://127.0.0.1:${port}`;
  const request=async(p,{cookie,method='GET',body}={})=>{
    const res=await fetch(url+p,{method,headers:{...(body!==undefined?{'Content-Type':'application/json'}:{}),...(cookie?{cookie}:{})},
      body:body===undefined?undefined:JSON.stringify(body)});
    return {res,data:await res.json(),cookie:res.headers.get('set-cookie')?.split(';')[0]};
  };
  try{
    child=await boot(port,apiPort);
    assert.equal((await request('/api/health')).data.storage,'postgresql');
    assert.equal((await request('/api/health')).data.database,'FilaCeroDB');
    assert.equal((await request('/api/admin/appointments')).res.status,401);
    assert.equal((await request('/api/branches')).data.branches[0].id,'demo-centro');
    assert.equal((await request('/api/auth/register',{method:'POST',body:null})).res.status,400);
    const invalidReg=await request('/api/auth/register',{method:'POST',body:{fullName:null,email:null,password:null}});
    assert.equal(invalidReg.res.status,422);
    assert.deepEqual(Object.keys(invalidReg.data.fields),['fullName','email','password']);
    const invalidLogin=await request('/api/auth/login',{method:'POST',body:{email:null,password:null}});
    assert.equal(invalidLogin.res.status,422);
    assert.deepEqual(Object.keys(invalidLogin.data.fields),['email','password']);
    const reg=await request('/api/auth/register',{method:'POST',body:{fullName:'Paciente de prueba',email:'paciente@test.demo',password:'ClavePaciente1!',phone:null}});
    assert.equal(reg.res.status,201);assert.equal(reg.data.user.role,'usuario');
    assert.match(reg.cookie,/^fc_token=/);assert.match(reg.res.headers.get('set-cookie'),/HttpOnly/);
    const userCookie=reg.cookie;
    assert.equal((await request('/api/auth/me',{cookie:userCookie})).data.user.fullName,'Paciente de prueba');
    assert.equal((await request('/api/admin/appointments',{cookie:userCookie})).res.status,403);
    const admin=await request('/api/auth/login',{method:'POST',body:{email:'admin@test.demo',password:'AdminTestClave2026!'}});
    assert.equal(admin.data.user.role,'admin');assert.equal((await request('/api/appointments/mine',{cookie:admin.cookie})).res.status,403);
    const open=await request(`/api/slots?branchId=demo-centro&date=${date}`,{cookie:userCookie});
    assert.deepEqual(open.data.slots,[{time:'11:00',available:true}]);
    const invalidBooking=await request('/api/appointments',{cookie:userCookie,method:'POST',body:{branchId:null,date:null,time:null}});
    assert.equal(invalidBooking.res.status,422);
    assert.deepEqual(Object.keys(invalidBooking.data.fields),['branchId','date','time']);
    const booked=await request('/api/appointments',{cookie:userCookie,method:'POST',body:{branchId:'demo-centro',date,time:'11:00'}});
    assert.equal(booked.res.status,201);assert.equal(booked.data.appointment.status,'Agendada');
    const id=booked.data.appointment.id;
    const invalidTriage=await request(`/api/appointments/${id}/triage`,{cookie:userCookie,method:'POST',body:{fever:null,systolic:'abc',diastolic:300.5}});
    assert.equal(invalidTriage.res.status,422);
    assert.deepEqual(Object.keys(invalidTriage.data.fields),['fever','systolic','diastolic']);
    const optionalTriage=await request(`/api/appointments/${id}/triage`,{cookie:userCookie,method:'POST',body:{fever:false,systolic:null,diastolic:'',description:null}});
    assert.equal(optionalTriage.res.status,200);
    assert.equal(optionalTriage.data.appointment.triage.answers.fever,false);
    assert.equal((await request(`/api/slots?branchId=demo-centro&date=${date}`,{cookie:userCookie})).data.slots.length,0);
    const tr=await request(`/api/appointments/${id}/triage`,{cookie:userCookie,method:'POST',body:{fever:true,systolic:120,diastolic:80,description:'Ficticio'}});
    assert.equal(tr.res.status,200);assert.equal(tr.data.appointment.triage.answers.fever,true);
    const reloaded=await request('/api/appointments/mine',{cookie:userCookie});
    assert.equal(reloaded.data.appointments[0].triage.answers.systolic,120);
    const list=await request('/api/admin/appointments',{cookie:admin.cookie});
    assert.equal(list.data.appointments.length,1);assert.equal(list.data.appointments[0].hasTriage,true);
    assert.equal(list.data.appointments[0].branchName,'Sucursal prueba');
    const detail=await request(`/api/admin/appointments/${id}`,{cookie:admin.cookie});
    assert.equal(detail.data.appointment.triage.answers.description,'Ficticio');
    assert.equal((await request(`/api/admin/appointments/${id}`,{cookie:admin.cookie,method:'PATCH',body:{estado:'Cancelada'}})).res.status,404);
    const cancelled=await request(`/api/appointments/${id}/cancel`,{cookie:userCookie,method:'PATCH'});
    assert.equal(cancelled.data.appointment.status,'Cancelada');
    assert.equal((await request(`/api/slots?branchId=demo-centro&date=${date}`,{cookie:userCookie})).data.slots[0].available,true);
    const clinics=await request('/api/places/nearby?lat=27.48&lng=-109.94',{cookie:userCookie});
    assert.equal(clinics.data.enabled,false);assert.match(clinics.data.mapsUrl,/google.com\/maps/);
    const logout=await request('/api/auth/logout',{cookie:userCookie,method:'POST'});
    assert.match(logout.res.headers.get('set-cookie'),/Max-Age=0/);
    const noSession=await request('/api/auth/me');assert.equal(noSession.data.user,null);
    assert.equal((await fetch(url+'/sw.js')).status,200);
  }finally{if(child)child.kill('SIGTERM');await new Promise(resolve=>mock.close(resolve));}
});
