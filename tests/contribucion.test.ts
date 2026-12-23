import test from 'node:test';
import assert from 'node:assert/strict';
import { registroDe } from '../api/_contribucion.ts';

const USUARIO = '3f0c8d1e-5b7a-4c2d-9e6f-0a1b2c3d4e5f';
const pago = (extra: object = {}, type = 'checkout.session.completed') =>
  registroDe({ type, data: { object: { client_reference_id: USUARIO, payment_status: 'paid', amount_total: 36900, customer: 'cus_1', subscription: null, ...extra } } } as any);

test('369 MXN es anual y 963 MXN, de por vida', () => {
  assert.deepEqual(pago(), { tipo: 'pago', user_id: USUARIO, plan: 'annual', customer: 'cus_1', subscription: null });
  assert.equal((pago({ amount_total: 96300 }) as any).plan, 'lifetime');
});

test('no guarda nada sin pago confirmado o sin cuenta válida', () => {
  assert.equal(pago({ payment_status: 'unpaid' }), null);
  assert.equal(pago({ client_reference_id: null }), null);
  assert.equal(pago({ client_reference_id: 'invitado' }), null);
});

test('un pago que se confirma después también cuenta', () => {
  assert.equal(pago({}, 'checkout.session.async_payment_succeeded')?.tipo, 'pago');
});

test('la suscripción lee la fecha en su sitio nuevo', () => {
  const r = registroDe({ type: 'customer.subscription.deleted', data: { object: { customer: 'cus_1', status: 'canceled', items: { data: [{ current_period_end: 1798761600 }] } } } } as any);
  assert.deepEqual(r, { tipo: 'suscripcion', customer: 'cus_1', activa: false, hasta: '2027-01-01T00:00:00.000Z' });
});
