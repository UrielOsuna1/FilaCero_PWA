import {randomUUID} from 'node:crypto';
export const TIME_ZONE = 'America/Hermosillo';
export const BRANCHES = [
  {id:'centro',name:'Sucursal Centro',location:'Ciudad Obregón, Sonora',description:'Unidad demostrativa · Centro'},
  {id:'norte',name:'Sucursal Norte',location:'Ciudad Obregón, Sonora',description:'Unidad demostrativa · Norte'},
  {id:'sur',name:'Sucursal Sur',location:'Ciudad Obregón, Sonora',description:'Unidad demostrativa · Sur'}
];
export const SLOTS = Array.from({length:16},(_,i)=>`${String(9+Math.floor(i/2)).padStart(2,'0')}:${i%2?'30':'00'}`);
const formatDate = (d) => new Intl.DateTimeFormat('en-CA',{timeZone:TIME_ZONE,year:'numeric',month:'2-digit',day:'2-digit'}).format(d);
const formatTime = (d) => new Intl.DateTimeFormat('en-GB',{timeZone:TIME_ZONE,hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(d);
export const localNow = (now = new Date()) => ({date:formatDate(now),time:formatTime(now)});
export function validDate(date, now=new Date()) {
  if(!/^\d{4}-\d{2}-\d{2}$/.test(String(date)))return false;
  const epoch=Date.parse(`${date}T00:00:00Z`);
  if(!Number.isFinite(epoch)||new Date(epoch).toISOString().slice(0,10)!==date)return false;
  const today=localNow(now).date;
  return date>=today && epoch-Date.parse(`${today}T00:00:00Z`)<=30*86400000;
}
export function statusOf(a,now=new Date()) {
  if(a.status==='Cancelada')return 'Cancelada';
  const local=localNow(now);const endMinutes=Number(a.time.slice(0,2))*60+Number(a.time.slice(3))+30;
  const currentMinutes=Number(local.time.slice(0,2))*60+Number(local.time.slice(3));
  if(a.date<local.date || (a.date===local.date && currentMinutes>=endMinutes))return 'Finalizada';
  if(a.date===local.date && local.time>=a.time)return 'En proceso';
  return 'Agendada';
}
export class AppointmentStore {
  constructor(){this.appointments=new Map();this.number=1;}
  serial(a,now=new Date()){return a?{...a,status:statusOf(a,now)}:null;}
  listForUser(id,now=new Date()) {return [...this.appointments.values()].filter(a=>a.userId===id).map(a=>this.serial(a,now)).sort((a,b)=>`${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`));}
  listAll(now=new Date()){return [...this.appointments.values()].map(a=>this.serial(a,now)).sort((a,b)=>`${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));}
  slots(branchId,date,now=new Date()) {
    if(!BRANCHES.some(b=>b.id===branchId)||!validDate(date,now))return null;
    const {date:today,time:clock}=localNow(now);
    return SLOTS.map(time=>({
      time,available:!(date===today&&time<=clock) && ![...this.appointments.values()].some(a=>a.branchId===branchId&&a.date===date&&a.time===time&&a.status!=='Cancelada')
    }));
  }
  book(user,branchId,date,time,now=new Date()) {
    const options=this.slots(branchId,date,now);
    if(!options)throw Object.assign(new Error('Elige una sucursal y una fecha válida dentro de los próximos 30 días.'),{status:422});
    const option=options.find(s=>s.time===time);
    if(!option)throw Object.assign(new Error('Selecciona uno de los horarios disponibles.'),{status:422});
    if(!option.available)throw Object.assign(new Error('Ese horario acaba de ocuparse. Elige otro.'),{status:409});
    // Sin esperas ni operaciones de I/O entre revisar y reservar: evita duplicados en el proceso Node.
    const prior=[...this.appointments.values()].find(a=>a.userId===user.id && a.date===date && statusOf(a,now)!=='Cancelada');
    if(prior)throw Object.assign(new Error('Ya tienes una cita para esa fecha. Puedes elegir otro día.'),{status:409});
    const branch=BRANCHES.find(b=>b.id===branchId);
    const a={id:randomUUID(),folio:`FC-${String(this.number++).padStart(4,'0')}`,userId:user.id,patientName:user.fullName,patientEmail:user.email,branchId,branchName:branch.name,date,time,status:'Agendada',createdAt:now.toISOString(),cancelledAt:null,triage:null};
    this.appointments.set(a.id,a);return this.serial(a,now);
  }
  cancel(userId,appointmentId,now=new Date()) {
    const a=this.appointments.get(appointmentId);
    if(!a || a.userId!==userId)return {error:'Cita no encontrada.',status:404};
    if(statusOf(a,now)!=='Agendada')return {error:'Solo puedes cancelar una cita que todavía no haya comenzado.',status:409};
    a.status='Cancelada';a.cancelledAt=now.toISOString();return {appointment:this.serial(a,now)};
  }
  saveTriage(userId,appointmentId,triage,now=new Date()) {
    const a=this.appointments.get(appointmentId);
    if(!a||a.userId!==userId)return {error:'Cita no encontrada.',status:404};
    if(statusOf(a,now)!=='Agendada')return {error:'El cuestionario sólo puede completarse antes de la cita.',status:409};
    a.triage=triage;return {appointment:this.serial(a,now)};
  }
}
