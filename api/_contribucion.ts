import type Stripe from 'stripe';

/** Lo que se guarda de un evento de Stripe. Sin claves ni datos de la tarjeta. */
export type Registro =
  | { tipo: 'pago'; user_id: string; plan: 'annual' | 'lifetime'; customer: string | null; subscription: string | null }
  | { tipo: 'suscripcion'; customer: string; activa: boolean; hasta: string | null };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** Desde aquí (en centavos) la aportación es la de por vida: Creador son 369 MXN y Maestro, 963. */
const DESDE_VITALICIA = 50000;

const id = (v: string | { id: string } | null | undefined) => (typeof v === 'string' ? v : v?.id ?? null);

/** Traduce el evento a un registro, o `null` si no hay nada que guardar. */
export function registroDe(event: Stripe.Event): Registro | null {
  switch (event.type) {
    case 'checkout.session.completed':
    // Pagos que se confirman más tarde (OXXO, transferencia).
    case 'checkout.session.async_payment_succeeded': {
      const s = event.data.object as Stripe.Checkout.Session;
      const user = s.client_reference_id;
      if (s.payment_status !== 'paid' || !user || !UUID.test(user)) return null;
      return {
        tipo: 'pago',
        user_id: user,
        plan: (s.amount_total ?? 0) > DESDE_VITALICIA ? 'lifetime' : 'annual',
        customer: id(s.customer),
        subscription: id(s.subscription),
      };
    }
    case 'customer.subscription.updated':
    case 'customer.subscription.deleted': {
      const sub = event.data.object as Stripe.Subscription;
      const customer = id(sub.customer);
      if (!customer) return null;
      // Stripe movió la fecha a cada línea de la suscripción en las versiones recientes.
      const fin = (sub as any).current_period_end ?? (sub as any).items?.data?.[0]?.current_period_end;
      return {
        tipo: 'suscripcion',
        customer,
        activa: sub.status === 'active' || sub.status === 'trialing',
        hasta: fin ? new Date(fin * 1000).toISOString() : null,
      };
    }
    default:
      return null;
  }
}
