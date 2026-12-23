# Audiomorphic → StarSeed (Supabase) — rama `feat/supabase-auth`

Migra Audiomorphic de Firebase Auth/Firestore al **Supabase unificado de StarSeed**
(`nxstilnyidvkqeosofuh`). Una sola cuenta para Audiomorphic + Café + OS + Nexus.

## Qué cambia
- `lib/supabaseClient.ts` — cliente Supabase (storageKey `starseed.auth`, compartido con todo StarSeed).
- `contexts/AuthContext.tsx` — auth con Supabase (email/contraseña + Google OAuth); el tier sale de `audiomorphic_subscriptions`; añade `redeemCode()`.
- `components/AuthModal.tsx` — login con Supabase.
- `components/StarSeedLinks.tsx` — enlaces + explicación del ecosistema (en el menú de suscripciones).
- `components/RedeemCode.tsx` — canje de código (llama al RPC `redeem_code`; el valor del código NO está en el cliente).
- `api/webhook.ts` — comprueba la firma de Stripe y avisa a la función de Supabase `audiomorphic-contribucion`, que guarda en `audiomorphic_subscriptions`. Vercel se identifica con su pase OIDC: la clave `service_role` no sale de Supabase.
- `scripts/migrate-firestore-to-supabase.mjs` — migración opcional de usuarios.

## Variables de entorno (Vercel) — NUNCA en el código
- `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` = respaldo; la base activa se lee de `https://starseed-os.vercel.app/api/vinculo/config`
- `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`

## Pasos para activar
1. En Supabase → Authentication → Providers: habilita **Email** y **Google** (OAuth client de Google + redirect `https://<dominio>`).
2. En Vercel (proyecto audiomorphic): añade las env vars de arriba.
3. Stripe: crea un webhook a `/api/webhook` (eventos `checkout.session.completed`, `customer.subscription.updated` y `customer.subscription.deleted`) y pon `STRIPE_WEBHOOK_SECRET`. En los Payment Links añade `?client_reference_id=<user.id>` (ya lo hace `createStripeCheckout`).
4. Si cambia la base activa: actualiza `REGISTRO_URL` en `api/webhook.ts` y publica la función con `supabase functions deploy audiomorphic-contribucion --project-ref <ref> --no-verify-jwt --use-api`.
5. Deploy de la rama (preview) → prueba registro/login/canje → merge a `main`.

## Migración de datos (opcional — las cuentas actuales son de prueba)
Las cuentas viejas son desechables; esto solo si quieres conservarlas:
```bash
FIREBASE_SERVICE_ACCOUNT="$(base64 -i ruta/serviceAccount.json)" \
SUPABASE_URL="https://nxstilnyidvkqeosofuh.supabase.co" \
SUPABASE_SERVICE_ROLE_KEY="<service_role_key>" \
node scripts/migrate-firestore-to-supabase.mjs
```

## Código de canje
El código de cortesía vive **solo en la base de datos** (`public.promo_codes`, RLS bloqueada) y se canjea por el RPC `redeem_code`. No aparece en el sitio ni en este repo. (Su valor está en tus memorias privadas de StarSeed.)

> Pendiente para producción: hay otros archivos que aún importan `firebase` (p. ej. utilidades). Esta rama deja la auth/billing en Supabase; el resto se puede limpiar tras verificar en preview.
