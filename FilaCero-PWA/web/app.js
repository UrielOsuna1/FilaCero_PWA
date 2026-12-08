import { folioPage } from './folio.js';

const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const icons={
  home:'<path d="m3 10 9-7 9 7v10H4z"/><path d="M9 20v-7h6v7"/>',
  calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18"/>',
  check:'<path d="m4 12 5 5L20 6"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l4 2"/>',
  pin:'<path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0z"/><circle cx="12" cy="10" r="2.4"/>',
  list:'<path d="M9 6h12M9 12h12M9 18h12M3 6h1M3 12h1M3 18h1"/>',
  users:'<circle cx="9" cy="8" r="4"/><path d="M2 21v-2a7 7 0 0 1 14 0v2M17 4a4 4 0 0 1 0 8M17 15a6 6 0 0 1 5 6"/>',
  shield:'<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/>',
  arrow:'<path d="M4 12h16m-7-7 7 7-7 7"/>',
  logout:'<path d="M10 4H4v16h6M14 8l4 4-4 4M8 12h10"/>',
  heart:'<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8z"/>',
  refresh:'<path d="M20 7v5h-5M4 17v-5h5"/><path d="M6 9a7 7 0 0 1 12-2l2 5M4 12l2 5a7 7 0 0 0 12-2"/>',
  alert:'<circle cx="12" cy="12" r="10"/><path d="M12 7v6m0 4v.1"/>',
  search:'<circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/>',
  cross:'<path d="M10 3h4v7h7v4h-7v7h-4v-7H3v-4h7z"/>',
  external:'<path d="M13 3h8v8m0-8-9 9M20 13v7H4V4h7"/>',
  menu:'<path d="M4 6h16M4 12h16M4 18h16"/>',
  x:'<path d="M5 5l14 14M19 5 5 19"/>'
};
const icon=(name,size=20)=>`<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]||icons.check}</svg>`;
const state={user:null,branches:[],appointments:[],slots:[],branchId:'',date:'',time:'',config:null,loading:true,busy:false,slotLoading:false,places:null,placesBusy:false,adminFilter:'Todas',adminBranch:'todas',adminSelected:null,adminDetails:null,mobileMenu:false};
const sessionProfileKey='filacero.session-profile';
const sessionFoliosKey='filacero.session-folios';
let savedFolios=null;
let selectedFolioId='';
let appointmentsCurrent=false;
try { state.user=JSON.parse(sessionStorage.getItem(sessionProfileKey)); } catch { /* Storage unavailable. */ }
function restoreFolios(){
 if(state.user?.role!=='usuario')return;
 for(const storageName of ['localStorage','sessionStorage']){
  try{
   const saved=JSON.parse(window[storageName].getItem(sessionFoliosKey));
   if(saved?.userId!==state.user.id||!Array.isArray(saved.appointments))continue;
   savedFolios=saved.appointments;
   selectedFolioId=saved.selectedId??'';
   return;
  }catch { /* Try the other storage if available. */ }
 }
}
restoreFolios();
function setSessionProfile(user){
 const clearFolios=!user||user.id!==state.user?.id||user.role!==state.user?.role;
 if(clearFolios){
  appointmentsCurrent=false;
  savedFolios=null;
  selectedFolioId='';
  if(!user||state.user){
   try { localStorage.removeItem(sessionFoliosKey); } catch { /* Storage unavailable. */ }
  }
 }
 state.user=user;
 if(clearFolios)restoreFolios();
 try{
  if(clearFolios)sessionStorage.removeItem(sessionFoliosKey);
  if(user)sessionStorage.setItem(sessionProfileKey,JSON.stringify(user));
  else sessionStorage.removeItem(sessionProfileKey);
 }catch { /* The active session still works without storage. */ }
}
function saveFolios(appointments=state.appointments){
 if(state.user?.role!=='usuario')return;
 savedFolios=appointments.map(({id,folio,branchName,date,time,status,hasTriage,triage})=>({
  id,folio,branchName,date,time,status,hasTriage:hasTriage??(triage===undefined?undefined:Boolean(triage))
 }));
 if(!savedFolios.some(a=>a.id===selectedFolioId))selectedFolioId='';
 persistFolios();
}
function persistFolios(){
 const saved=JSON.stringify({userId:state.user.id,appointments:folioAppointments(),selectedId:selectedFolioId});
 for(const storageName of ['localStorage','sessionStorage']){
  try { window[storageName].setItem(sessionFoliosKey,saved); } catch { /* Folios remain available in this page. */ }
 }
}
const folioAppointments=()=>savedFolios??state.appointments;
const registrationKey='filacero.registration';
let registration={data:{},pending:false,attempted:false};
let registrationStorageAvailable=true;
try {
 const saved=sessionStorage.getItem(registrationKey);
 if(saved)registration=JSON.parse(saved);
} catch { registrationStorageAvailable=false; }
function saveRegistration(next){
 registration=next;
 try {
  if(Object.keys(next.data).length)sessionStorage.setItem(registrationKey,JSON.stringify(next));
  else sessionStorage.removeItem(registrationKey);
 } catch { registrationStorageAvailable=false; }
}
const localDay=()=>new Intl.DateTimeFormat('en-CA',{year:'numeric',month:'2-digit',day:'2-digit',timeZone:'America/Hermosillo'}).format(new Date());
const daysFrom=(base,offset)=>new Date(Date.parse(`${base}T00:00:00Z`)+86400000*offset).toISOString().slice(0,10);
const dateText=v=>{try{return new Date(v+'T12:00:00Z').toLocaleDateString('es-MX',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'});}catch{return v;}};
const route=()=>decodeURIComponent(location.hash.slice(2)||'inicio');
const badge=status=>`<span class="status status-${{'Agendada':'scheduled','En proceso':'progress','Finalizada':'finished','Cancelada':'cancelled'}[status]||'scheduled'}"><i></i>${esc(status)}</span>`;
const e=msg=>toast(msg,'error');
function toast(msg,type='ok') {const area=$('#notifications');if(!area)return;const el=document.createElement('div');el.className=`toast ${type}`;el.textContent=msg;area.appendChild(el);setTimeout(()=>el.remove(),4500);}
async function api(url,options={}){
  const res=await fetch(url,{credentials:'same-origin',...options,headers:{...(options.body?{'Content-Type':'application/json'}:{}),...options.headers}});
  let data;try{data=await res.json();}catch{data={};}
  if(!res.ok){const err=new Error(data.error||`Error HTTP ${res.status}`);err.status=res.status;err.fields=data.fields;throw err;}
  return data;
}

const navPatient = [
  ['inicio', 'Inicio', 'home'],
  ['agendar', 'Agendar cita', 'calendar'],
  ['citas', 'Mis citas', 'list'],
  ['folio', 'Consultar folio', 'search'],
  ['cercanas', 'Clínicas cercanas', 'pin']
];
const navAdmin=[['admin','Consultar citas','list']];
function brand(){return `<span class="brand-icon">${icon('cross',23)}</span><span>Fila<span class="brand-accent">Cero</span><small>Clínica digital</small></span>`;}
function shell(content){
  const admin=state.user.role==='admin',nav=admin?navAdmin:navPatient,current=route().split('/')[0];
  return `<div class="shell"><aside class="sidebar ${state.mobileMenu?'open':''}"><a class="brand" href="#/${admin?'admin':'inicio'}">${brand()}</a>
   <div class="side-category">${admin?'PERSONAL MÉDICO · CONSULTA':'MI ESPACIO'}</div><nav class="nav-links">${nav.map(([id,label,i])=>`<a class="nav-link ${current===id?'active':''}" href="#/${id}">${icon(i,19)}<span>${label}</span></a>`).join('')}</nav>
   <div class="sidebar-bottom"><div class="side-info">${icon('shield',20)}<div><strong>Modo de pruebas</strong><small>Citas guardadas en PostgreSQL</small></div></div><button type="button" data-action="logout" class="logout">${icon('logout',18)} Cerrar sesión</button></div></aside>
   <div class="workspace"><header class="topbar"><button type="button" class="mobile-menu" aria-label="Abrir menú" data-action="menu">${icon('menu')}</button><div class="breadcrumb">FilaCero <span>/</span> ${admin?'Administración':'Pacientes'}</div><div class="user-block"><div class="user-meta"><strong>${esc(state.user.fullName)}</strong><small>${admin?'Administrador · Consulta':'Paciente'}</small></div><span class="avatar">${esc(state.user.fullName.charAt(0).toUpperCase())}</span></div></header>
   <main class="main">${content}</main><footer class="footer">FilaCero · Prototipo académico · Utiliza datos ficticios. No sustituye atención médica.</footer></div></div>`;
}
function heading(kicker,title,desc,actions=''){return `<div class="heading"><div><div class="eyebrow">${kicker}</div><h1>${title}</h1><p>${desc}</p></div>${actions}</div>`;}
function alert(text,variant='info'){return `<div class="alert ${variant}">${icon('alert',18)}<p>${text}</p></div>`;}
function field(name,label,type='text',attr='',value=''){return `<label class="field"><span>${label}</span><input name="${name}" type="${type}" value="${esc(value)}" ${attr}/></label>`;}
function auth(){
 const register=route()==='registro',title=register?'Crea tu cuenta':'Bienvenido de nuevo';
 const draft=register?registration.data:{};
 const pending=register&&registration.pending;
 return `<div class="auth-wrap"><div class="auth-promo"><a href="#/login" class="brand">${brand()}</a><div class="promo-content"><span class="eyebrow light">TU SALUD, MEJOR ORGANIZADA</span><h1>Una cita sencilla.<br/><em>Menos tiempo de espera.</em></h1><p>Consulta horarios disponibles, selecciona una sucursal y administra tus citas en un mismo lugar.</p><div class="promo-features"><div>${icon('calendar',18)} Agenda en minutos</div><div>${icon('clock',18)} Horarios en tiempo real</div><div>${icon('pin',18)} Elige dónde acudir</div></div></div><span class="promo-foot">Prototipo de demostración · No usar datos reales</span></div>
 <div class="auth-panel"><div class="auth-card"><div class="auth-overline">${register?'REGISTRO DE PACIENTES':'ACCESO A FILACERO'}</div><h2>${title}</h2><p class="muted">${register?'Regístrate para poder agendar tu primera cita.':'Ingresa con tu correo electrónico y contraseña.'}</p>
 <div class="auth-switch"><a class="${!register?'active':''}" href="#/login">Iniciar sesión</a><a class="${register?'active':''}" href="#/registro">Crear cuenta</a></div>
 <form id="${register?'register-form':'login-form'}" class="form-stack">
 ${register?`${field('fullName','Nombre y apellidos','text',`autocomplete="name" minlength="5" maxlength="100" required ${pending?'readonly':''}`,draft.fullName)}${field('phone','Teléfono (opcional)','tel',`inputmode="numeric" pattern="[0-9]{10}" maxlength="10" placeholder="10 dígitos" ${pending?'readonly':''}`,draft.phone)}`:''}
 ${field('email','Correo electrónico','email',`autocomplete="email" required placeholder="correo@ejemplo.com" ${pending?'readonly':''}`,draft.email)}
 ${field('password','Contraseña','password',`autocomplete="${register?'new-password':'current-password'}" minlength="8" required placeholder="Mínimo 8 caracteres" ${pending?'readonly':''}`,draft.password)}
 <button class="btn btn-primary btn-full" type="submit" ${state.busy||pending?'disabled':''}>${register?'Crear cuenta':'Ingresar'} ${icon('arrow',17)}</button>
 ${pending?`<p class="muted" role="status">${state.busy?'Enviando registro…':'Registro pendiente. Se enviará cuando vuelva la conexión.'}</p><button id="edit-registration" class="btn btn-secondary" type="button" ${state.busy?'disabled':''}>Editar datos</button>`:''}
 ${register?`<p id="registration-storage" class="privacy-note" ${registrationStorageAvailable?'hidden':''}>El navegador no permite guardar el borrador al recargar.</p>`:''}</form>
 ${register?'<p class="privacy-note">Solo solicitamos nombre, correo, contraseña y teléfono opcional. No pedimos CURP ni número de seguro social.</p>':'<p class="privacy-note">¿Eres administrador? Ingresa aquí con tu cuenta administrativa configurada en el servidor.</p>'}
 </div></div></div>`;
}
function patientHome(){
 const upcoming=state.appointments.filter(a=>a.status==='Agendada'||a.status==='En proceso');const next=upcoming.find(a=>a.status==='En proceso')||[...upcoming].sort((a,b)=>`${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`))[0];
 return `${heading('PANEL DEL PACIENTE',`Hola, ${esc(state.user.fullName.split(' ')[0])} 👋`,'Organiza tus visitas de una forma más rápida y cómoda.')}
 <div class="hero"><div><span class="hero-pill">${icon('heart',15)} ATENCIÓN MÁS SIMPLE</span><h2>Tu próxima consulta,<br/>sin complicaciones.</h2><p>Elige una sucursal, encuentra un horario disponible y confirma tu cita en minutos.</p><a class="btn btn-white" href="#/agendar">Agendar nueva cita ${icon('arrow',17)}</a></div><div class="hero-symbol" aria-hidden="true">${icon('calendar',76)}<span>${icon('check',31)}</span></div></div>
 <div class="section-title"><h2>Tu resumen</h2><span>Actualizado al consultar</span></div>
 <div class="metric-grid"><div class="metric"><div class="metric-icon teal">${icon('calendar')}</div><small>Citas activas</small><strong>${upcoming.length}</strong></div><div class="metric"><div class="metric-icon blue">${icon('check')}</div><small>Finalizadas</small><strong>${state.appointments.filter(a=>a.status==='Finalizada').length}</strong></div><div class="metric"><div class="metric-icon coral">${icon('x')}</div><small>Canceladas</small><strong>${state.appointments.filter(a=>a.status==='Cancelada').length}</strong></div></div>
 <div class="columns"><section class="panel"><div class="panel-title"><h3>Próxima cita</h3><a href="#/citas">Ver todas ${icon('arrow',15)}</a></div>${next?`<div class="next-card"><div class="calendar-square"><strong>${esc(next.date.slice(8))}</strong><small>${esc(new Date(next.date+'T12:00:00Z').toLocaleDateString('es-MX',{month:'short',timeZone:'UTC'}))}</small></div><div><strong>${esc(next.branchName)}</strong><p>${icon('clock',15)} ${esc(next.time)} h · ${badge(next.status)}</p><small>Folio ${esc(next.folio)}</small></div></div>`:'<div class="empty-mini">Todavía no tienes citas programadas. Agenda la primera cuando quieras.</div>'}</section>
 <section class="panel"><div class="panel-title"><h3>¿Cómo funciona?</h3></div><div class="small-steps"><div><span>1</span><p><strong>Selecciona sucursal</strong><small>Elige tu unidad de atención.</small></p></div><div><span>2</span><p><strong>Escoge fecha y horario</strong><small>Solo mostramos espacios libres.</small></p></div><div><span>3</span><p><strong>Confirma tu cita</strong><small>Consulta o cancela desde tu cuenta.</small></p></div></div></section></div>
 ${alert('Solo utiliza datos de prueba. La disponibilidad depende de los horarios configurados en PostgreSQL. El triaje no sustituye la valoración médica.','warning')}`;
}
function booking(){
 const dateMin=localDay(),dateMax=daysFrom(dateMin,30),selected=state.branches.find(b=>b.id===state.branchId);
 const open=state.slots.filter(s=>s.available).length;
 return `${heading('AGENDAR UNA CITA','Encuentra tu horario','Selecciona la sucursal y el día en el que deseas acudir.')}
 <div class="booking-grid"><div class="panel book-main"><div class="section-index"><b>01</b><div><h3>Selecciona tu sucursal</h3><p>Elige la unidad donde quieres recibir atención.</p></div></div>
 ${state.branches.length?'':'<p class="muted">No hay sucursales activas. Agrega una sucursal y sus horarios en PostgreSQL.</p>'}<div class="branch-grid">${state.branches.map(b=>`<button type="button" data-branch="${esc(b.id)}" class="branch ${state.branchId===b.id?'selected':''}"><span class="branch-ico">${icon('pin',20)}</span><strong>${esc(b.name)}</strong><small>${esc(b.location)}</small><span class="branch-check">${icon('check',14)}</span></button>`).join('')}</div>
 <div class="separator"></div><div class="section-index"><b>02</b><div><h3>Elige fecha</h3><p>Agenda con hasta 30 días de anticipación.</p></div></div><label class="field date-field"><span>Fecha de la cita</span><input type="date" id="booking-date" min="${dateMin}" max="${dateMax}" value="${esc(state.date)}" required /></label>
 <div class="separator"></div><div class="section-index"><b>03</b><div><h3>Selecciona un horario</h3><p>${state.slotLoading?'Consultando disponibilidad…':`${open} horarios disponibles para este día`}</p></div></div>
 ${state.slotLoading?'<div class="slot-loading">Buscando horarios disponibles...</div>':state.slots.length?`<div class="slot-grid">${state.slots.map(s=>`<button type="button" class="time-slot ${s.available?'':'unavailable'} ${state.time===s.time?'selected':''}" data-time="${esc(s.time)}" ${!s.available?'disabled aria-label="Horario ocupado"':''}>${esc(s.time)}</button>`).join('')}</div><div class="slot-legend"><span><i class="legend-dot available"></i>Horarios libres en la base de datos</span></div>`:'<p class="muted slot-loading">Elige una fecha válida para ver los horarios.</p>'}
 </div><aside class="panel booking-summary"><div class="summary-head">${icon('calendar',22)}<h3>Resumen de tu cita</h3></div><div class="summary-rows"><div><small>Paciente</small><strong>${esc(state.user.fullName)}</strong></div><div><small>Sucursal</small><strong>${esc(selected?.name||'Sin seleccionar')}</strong></div><div><small>Fecha</small><strong>${state.date?esc(dateText(state.date)):'Sin seleccionar'}</strong></div><div><small>Horario</small><strong>${state.time?esc(state.time+' h'):'Sin seleccionar'}</strong></div></div><button type="button" class="btn btn-primary btn-full" data-action="book" ${!state.time||state.busy?'disabled':''}>Confirmar cita ${icon('arrow',17)}</button><p class="summary-note">${icon('shield',15)} Si cancelas antes de la atención, el horario vuelve a estar disponible.</p></aside></div>
 ${alert('Los horarios se consultan directamente en la API según la sucursal seleccionada. No se garantiza atención médica real; utiliza datos de prueba.','warning')}`;
}
function myAppointments(){
 const offline=navigator.onLine===false;
 const readOnly=offline||!appointmentsCurrent;
 const appointments=readOnly?savedFolios:state.appointments;
 const subtitle=readOnly?'Consulta el estado de tus citas.':'Revisa el estado de tus citas y cancela las que ya no necesites.';
 return `${heading('MIS CITAS','Historial de citas',subtitle,readOnly?'':`<a href="#/agendar" class="btn btn-primary">${icon('calendar',17)} Nueva cita</a>`)}
 ${readOnly&&appointments?alert(offline?'Sin conexión. Se muestra tu historial guardado en este dispositivo.':'Se muestra el último historial guardado en este dispositivo.'):''}
 <div class="panel appt-list">${appointments?.length?appointments.map(a=>`<article class="appointment"><div class="app-date"><strong>${esc(a.date.slice(8))}</strong><small>${esc(new Date(a.date+'T12:00:00Z').toLocaleDateString('es-MX',{month:'short',timeZone:'UTC'}))}</small></div><div class="app-body"><div class="app-top"><h3>${esc(a.branchName)}</h3>${badge(a.status)}</div><p>${icon('clock',16)} ${esc(a.time)} h <span class="bullet">·</span> ${esc(dateText(a.date))}</p><small>Folio ${esc(a.folio)}${a.hasTriage||a.triage?' · Cuestionario recibido':a.hasTriage===false||!readOnly?' · Cuestionario pendiente (opcional)':''}</small>
<div class="app-actions">
  <a
    class="btn btn-primary btn-small"
    href="#/folio/${esc(a.id)}"
  >
    ${icon('search', 16)} Consultar folio y QR
  </a>
  ${!readOnly&&a.status
==='Agendada'?`<a class="btn btn-secondary btn-small" href="#/triaje/${esc(a.id)}">${a.triage?'Revisar / actualizar':'Completar'} triaje</a><button class="btn btn-danger-ghost btn-small" type="button" data-cancel="${esc(a.id)}">Cancelar cita</button>`:!readOnly&&a.triage?'<span class="small-muted">Cuestionario registrado</span>':''}</div></div></article>`).join(''):`<div class="empty-state">${icon('calendar',38)}<h3>${appointments?'Aún no tienes citas':offline?'No hay un historial guardado':'Historial pendiente de cargar'}</h3>${readOnly?(appointments?'':'<p>Conéctate a internet para cargar tus citas.</p>'):`<p>Elige una sucursal y un horario para crear tu primera cita.</p><a class="btn btn-primary" href="#/agendar">Agendar ahora ${icon('arrow',16)}</a>`}</div>`}</div>`;
}
const QUESTIONS=[['chestPain','Dolor fuerte en el pecho'],['breathingDifficulty','Dificultad para respirar'],['unconscious','Pérdida de conciencia'],['fever','Fiebre'],['severePain','Dolor intenso'],['dizziness','Mareo']];
function triagePage(id){
 const a=state.appointments.find(a=>a.id===id);if(!a)return `${heading('CUESTIONARIO','Cita no encontrada','Regresa a tu historial.')}<a href="#/citas" class="btn btn-secondary">Mis citas</a>`;
 const answers=a.triage?.answers||{};
 return `${heading('CUESTIONARIO OPCIONAL','Información de triaje','Estas respuestas se mostrarán al personal administrativo junto con tu cita.',`<a href="#/citas" class="btn btn-secondary">Volver a mis citas</a>`)}
 ${alert('Este cuestionario solo registra información, no genera un diagnóstico ni un nivel de urgencia. Ante síntomas graves busca atención inmediata.', 'warning')}
 <div class="panel triage-card"><div class="triage-context"><strong>${esc(a.branchName)}</strong><span>${esc(dateText(a.date))} · ${esc(a.time)} h</span>${badge(a.status)}</div>
 ${a.status!=='Agendada'?'<p>Este cuestionario ya no se puede modificar porque la cita comenzó, finalizó o se canceló.</p>':`<form id="triage-form" data-id="${esc(a.id)}"><h3>¿Presentas alguno de estos síntomas?</h3><div class="question-grid">${QUESTIONS.map(([key,label])=>`<label class="question"><input type="checkbox" name="${key}" ${answers[key]?'checked':''}/><span>${esc(label)}</span></label>`).join('')}</div><div class="form-columns">${field('systolic','Presión sistólica (opcional)','number','min="40" max="300"',answers.systolic??'')}${field('diastolic','Presión diastólica (opcional)','number','min="40" max="300"',answers.diastolic??'')}</div><label class="field"><span>Describe brevemente tus síntomas (opcional)</span><textarea name="description" maxlength="400" rows="4" placeholder="Escribe solo información ficticia para esta demostración">${esc(answers.description||'')}</textarea></label><button class="btn btn-primary" type="submit">Guardar cuestionario ${icon('check',17)}</button></form>`}
 ${a.triage?`<div class="triage-result">${badge('Recibido')} <strong>${esc(a.triage.title)}</strong><p>${esc(a.triage.message)}</p></div>`:''}</div>`;
}
function admin(){
 const a=state.appointments;const today=localDay();const all=a.length;
 const branchIds=new Set(state.branches.map(branch=>String(branch.id)));
 const selectedBranch=state.branches.find(branch=>String(branch.id)===state.adminBranch);
 const branchNameKey=name=>String(name??'').normalize('NFC').trim().replace(/\s+/g,' ').toLocaleLowerCase('es-MX');
 const selectedBranchName=branchNameKey(selectedBranch?.name);
 const filtered=a.filter(appointment=>{
  const matchesStatus=state.adminFilter==='Todas'||appointment.status===state.adminFilter;
  const branchId=String(appointment.branchId??'').trim();
  const matchesBranch=state.adminBranch==='todas'||(branchIds.has(branchId)
   ? branchId===state.adminBranch
   : selectedBranchName!==''&&branchNameKey(appointment.branchName)===selectedBranchName);
  return matchesStatus&&matchesBranch;
 });
 const selectedSummary=a.find(x=>x.id===state.adminSelected);
 const selected=state.adminDetails?.id===state.adminSelected
  ? {...state.adminDetails,status:selectedSummary?.status??state.adminDetails.status}
  : selectedSummary;
 return `${heading('PANEL ADMINISTRATIVO','Consulta de citas','Visualiza horarios, estados y la información de triaje de los pacientes.',`<button class="btn btn-secondary" type="button" data-action="refresh">${icon('refresh',17)} Actualizar</button>`)}
 ${alert('Acceso de solo lectura: el administrador puede consultar los estados registrados en PostgreSQL, pero no agendar, editar ni cancelar citas.','info')}
 <div class="metric-grid admin-metrics"><div class="metric"><div class="metric-icon teal">${icon('calendar')}</div><small>Total de citas</small><strong>${all}</strong></div><div class="metric"><div class="metric-icon blue">${icon('clock')}</div><small>En proceso</small><strong>${a.filter(x=>x.status==='En proceso').length}</strong></div><div class="metric"><div class="metric-icon purple">${icon('check')}</div><small>Finalizadas</small><strong>${a.filter(x=>x.status==='Finalizada').length}</strong></div><div class="metric"><div class="metric-icon coral">${icon('x')}</div><small>Canceladas</small><strong>${a.filter(x=>x.status==='Cancelada').length}</strong></div></div>
 <div class="panel table-panel"><div class="table-toolbar"><div><h3>Registro de citas</h3><p>${a.filter(x=>x.date===today).length} programadas para hoy · ${filtered.length} resultados en el filtro</p></div><div class="filters"><label>Estado <select id="admin-status">${['Todas','Agendada','En proceso','Finalizada','Cancelada'].map(s=>`<option ${s===state.adminFilter?'selected':''}>${s}</option>`).join('')}</select></label><label>Sucursal <select id="admin-branch"><option value="todas">Todas</option>${state.branches.map(b=>`<option value="${esc(b.id)}" ${state.adminBranch===String(b.id)?'selected':''}>${esc(b.name)}</option>`).join('')}</select></label></div></div>
 <div class="table-scroll"><table class="appointments-table"><thead><tr><th>Paciente / Folio</th><th>Sucursal</th><th>Fecha</th><th>Horario</th><th>Estado</th><th>Triaje</th></tr></thead><tbody>${filtered.map(x=>`<tr><td><strong>${esc(x.patientName)}</strong><small>${esc(x.folio)}</small></td><td>${esc(x.branchName)}</td><td>${esc(dateText(x.date))}</td><td>${esc(x.time)} h</td><td>${badge(x.status)}</td><td><button class="btn btn-secondary btn-small" type="button" data-detail="${esc(x.id)}">${x.hasTriage||x.triage?'Ver triaje':'Ver detalle'}</button></td></tr>`).join('')||'<tr><td colspan="6" class="table-empty">No hay citas que coincidan con los filtros.</td></tr>'}</tbody></table></div></div>
 ${selected?`<div class="modal-backdrop" id="details-overlay"><section class="detail-modal" role="dialog" aria-modal="true" aria-label="Detalles de la cita"><div class="modal-head"><div><div class="eyebrow">DETALLE DEL PACIENTE</div><h2>${esc(selected.patientName)}</h2></div><button type="button" class="icon-button" data-action="close-detail" aria-label="Cerrar">${icon('x')}</button></div><div class="modal-rows"><div><small>Correo</small><strong>${esc(selected.patientEmail)}</strong></div><div><small>Sucursal</small><strong>${esc(selected.branchName)}</strong></div><div><small>Fecha y hora</small><strong>${esc(dateText(selected.date))} · ${esc(selected.time)} h</strong></div><div><small>Estado de cita</small>${badge(selected.status)}</div></div><div class="modal-triage"><h3>Información del triaje</h3>${selected.triage?`<p class="muted"><strong>${esc(selected.triage.title)}</strong> · ${esc(selected.triage.level)}</p><div class="answers">${QUESTIONS.map(([key,label])=>`<div><span>${esc(label)}</span><strong>${selected.triage.answers[key]?'Sí':'No'}</strong></div>`).join('')}<div><span>Presión arterial (declarada)</span><strong>${selected.triage.answers.systolic??'—'} / ${selected.triage.answers.diastolic??'—'}</strong></div><div><span>Observaciones</span><strong>${esc(selected.triage.answers.description||'Sin observaciones')}</strong></div></div>`:'<p class="muted">El paciente todavía no ha completado el cuestionario opcional.</p>'}</div><button type="button" class="btn btn-secondary btn-full" data-action="close-detail">Cerrar</button></section></div>`:''}`;
}
function nearby(){
 const p=state.places;
 const mapsUrl=p?.mapsUrl||'https://www.google.com/maps/search/?api=1&query=cl%C3%ADnicas%20m%C3%A9dicas';
 const results=p?.enabled
  ? `<div class="place-list">${p.places.length?p.places.map(place=>`
    <div>
     <a href="${esc(googleUrl(place.mapsUrl))}" target="_blank" rel="noopener noreferrer" class="place">
      <span>${icon('cross',20)}</span><div><strong>${esc(place.name)}</strong><small>${esc(place.address)}</small></div>${icon('external',18)}
     </a>
     ${(place.attributions??[]).filter(item=>item.provider).map(({provider,providerUri})=>{
      const url=URL.parse(providerUri??'');
      const source=url?.protocol==='https:'
       ? `<a href="${esc(url.href)}" target="_blank" rel="noopener noreferrer">${esc(provider)}</a>`
       : esc(provider);
      return `<small class="muted">${source}</small>`;
     }).join(' ')}
    </div>`).join(''):'<p class="muted">Google Maps no encontr? cl?nicas m?dicas en un radio de 5 km.</p>'}
    <p class="muted">Google Maps</p></div>`
  : p ? alert(p.error||'La b?squeda dentro de FilaCero a?n no est? configurada. Puedes buscar en Google Maps.','warning') : '';
 return `${heading('CL?NICAS CERCANAS','Encuentra atenci?n cerca de ti','Busca cl?nicas m?dicas y consultorios en un radio de 5 km.')}
 <div class="panel nearby-panel"><div class="nearby-top"><div class="nearby-icon">${icon('pin',32)}</div><div><h2>Buscar en mi ubicaci?n</h2><p>Con tu permiso, enviamos tu ubicaci?n a Google Maps para realizar la b?squeda.</p></div><button class="btn btn-primary" type="button" data-action="nearby" ${state.placesBusy?'disabled':''}>${state.placesBusy?'Buscando?':'Ver cl?nicas cercanas'} ${icon('search',16)}</button></div>
 ${results}<a class="btn btn-secondary" target="_blank" rel="noopener noreferrer" href="${esc(googleUrl(mapsUrl))}">${p?'Abrir resultados en Google Maps':'Buscar directamente en Google Maps'} ${icon('external',16)}</a>
 </div>`;
}
function googleUrl(url){try{const u=new URL(url);return u.protocol==='https:'&&(u.hostname==='www.google.com'||u.hostname==='maps.google.com')?u.href:'https://www.google.com/maps/search/?api=1&query=cl%C3%ADnicas';}catch{return 'https://www.google.com/maps/search/?api=1&query=cl%C3%ADnicas';}}
function render(){
 if(state.loading){$('#app').innerHTML='<div class="loading-screen"><span class="brand-icon">'+icon('cross',28)+'</span><strong>Cargando FilaCero...</strong></div>';return;}
 if(!state.user){$('#app').innerHTML=auth();return;}
 let r=route();if(state.user.role==='admin'){if(r!=='admin'){location.hash='#/admin';r='admin';}} else if(r==='admin'||r==='login'||r==='registro'){location.hash='#/inicio';r='inicio';}
 const folioId=r.startsWith('folio/')?r.split('/')[1]:selectedFolioId;
 if(state.user.role==='usuario'&&r.startsWith('folio/')&&folioId!==selectedFolioId&&folioAppointments().some(a=>a.id===folioId)){
  selectedFolioId=folioId;
  persistFolios();
 }
 
const view =
  state.user.role === 'admin' ? admin() :
  r === 'agendar' ? booking() :
  r === 'citas' ? myAppointments() :
  (r === 'folio' || r.startsWith('folio/')) ?
    folioPage({
      id: folioId,
      appointments: folioAppointments(),
      offline: navigator.onLine===false,
      esc,
      dateText,
      badge,
      icon
    }) :
  r === 'cercanas' ? nearby() :
  r.startsWith('triaje/') ?
    triagePage(r.split('/')[1]) :
  patientHome();

 $('#app').innerHTML=shell(view);
 document.title=`${state.user.role==='admin'?'Administración':r==='agendar'?'Agendar cita':r==='citas'?'Mis citas':(r==='folio'||r.startsWith('folio/'))?'Consultar folio':'FilaCero'} · FilaCero`;
}
let refreshVersion=0;
let refreshingAppointments=false;
async function refresh({background=false}={}){
 const user=state.user;
 if(!user||navigator.onLine===false||(background&&refreshingAppointments))return;
 const version=++refreshVersion;
 refreshingAppointments=true;
 let response;
 try{
  response=await api(user.role==='admin'?'/api/admin/appointments':'/api/appointments/mine',{signal:AbortSignal.timeout(15000)});
 }catch(err){
  if(!background&&version===refreshVersion&&state.user===user&&user.role==='usuario'){
   appointmentsCurrent=false;
   if(route()==='citas')render();
  }
  throw err;
 }finally{
  if(version===refreshVersion)refreshingAppointments=false;
 }
 if(version===refreshVersion&&state.user===user){
  if(background&&appointmentsCurrent&&JSON.stringify(state.appointments)===JSON.stringify(response.appointments))return;
  state.appointments=response.appointments;
  appointmentsCurrent=true;
  saveFolios();
  if(background&&!showsAppointments())return;
  render();
 }
}
function showsAppointments(){
 const page=route();
 return ['inicio','citas','admin','folio'].includes(page)||page.startsWith('folio/');
}
function refreshVisibleAppointments(){
 if(!state.loading&&!state.busy&&document.visibilityState==='visible'&&showsAppointments())
  void refresh({background:true}).catch(()=>{});
}
setInterval(refreshVisibleAppointments,15000);
document.addEventListener('visibilitychange',refreshVisibleAppointments);
async function loadSlots(){
 if(!state.branchId||!state.date)return;
 state.slotLoading=true;state.time='';render();
 try{state.slots=(await api(`/api/slots?branchId=${encodeURIComponent(state.branchId)}&date=${encodeURIComponent(state.date)}`)).slots;}
 catch(err){state.slots=[];e(err.message);}
 finally{state.slotLoading=false;render();}
}
async function openSession(user,message){
 setSessionProfile(user);state.appointments=[];state.slots=[];state.adminSelected=null;
 if(!state.branches.length){
  try { state.branches=(await api('/api/branches')).branches; }
  catch(err){ e(err.message); }
 }
 state.date=localDay();state.branchId=state.branches[0]?.id||'';state.time='';
 if(user.role==='admin'||!(route()==='folio'||route().startsWith('folio/')))
  location.hash=`#/${user.role==='admin'?'admin':'inicio'}`;
 render();toast(message);
 try { await refresh(); }
 catch(err){ e(err.message); }
}
async function authenticate(data){
 const {user}=await api('/api/auth/login',{method:'POST',body:JSON.stringify(data)});
 await openSession(user,'Sesión iniciada correctamente.');
}
let registrationRetry;
async function sendRegistration(){
 if(state.loading||state.user||!registration.pending||navigator.onLine===false)return;
 clearTimeout(registrationRetry);
 if(state.busy){
  registrationRetry=setTimeout(sendRegistration,30000);
  return;
 }
 state.busy=true;
 const {data:{fullName,email,password,phone},attempted}=registration;
 const data={fullName,email,password,...(phone?{phone}:{})};
 saveRegistration({...registration,attempted:true});
 if(route()==='registro')render();
 const post=(path,body)=>api(path,{method:'POST',body:JSON.stringify(body),signal:AbortSignal.timeout(20000)});
 try {
  if (![fullName,email,password].every(value=>typeof value==='string'&&value.trim()))
   throw Object.assign(new Error('Completa el nombre, el correo y la contraseña para registrarte.'),{status:422});
  let result;
  try { result=await post('/api/auth/register',data); }
  catch(err){
   if(!attempted||err.status!==409)throw err;
   // A previous request may have created the account before its response was lost.
   try { result=await post('/api/auth/login',{email:data.email,password:data.password}); }
   catch(loginError){ throw loginError.status===401||loginError.status===403?err:loginError; }
  }
  if(!result.user)throw new Error('No se recibió la confirmación del registro.');
  saveRegistration({data:{},pending:false,attempted:false});
  await openSession(result.user,'Cuenta creada. Ya puedes agendar tu cita.');
 } catch(err){
  if(!err.status||err.status>=500||[408,429].includes(err.status)){
   registrationRetry=setTimeout(sendRegistration,30000);
  }else{
   saveRegistration({...registration,pending:false,attempted:false});
   e(err.message);
  }
 } finally {
  state.busy=false;
  if(route()==='registro')render();
 }
}
async function logout(){await api('/api/auth/logout',{method:'POST',body:'{}'});setSessionProfile(null);state.appointments=[];state.places=null;state.adminSelected=null;state.adminDetails=null;state.mobileMenu=false;location.hash='#/login';render();toast('Sesión cerrada.');}
async function book(){
 if(!state.branchId||!state.date||!state.time){e('Selecciona una sucursal, una fecha y un horario.');return;}
 if(!$('#booking-date').reportValidity())return;
 const result=await api('/api/appointments',{method:'POST',body:JSON.stringify({branchId:state.branchId,date:state.date,time:state.time})});
 saveFolios([result.appointment,...folioAppointments().filter(a=>a.id!==result.appointment.id)]);
 state.appointments.unshift(result.appointment);state.time='';location.hash='#/citas';render();toast(`¡Cita ${result.appointment.folio} confirmada!`);
}
async function cancelAppointment(id){
 if(!window.confirm('¿Seguro que deseas cancelar esta cita? El horario volverá a estar disponible.'))return;
 const {appointment}=await api(`/api/appointments/${id}/cancel`,{method:'PATCH',body:'{}'});
 const updateStatus=a=>a.id===id?{...a,status:appointment?.status??'Cancelada'}:a;
 saveFolios(folioAppointments().map(updateStatus));
 state.appointments=state.appointments.map(updateStatus);
 render();
 await refresh();toast('Cita cancelada. El horario está nuevamente disponible.');
}
async function submitTriage(form){
 const v=new FormData(form),id=form.dataset.id;
 const payload=Object.fromEntries(QUESTIONS.map(([key])=>[key,v.has(key)]));
 for(const key of ['systolic','diastolic','description']){
  const value=v.get(key)?.trim();
  if(value)payload[key]=value;
 }
 const result=await api(`/api/appointments/${id}/triage`,{method:'POST',body:JSON.stringify(payload)});
 state.appointments=state.appointments.map(a=>a.id===id?result.appointment:a);
 saveFolios(folioAppointments().map(a=>a.id===id?result.appointment:a));
 render();toast('Cuestionario de triaje guardado.');
 // La API guarda las respuestas; no asignamos un nivel médico automáticamente.
}
async function lookupNearby(){
 if(!navigator.geolocation){e('Tu navegador no permite usar la ubicación. Puedes abrir Google Maps directamente.');return;}
 state.placesBusy=true;render();
 navigator.geolocation.getCurrentPosition(async ({coords})=>{
   try{
    if(!Number.isFinite(coords?.latitude)||!Number.isFinite(coords?.longitude))
     throw new Error('No se pudo obtener una ubicación válida.');
    state.places=await api(`/api/places/nearby?lat=${encodeURIComponent(coords.latitude)}&lng=${encodeURIComponent(coords.longitude)}`);
   }catch(err){e(err.message);state.places={enabled:false,error:err.message};}
   finally{state.placesBusy=false;render();}
 },()=>{state.placesBusy=false;render();e('No se autorizó la ubicación. Puedes buscar clínicas directamente en Google Maps.');},{enableHighAccuracy:false,timeout:10000,maximumAge:120000});
}
async function handleAction(btn){
 const action=btn.dataset.action;
 if(action==='menu'){state.mobileMenu=!state.mobileMenu;render();return;}
 if(action==='close-detail'){state.adminSelected=null;state.adminDetails=null;render();return;}
 if(action==='nearby'){await lookupNearby();return;}
 if(state.busy)return;state.busy=true;btn.disabled=true;
 try{if(action==='logout')await logout();else if(action==='book')await book();else if(action==='refresh'){await refresh();toast('Citas actualizadas.');}}
 catch(err){e(err.message);if(action==='book')await loadSlots();}
 finally{state.busy=false;btn.disabled=false;}
}
document.addEventListener('click',async event=>{
 if(event.target.id==='edit-registration'){
  clearTimeout(registrationRetry);
  saveRegistration({...registration,pending:false});
  render();
  return;
 }
 const action=event.target.closest('[data-action]');if(action){event.preventDefault();await handleAction(action);return;}
 const branch=event.target.closest('[data-branch]');if(branch){state.branchId=branch.dataset.branch;await loadSlots();return;}
 const time=event.target.closest('[data-time]');if(time&&!time.disabled){state.time=time.dataset.time;render();return;}
 const cancel=event.target.closest('[data-cancel]');if(cancel){try{await cancelAppointment(cancel.dataset.cancel);}catch(err){e(err.message);}return;}
 const detail=event.target.closest('[data-detail]');if(detail){try{state.adminSelected=detail.dataset.detail;state.adminDetails=null;const result=await api(`/api/admin/appointments/${encodeURIComponent(detail.dataset.detail)}`);state.adminDetails=result.appointment;render();}catch(err){state.adminSelected=null;e(err.message);}return;}
 if(event.target.id==='details-overlay'){state.adminSelected=null;state.adminDetails=null;render();}
 if(event.target.closest('.nav-link')){state.mobileMenu=false;}
});
document.addEventListener('change',async event=>{
 if(event.target.id==='booking-date'){state.date=event.target.value;await loadSlots();}
 if(event.target.id==='admin-status'){state.adminFilter=event.target.value;render();}
 if(event.target.id==='admin-branch'){state.adminBranch=event.target.value;render();}
});
document.addEventListener('input',event=>{
 const form=event.target.form;
 if(form?.id!=='register-form'||registration.pending)return;
 saveRegistration({data:Object.fromEntries(new FormData(form)),pending:false,attempted:false});
 $('#registration-storage').hidden=registrationStorageAvailable;
});
document.addEventListener('submit',async event=>{
 const form=event.target;
 if(form.id==='folio-search-form'){
  event.preventDefault();
  if(!state.user||state.user.role==='admin')return;
  const buscado=String(new FormData(form).get('folio')||'').trim().toUpperCase();
  const cita=folioAppointments().find(a=>String(a.folio||'').toUpperCase()===buscado);
  if(!cita){e('No se encontró ese folio entre tus citas.');return;}
  location.hash=`#/folio/${encodeURIComponent(cita.id)}`;
  return;
 }
 if(!['register-form','login-form','triage-form'].includes(form.id))return;
 event.preventDefault();if(state.busy)return;
 if(form.id==='register-form'){
  if(registration.pending)return;
  saveRegistration({...registration,data:Object.fromEntries(new FormData(form)),pending:true});
  render();
  await sendRegistration();
  return;
 }
 state.busy=true;
 const btn=form.querySelector('[type=submit]');if(btn)btn.disabled=true;
 try{if(form.id==='triage-form')await submitTriage(form);else await authenticate(Object.fromEntries(new FormData(form).entries()));}
 catch(err){e(err.message);if(err.fields){const field=form.querySelector(`[name="${Object.keys(err.fields)[0]}"]`);field?.focus();}}
 finally{state.busy=false;if(btn)btn.disabled=false;}
});
window.addEventListener('online',async ()=>{
 if(state.loading)return;
 if(state.user)await syncSession();
 await sendRegistration();
});
window.addEventListener('offline',()=>{
 appointmentsCurrent=false;
 if(route()==='citas'||route()==='folio'||route().startsWith('folio/'))render();
});
window.addEventListener('hashchange',()=>{state.mobileMenu=false;render();window.scrollTo(0,0);if(state.user?.role==='usuario'&&route()==='agendar'&&!state.slotLoading)loadSlots();else if(state.user&&(route()==='citas'||route()==='admin'||route()==='folio'||route().startsWith('folio/')))refresh().catch(err=>e(err.message));});
window.addEventListener('keydown',event=>{if(event.key==='Escape'&&state.adminSelected){state.adminSelected=null;state.adminDetails=null;render();}});
let syncingSession=false;
async function syncSession(){
 if(syncingSession||navigator.onLine===false)return;
 syncingSession=true;
 const previousUser=state.user;
 try{
  const options={signal:AbortSignal.timeout(15000),cache:'no-store'};
  const [config,me,branches]=await Promise.allSettled([api('/api/config',options),api('/api/auth/me',options),api('/api/branches',options)]);
  if(state.user!==previousUser)return;
  if(me.status==='fulfilled'&&Object.hasOwn(me.value,'user')){
   if(previousUser&&(me.value.user?.id!==previousUser.id||me.value.user?.role!==previousUser.role)){
    state.appointments=[];state.slots=[];state.adminSelected=null;state.adminDetails=null;
   }
   setSessionProfile(me.value.user);
  }
  if(config.status==='fulfilled')state.config=config.value;
  if(branches.status==='fulfilled'){
   state.branches=branches.value.branches;
   if(!state.branches.some(branch=>branch.id===state.branchId))state.branchId=state.branches[0]?.id||'';
  }
  if(state.user&&registration.pending&&state.user.email?.toLowerCase()===registration.data.email?.trim().toLowerCase())
   saveRegistration({data:{},pending:false,attempted:false});
  if([config,me,branches].some(result=>result.status==='rejected')&&!state.user&&!registration.pending&&route()!=='registro')
   e('No fue posible conectar con el servidor.');
 }finally{
  syncingSession=false;
  state.loading=false;
  render();
 }
 if(state.user){
  if(state.user.role==='usuario'&&route()==='agendar')void loadSlots();
  try { await refresh(); } catch(err){ e(err.message); }
 }
}
(async()=>{
 state.date=localDay();
 if(state.user||navigator.onLine===false){state.loading=false;render();}
 await syncSession();
 void sendRegistration();
 if('serviceWorker' in navigator){try{await navigator.serviceWorker.register('/sw.js');}catch(err){console.warn('PWA:',err);}}
})();
