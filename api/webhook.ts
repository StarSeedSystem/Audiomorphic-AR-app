import type { VercelRequest, VercelResponse } from '@vercel/node';
import Stripe from 'stripe';
import { registroDe } from './_contribucion.js';

// Stripe firma el cuerpo tal cual llega, así que hay que leerlo sin procesar.
export const config = { api: { bodyParser: false } };

/**
 * Guarda la contribución en el Supabase del OS. Vercel se identifica con su pase temporal firmado
 * (OIDC), de modo que la clave secreta de Supabase no sale de Supabase.
 * Código: supabase/functions/audiomorphic-contribucion
 */
const REGISTRO_URL = 'https://jhgvhkypqadfdkkqoxta.supabase.co/functions/v1/audiomorphic-contribucion';

// Las claves se guardaron en Vercel con un salto de línea al final: sin trim() la firma nunca coincide.
const env = (nombre: string) => (process.env[nombre] ?? '').trim();

async function rawBody(req: VercelRequest): Promise<Buffer> {
  const chunks: Buffer[] = [];
  for await (const c of req as any) chunks.push(typeof c === 'string' ? Buffer.from(c) : c);
  return Buffer.concat(chunks);
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') return res.status(405).send('Method Not Allowed');

  const clave = env('STRIPE_SECRET_KEY');
  const secreto = env('STRIPE_WEBHOOK_SECRET');
  if (!clave || !secreto) {
    console.error('webhook: faltan las variables de Stripe');
    return res.status(500).json({ error: 'Internal Server Error' });
  }

  let event: Stripe.Event;
  try {
    const firma = req.headers['stripe-signature'] as string;
    event = new Stripe(clave).webhooks.constructEvent(await rawBody(req), firma, secreto);
  } catch {
    return res.status(400).send('Webhook Error: firma no válida');
  }

  const registro = registroDe(event);
  if (!registro) return res.status(200).json({ received: true, guardado: false });

  try {
    const r = await fetch(REGISTRO_URL, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${req.headers['x-vercel-oidc-token'] ?? ''}`,
      },
      body: JSON.stringify(registro),
      signal: AbortSignal.timeout(8000),
    });
    if (!r.ok) throw new Error(`registro ${r.status}: ${(await r.text()).slice(0, 200)}`);
    const { guardado } = (await r.json()) as { guardado: boolean };
    return res.status(200).json({ received: true, guardado });
  } catch (e) {
    // Con un 500, Stripe vuelve a intentarlo durante varios días.
    console.error('webhook', event.id, e);
    return res.status(500).json({ error: 'Internal Server Error' });
  }
}
