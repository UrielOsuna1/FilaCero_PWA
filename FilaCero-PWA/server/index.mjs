import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {cookieValue} from './auth.mjs';
import {validateAccount} from './accounts.mjs';
import {validDate} from './appointments.mjs';
import {createApiClient, ApiError, normalizeUser, normalizeAppointment, normalizeAdmin,
  shortTime, toTriageRequest, searchNearbyClinics, normalizeTriage, apiBaseUrl} from './api-client.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../web');
const IS_PROD = process.env.NODE_ENV === 'production';
// En Railway se configuran las variables en el servicio. No leer un .env local en producción.
if (!IS_PROD) try {
  const raw = await fs.readFile(path.resolve(ROOT, '../.env'), 'utf8');
  for (const line of raw.split(/\r?\n/)) {
    const m = /^([A-Z][A-Z_0-9]*)=(.*)$/.exec(line.trim());
    if (m && !(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
} catch { /* .env opcional */ }
const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || (IS_PROD ? '0.0.0.0' : '127.0.0.1');
const apiBase = apiBaseUrl();
if (IS_PROD && !apiBase.startsWith('https://'))
  throw new Error('En producción, API_BASE_URL debe usar HTTPS.');
const upstream = createApiClient(apiBase);
const MIME = {'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8',
  '.js':'text/javascript; charset=utf-8','.json':'application/json; charset=utf-8',
  '.webmanifest':'application/manifest+json','.png':'image/png','.svg':'image/svg+xml','.ico':'image/x-icon'};
const rateBucket = new Map();
function limited(req, scope, max=12, windowMs=60000) {
  const key = `${req.socket.remoteAddress}:${scope}`;
  const now=Date.now(), previous=rateBucket.get(key);
  if (!previous || previous.until < now) {rateBucket.set(key,{hits:1,until:now+windowMs});return false;}
  previous.hits++;return previous.hits>max;
}
function json(res, status, body, headers={}) {
  res.writeHead(status, {'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store',
    'X-Content-Type-Options':'nosniff',...headers});
  res.end(JSON.stringify(body));
}
const error = (res,status,message,fields) => json(res,status,{error:message,...(fields?{fields}:{})});
async function bodyJson(req) {
  const chunks=[];let size=0;
  for await (const chunk of req) {size+=chunk.length;
    if (size>16000) throw new ApiError('Solicitud demasiado grande.',413);
    chunks.push(chunk);
  }
  let data;
  try{data=JSON.parse(Buffer.concat(chunks).toString('utf8'));}
  catch{throw new ApiError('Envía un JSON válido.',400);}
  if (!data || typeof data !== 'object' || Array.isArray(data))
    throw new ApiError('Envía un objeto JSON con los datos del formulario.',400);
  return data;
}
function validateFields(fields) {
  const message=Object.values(fields)[0];
  if (message) throw new ApiError(message,422,fields);
}
const cookie = token => `fc_token=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Strict; Max-Age=7200${IS_PROD?'; Secure':''}`;
const expiredCookie = () => `fc_token=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0${IS_PROD?'; Secure':''}`;
const tokenFrom = req => { try{return decodeURIComponent(cookieValue(req.headers.cookie,'fc_token'));}catch{return '';} }; 
async function requireUser(req, role) {
  const token = tokenFrom(req);
  if (!token) throw new ApiError('Debes iniciar sesión para continuar.',401);
  // Verificación REAL de la firma y caducidad se realiza en la API .NET; nunca confiar en claims enviados por el navegador.
  const me = await upstream('/api/auth/yo', {token});
  const user = normalizeUser(me);
  if (user.role !== role) throw new ApiError('Tu cuenta no tiene permiso para realizar esta acción.',403);
  return {token,user};
}
const getMine = async ({token,user}) => {
  const list=await upstream('/api/citas/mias',{token});
  const now=new Date();
  return list.map(c=>normalizeAppointment(c,user,now));
};
async function api(req,res,url) {
  const m=req.method,p=url.pathname;
  if (p==='/api/health' && m==='GET') {
    const db=await upstream('/api/salud/bd');
    return json(res,200,{ok:true,storage:'postgresql',database:db.baseDatos,timeZone:'America/Hermosillo'});
  }
  if (p==='/api/config' && m==='GET') return json(res,200,{demo:false,storage:'postgresql',timeZone:'America/Hermosillo'});
  if (p==='/api/auth/register' && m==='POST') {
    if (limited(req,'register',7)) throw new ApiError('Demasiados intentos. Intenta más tarde.',429);
    const d=await bodyJson(req);
    const {errors,value}=validateAccount(d);
    validateFields(errors);
    const credentials={correo:value.email,contrasena:value.password};
    await upstream('/api/auth/registro',{method:'POST',body:{nombreCompleto:value.fullName,
      ...credentials,...(value.phone?{telefono:value.phone}:{})}});
    const auth=await upstream('/api/auth/login',{method:'POST',body:credentials});
    return json(res,201,{user:normalizeUser(auth.usuario)},{'Set-Cookie':cookie(auth.token)});
  }
  if (p==='/api/auth/login' && m==='POST') {
    if (limited(req,'login',12)) throw new ApiError('Demasiados intentos de inicio de sesión.',429);
    const d=await bodyJson(req);
    const email=typeof d.email==='string'?d.email.trim():'';
    const fields={};
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fields.email='Escribe un correo electrónico válido.';
    if (typeof d.password!=='string'||!d.password.trim()) fields.password='Escribe tu contraseña.';
    validateFields(fields);
    const auth=await upstream('/api/auth/login',{method:'POST',body:{correo:email,contrasena:d.password}});
    return json(res,200,{user:normalizeUser(auth.usuario)},{'Set-Cookie':cookie(auth.token)});
  }
  if (p==='/api/auth/logout' && m==='POST') return json(res,200,{ok:true},{'Set-Cookie':expiredCookie()});
  if (p==='/api/auth/me' && m==='GET') {
    const token=tokenFrom(req);
    if (!token) return json(res,200,{user:null});
    try {return json(res,200,{user:normalizeUser(await upstream('/api/auth/yo',{token}))});}
    catch (err) {
      if (err.status===401 || err.status===403) return json(res,200,{user:null},{'Set-Cookie':expiredCookie()});
      throw err;
    }
  }
  if (p==='/api/branches' && m==='GET') {
    const branches=(await upstream('/api/sucursales')).map(s=>({id:s.id,name:s.nombre,location:s.ubicacion,description:s.descripcion}));
    return json(res,200,{branches,notice:'Sucursales configuradas en PostgreSQL.'});
  }
  if (p==='/api/slots' && m==='GET') {
    const {token}=await requireUser(req,'usuario');
    const branchId=url.searchParams.get('branchId')?.trim(),date=url.searchParams.get('date');
    if (!branchId||!validDate(date)) throw new ApiError('Selecciona una sucursal y fecha válidas.',422);
    const data=await upstream(`/api/sucursales/${encodeURIComponent(branchId)}/disponibilidad?fecha=${encodeURIComponent(date)}`,{token});
    const slots=(data.horarios||[]).map(time=>({time:shortTime(time),available:true}));
    return json(res,200,{branchId,date,slots});
  }
  if (p==='/api/appointments' && m==='POST') {
    const access=await requireUser(req,'usuario');
    if (limited(req,'appointments',25)) throw new ApiError('Demasiadas solicitudes de cita.',429);
    const d=await bodyJson(req);
    const branchId=typeof d.branchId==='string'?d.branchId.trim():'';
    const fields={};
    if (!branchId) fields.branchId='Selecciona una sucursal.';
    if (typeof d.date!=='string'||!validDate(d.date)) fields.date='Selecciona una fecha válida dentro de los próximos 30 días.';
    if (typeof d.time!=='string'||!/^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.test(d.time)) fields.time='Selecciona un horario válido.';
    validateFields(fields);
    const created=await upstream('/api/citas',{method:'POST',token:access.token,
      body:{sucursalId:branchId,fecha:d.date,hora:d.time}});
    const mine=await getMine(access);
    const appointment=mine.find(a=>a.id===created.id);
    if (!appointment) throw new ApiError('La cita se guardó, pero no se pudo recuperar. Actualiza Mis citas.',502);
    return json(res,201,{appointment});
  }
  if (p==='/api/appointments/mine' && m==='GET') {
    const access=await requireUser(req,'usuario');
    return json(res,200,{appointments:await getMine(access)});
  }
  const cancel=/^\/api\/appointments\/([a-fA-F0-9-]{36})\/cancel$/.exec(p);
  if (cancel && m==='PATCH') {
    const access=await requireUser(req,'usuario');
    await upstream(`/api/citas/${cancel[1]}/cancelar`,{method:'PATCH',token:access.token});
    const appointment=(await getMine(access)).find(a=>a.id===cancel[1]);
    return json(res,200,{appointment});
  }
  const triage=/^\/api\/appointments\/([a-fA-F0-9-]{36})\/triage$/.exec(p);
  if (triage && m==='POST') {
    const access=await requireUser(req,'usuario');
    const d=await bodyJson(req);
    await upstream(`/api/citas/${triage[1]}/triaje`,{method:'PUT',token:access.token,body:toTriageRequest(d)});
    const appointment=(await getMine(access)).find(a=>a.id===triage[1]);
    if (!appointment) throw new ApiError('Se guardó el cuestionario, pero no se pudo recuperar la cita.',502);
    return json(res,200,{appointment});
  }
  if (p==='/api/admin/appointments' && m==='GET') {
    const {token}=await requireUser(req,'admin');
    const list=await upstream('/api/admin/citas',{token});
    const now=new Date();
    return json(res,200,{appointments:list.map(c=>normalizeAdmin(c,now))});
  }
  const detail=/^\/api\/admin\/appointments\/([a-fA-F0-9-]{36})$/.exec(p);
  if (detail && m==='GET') {
    const {token}=await requireUser(req,'admin');
    const data=await upstream(`/api/admin/citas/${detail[1]}`,{token});
    return json(res,200,{appointment:normalizeAdmin(data)});
  }
  if (p==='/api/places/nearby' && m==='GET') {
    await requireUser(req,'usuario');
    const latitude=url.searchParams.get('lat')?.trim(),longitude=url.searchParams.get('lng')?.trim();
    const lat=Number(latitude),lng=Number(longitude);
    if (!latitude||!longitude||!Number.isFinite(lat)||!Number.isFinite(lng)||lat< -90||lat>90||lng< -180||lng>180)
      throw new ApiError('Se requiere una ubicación válida.',422);
    if (limited(req,'places',12)) throw new ApiError('Demasiadas búsquedas. Intenta más tarde.',429);
    return json(res,200,await searchNearbyClinics(lat,lng,{apiKey:process.env.GOOGLE_PLACES_API_KEY?.trim()}));
  }
  return error(res,404,'Ruta no encontrada.');
}
async function staticFile(req,res,pathName) {
  const pathname=pathName==='/'?'/index.html':pathName;
  let safe;try{safe=path.normalize(decodeURIComponent(pathname)).replace(/^[/\\]+/,'');}catch{res.writeHead(400);res.end();return;}
  const file=path.resolve(ROOT,safe);
  if (!file.startsWith(ROOT+path.sep)) {res.writeHead(403);res.end();return;}
  try {
    const stat=await fs.stat(file);if(!stat.isFile())throw new Error('Not a file');
    const buffer=await fs.readFile(file);
    res.writeHead(200,{'Content-Type':MIME[path.extname(file)]||'application/octet-stream',
      'Content-Length':buffer.length,'Cache-Control':'no-cache','X-Content-Type-Options':'nosniff',
      'Referrer-Policy':'same-origin','X-Frame-Options':'DENY',
      'Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'"});
    if(req.method==='HEAD')res.end();else res.end(buffer);
  } catch {res.writeHead(404,{'Content-Type':'text/plain; charset=utf-8'});res.end('No encontrado');}
}
const server=http.createServer(async(req,res)=>{
  try {
    const url=new URL(req.url,`http://${req.headers.host||'localhost'}`);
    if(req.headers.origin) {
      // Un POST desde otro origen no puede usar la cookie HttpOnly de la PWA.
      const host=req.headers.host,expected=`${IS_PROD?'https':'http'}://${host}`;
      if(req.headers.origin!==expected)return error(res,403,'Origen no autorizado.');
    }
    // Healthcheck de Railway: indica que Node arrancó, sin depender de la API .NET.
    // Para comprobar también PostgreSQL, usar GET /api/health.
    if(url.pathname==='/healthz' && req.method==='GET') return json(res,200,{ok:true,service:'filacero-pwa'});
    if(url.pathname.startsWith('/api/')) return await api(req,res,url);
    if(!['GET','HEAD'].includes(req.method))return error(res,405,'Método no permitido.');
    return await staticFile(req,res,url.pathname);
  } catch (err) {
    if(err.status>=500)console.error('Error de API:',err.message);
    if(!res.headersSent)error(res,err.status||500,err.status?err.message:'Ocurrió un error interno.',err.fields);
  }
});
server.listen(PORT,HOST,()=>console.log(`FilaCero PWA http://localhost:${PORT} -> API .NET ${apiBase} -> PostgreSQL`));
const shutdown=()=>server.close();process.on('SIGINT',shutdown);process.on('SIGTERM',shutdown);
