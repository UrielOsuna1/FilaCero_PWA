import test from 'node:test';
import assert from 'node:assert/strict';
import { folioPage } from '../web/folio.js';

const appointment = {
  id: '8f22bd4a-334c-4b3e-8baf-74d43238f654',
  folio: 'FC-82D6C0D9',
  date: '2026-11-20',
  time: '14:00',
  branchName: 'Sucursal Sur',
  status: 'Agendada'
};
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[c]));
const render = (id, appointments) => folioPage({
  id,
  appointments,
  esc,
  dateText: () => '20 de noviembre de 2026',
  badge: status => `<span>${esc(status)}</span>`,
  icon: () => '<svg></svg>'
});

test('La pantalla muestra el folio y QR de la cita seleccionada', () => {
  const html = render(appointment.id, [appointment]);
  assert.match(html, /FC-82D6C0D9/);
  assert.match(html, /<svg/);
  assert.match(html, /Sucursal Sur/);
  assert.match(html, /14:00/);
  assert.match(html, /folio-search-form/);
});

test('No muestra un QR de otra cita no incluida en la sesión', () => {
  const html = render('otro-id', [appointment]);
  assert.match(html, /No se encontró esa cita en tu cuenta/);
  assert.doesNotMatch(html, /class="folio-qr"/);
});

test('Advierte si el folio de una cita está cancelado', () => {
  const html = render(appointment.id, [{ ...appointment, status: 'Cancelada' }]);
  assert.match(html, /Esta cita está cancelada/);
});
