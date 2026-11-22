import test from 'node:test';
import assert from 'node:assert/strict';
import {validateAccount,Accounts,verifyPassword} from '../server/accounts.mjs';
const user={fullName:'María Pérez',email:'Maria@example.com',password:'UnaClaveFuerte123!',phone:'6441234567'};
test('Registro sin CURP ni NSS',()=>{const result=validateAccount(user);assert.equal(result.valid,true);assert.equal('curp' in result.value,false);assert.equal('nss' in result.value,false);assert.equal(result.value.email,'maria@example.com');});
test('Valida nombre correo contraseña y teléfono',()=>{const result=validateAccount({fullName:'M',email:'mal',password:'123',phone:'123'});assert.equal(result.valid,false);assert.deepEqual(Object.keys(result.errors).sort(),['email','fullName','password','phone']);});
test('Contraseñas seguras y cuentas con roles',()=>{const accounts=new Accounts({adminEmail:'admin@demo.mx',adminPassword:'AdminClave2026!'});const patient=accounts.create(validateAccount(user).value);assert.equal(patient.role,'usuario');assert.equal(accounts.login(user.email,user.password).role,'usuario');assert.equal(accounts.login('admin@demo.mx','AdminClave2026!').role,'admin');assert.equal(accounts.login(user.email,'incorrecta'),null);assert.equal(accounts.create(validateAccount(user).value),null);assert.equal(verifyPassword(user.password,accounts.findById(patient.id).passwordHash),true);});
