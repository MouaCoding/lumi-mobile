# RFC-007: Stripe Webhook Integration

**ID:** RFC-007  
**Title:** Stripe Webhook Integration  
**Priority:** Should Have  
**Complexity:** Medium  
**Features:** F058  
**Predecessors:** RFC-006 (auth middleware used in webhook endpoint)  
**Successors:** RFC-008

---

## Summary

Subscription state changes (cancellation, renewal failure, plan downgrade) are currently only reflected when the mobile app manually calls `check-subscription`. A webhook endpoint provides real-time entitlement updates, ensuring users lose premium access immediately on cancellation and regain it instantly on successful payment.

---

## Architecture

```
Stripe event fires (subscription.updated / deleted / invoice.payment_failed)
  → POST https://<project>.supabase.co/functions/v1/stripe-webhook
    → Verify Stripe-Signature header
      → Parse event type
        → Update entitlements table
          → (Optional) Insert notification for user
```

---

## Technical Approach

### New Edge Function: `stripe-webhook`

```typescript
// supabase/functions/stripe-webhook/index.ts
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import Stripe from 'https://esm.sh/stripe@14.0.0?target=deno';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { corsHeaders } from '../_shared/cors.ts';

const stripe = new Stripe(Deno.env.get('STRIPE_SECRET_KEY')!, {
  apiVersion: '2023-10-16',
  httpClient: Stripe.createFetchHttpClient(),
});

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });

  const signature = req.headers.get('stripe-signature');
  const webhookSecret = Deno.env.get('STRIPE_WEBHOOK_SECRET');
  
  if (!signature || !webhookSecret) {
    return new Response('Missing signature', { status: 400 });
  }

  const body = await req.text();
  let event: Stripe.Event;

  try {
    event = stripe.webhooks.constructEventFromPayload(body, signature, webhookSecret);
  } catch (err) {
    console.error('Webhook signature verification failed:', err.message);
    return new Response(`Webhook Error: ${err.message}`, { status: 400 });
  }

  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  );

  await handleStripeEvent(event, supabase);

  return new Response(JSON.stringify({ received: true }), {
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
});
```

### Event Handlers

```typescript
async function handleStripeEvent(event: Stripe.Event, supabase: SupabaseClient) {
  switch (event.type) {
    case 'customer.subscription.updated':
    case 'customer.subscription.deleted': {
      const subscription = event.data.object as Stripe.Subscription;
      await syncSubscriptionStatus(subscription, supabase);
      break;
    }
    case 'invoice.payment_failed': {
      const invoice = event.data.object as Stripe.Invoice;
      if (invoice.subscription) {
        const subscription = await stripe.subscriptions.retrieve(invoice.subscription as string);
        await syncSubscriptionStatus(subscription, supabase);
      }
      break;
    }
    default:
      console.log(`Unhandled event type: ${event.type}`);
  }
}

async function syncSubscriptionStatus(
  subscription: Stripe.Subscription,
  supabase: SupabaseClient,
) {
  const customerId = subscription.customer as string;
  const isActive = subscription.status === 'active' || subscription.status === 'trialing';
  const tier = isActive ? 'premium' : 'free';

  // Look up user by Stripe customer ID
  const { data: profile } = await supabase
    .from('profiles')
    .select('id')
    .eq('stripe_customer_id', customerId)
    .maybeSingle();

  if (!profile) {
    console.warn(`No profile found for Stripe customer ${customerId}`);
    return;
  }

  // Upsert entitlement
  await supabase.from('entitlements').upsert(
    { user_id: profile.id, tier, updated_at: new Date().toISOString() },
    { onConflict: 'user_id' },
  );

  console.log(`Updated entitlement for user ${profile.id} to ${tier}`);
}
```

### Idempotency

Stripe may deliver the same event more than once. The `upsert` with `onConflict: 'user_id'` ensures duplicate events produce the same result without creating duplicate rows.

---

## Required Supabase Secrets

Add to Supabase dashboard → Edge Functions → Secrets:

| Secret | Value |
|--------|-------|
| `STRIPE_WEBHOOK_SECRET` | From Stripe Dashboard → Webhooks → Signing secret |

---

## Required Stripe Configuration

1. Stripe Dashboard → Developers → Webhooks → Add endpoint
2. Endpoint URL: `https://<supabase-project-id>.supabase.co/functions/v1/stripe-webhook`
3. Events to listen for:
   - `customer.subscription.updated`
   - `customer.subscription.deleted`
   - `invoice.payment_failed`
   - `invoice.payment_succeeded` (optional, for logging)

---

## Database Assumptions

The `profiles` table must have a `stripe_customer_id` column. Verify in `types/supabase.ts`. If it doesn't exist, the `create-checkout` function must be updated to store the customer ID on the profile row when creating a checkout session.

```sql
-- Migration needed if column is missing:
ALTER TABLE profiles ADD COLUMN stripe_customer_id TEXT;
```

---

## File Changes

| Action | File | Notes |
|--------|------|-------|
| Create | `supabase/functions/stripe-webhook/index.ts` | New edge function |
| Verify | `supabase/functions/create-checkout/index.ts` | Ensure stripe_customer_id is saved to profiles |

---

## Acceptance Criteria

- [ ] Webhook endpoint returns 200 for valid Stripe events
- [ ] Webhook endpoint returns 400 for invalid signature
- [ ] `customer.subscription.deleted` event → `entitlements.tier = 'free'`
- [ ] `customer.subscription.updated` (active → past_due) → appropriate tier update
- [ ] `invoice.payment_failed` → tier downgraded if subscription non-functional
- [ ] Duplicate events produce no duplicate DB rows (idempotent)
- [ ] No user profile found for customer ID → error logged, no crash

---

## Security Considerations

- Stripe signature verification is mandatory — without it, anyone can forge events
- Use `req.text()` NOT `req.json()` for the body — Stripe signature verification requires the raw body string
- The service role key is used here (not user JWT) — this endpoint is server-to-server, not user-facing
- Do not expose internal error details in the 400/500 response body to Stripe

---

## Dependencies Added

`stripe` npm package via ESM import (no package.json change needed for Deno functions).
