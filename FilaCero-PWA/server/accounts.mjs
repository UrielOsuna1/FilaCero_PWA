import {randomBytes, randomUUID, scryptSync, timingSafeEqual} from 'node:crypto';

export function validateAccount(data) {
  const fullName = typeof data?.fullName === 'string' ? data.fullName.trim().replace(/\s+/g, ' ') : '';
  const email = typeof data?.email === 'string' ? data.email.trim().toLowerCase() : '';
  const password = typeof data?.password === 'string' ? data.password : '';
  const phone = typeof data?.phone === 'string' ? data.phone.replace(/[\s()-]/g, '') : '';
  const errors = {};
  if (!/^[\p{L} '.-]{5,100}$/u.test(fullName) || fullName.split(' ').length < 2) errors.fullName = 'Escribe tu nombre y apellido.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 150) errors.email = 'Escribe un correo electrónico válido.';
  if (password.length < 8 || password.length > 128) errors.password = 'La contraseña debe tener entre 8 y 128 caracteres.';
  if (data?.phone != null && (typeof data.phone !== 'string' || (data.phone.trim() && !/^\d{10}$/.test(phone)))) errors.phone = 'Usa un teléfono de 10 dígitos o deja el campo vacío.';
  return {valid: Object.keys(errors).length === 0, errors, value:{fullName,email,password,phone}};
}
export function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  return `${salt}:${scryptSync(password, salt, 64).toString('hex')}`;
}
export function verifyPassword(password, stored) {
  if (!stored || typeof password !== 'string' || password.length > 128) return false;
  const [salt, hashed] = stored.split(':');
  if (!/^[a-f0-9]{32}$/.test(salt||'') || !/^[a-f0-9]{128}$/.test(hashed||'')) return false;
  const expected = Buffer.from(hashed,'hex');
  return timingSafeEqual(scryptSync(password, salt, 64), expected);
}
export class Accounts {
  constructor({adminEmail,adminPassword}) {
    this.users = new Map(); this.byEmail = new Map();
    if(adminEmail && adminPassword) this.create({fullName:'Personal administrativo',email:adminEmail,password:adminPassword,phone:''}, 'admin');
  }
  create(data,role='usuario') {
    if(this.byEmail.has(data.email.toLowerCase())) return null;
    const user = {id:randomUUID(),fullName:data.fullName,email:data.email.toLowerCase(),phone:data.phone||'',role,passwordHash:hashPassword(data.password),createdAt:new Date().toISOString()};
    this.users.set(user.id,user);this.byEmail.set(user.email,user.id);return this.publicUser(user);
  }
  publicUser(user) {if(!user)return null;return {id:user.id,fullName:user.fullName,email:user.email,phone:user.phone,role:user.role};}
  findById(id){return this.users.get(id)||null;}
  login(email,password) {
    const user=this.findById(this.byEmail.get(String(email||'').trim().toLowerCase()));
    // A dummy hash avoids a noticeable timing difference for unknown emails.
    const stored=user?.passwordHash||'0123456789abcdef0123456789abcdef:'+ '0'.repeat(128);
    return verifyPassword(password,stored) ? this.publicUser(user) : null;
  }
}
