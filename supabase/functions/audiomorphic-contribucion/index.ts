// Guarda en `audiomorphic_subscriptions` las contribuciones que confirma Stripe.
// Solo la llama la web de Audiomorphic en producción: se comprueba el pase temporal (OIDC) que Vercel
// firma para ese proyecto. Por eso se publica con --no-verify-jwt: la autenticación se hace aquí.
import { createClient } from 'npm:@supabase/supabase-js@2.45.0';
import { createRemoteJWKSet, jwtVerify } from 'npm:jose@5.9.6';

const EQUIPO = 'alexbordongarrigos-projects';
const EMISOR = `https://oidc.vercel.com/${EQUIPO}`;
const JWKS = createRemoteJWKSet(new URL(`${EMISOR}/.well-known/jwks`));
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const json = (status: number, cuerpo: unknown) =>
  new Response(JSON.stringify(cuerpo), { status, headers: { 'content-type': 'application/json' } });
const texto = (v: unknown) => (typeof v === 'string' && v.length <= 255 ? v : null);

Deno.serve(async (req: Request) => {
  if (req.method !== 'POST') return json(405, { error: 'método' });
  try {
    const pase = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '');
    await jwtVerify(pase, JWKS, {
      issuer: EMISOR,
      audience: `https://vercel.com/${EQUIPO}`,
      subject: `owner:${EQUIPO}:project:audiomorphic:environment:production`,
      algorithms: ['RS256'],
    });
  } catch {
    return json(401, { error: 'no autorizado' });
  }

  const d = await req.json().catch(() => null);
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false },
  });
  const tabla = () => db.from('audiomorphic_subscriptions');
  const updated_at = new Date().toISOString();

  if (d?.tipo === 'pago' && UUID.test(d.user_id) && ['annual', 'lifetime'].includes(d.plan)) {
    const previo = await tabla().select('plan,status').eq('user_id', d.user_id).maybeSingle();
    if (previo.error) return json(500, { error: previo.error.code });
    // Una aportación anual posterior no rebaja a quien ya hizo la de por vida.
    const vitalicia = previo.data?.plan === 'lifetime' && previo.data?.status === 'active';
    const { error } = await tabla().upsert({
      user_id: d.user_id,
      status: 'active',
      plan: vitalicia ? 'lifetime' : d.plan,
      stripe_customer_id: texto(d.customer),
      stripe_subscription_id: texto(d.subscription),
      updated_at,
    }, { onConflict: 'user_id' });
    if (error?.code === '23503') return json(200, { guardado: false, motivo: 'esa cuenta ya no existe' });
    return error ? json(500, { error: error.code }) : json(200, { guardado: true });
  }

  if (d?.tipo === 'suscripcion' && texto(d.customer)) {
    const { data, error } = await tabla().update({
      status: d.activa ? 'active' : 'canceled',
      plan: d.activa ? 'annual' : 'free',
      current_period_end: texto(d.hasta),
      updated_at,
    }).eq('stripe_customer_id', d.customer).or('plan.is.null,plan.neq.lifetime').select('user_id');
    return error ? json(500, { error: error.code }) : json(200, { guardado: (data?.length ?? 0) > 0 });
  }

  return json(400, { error: 'datos no válidos' });
});
