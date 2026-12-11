// POST /api/razorpay-webhook
// Handles: subscription.authenticated, .activated, .charged, .completed, .cancelled, .halted
// Also handles: payment.captured, payment.failed

function json(o, s = 200) {
  return new Response(JSON.stringify(o), {
    status: s,
    headers: { 'Content-Type': 'application/json' },
  });
}

function hex(buf) {
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

// 🌟 MAIN FUNCTION (Returns response instantly)
export async function onRequestPost(context) {
  const { request, env } = context;

  try {
    const rawBody = await request.text();
    const signature = (request.headers.get('x-razorpay-signature') || '').toLowerCase().trim();
    if (!signature) return json({ error: 'Missing signature' }, 400);

    // ═══ Verify webhook signature ═══
    const enc = new TextEncoder();
    // ---- TEMP DEBUG (baad me delete karna) ----
    const secret = env.RAZORPAY_WEBHOOK_SECRET ?? '';
    const fp = hex(await crypto.subtle.digest('SHA-256', enc.encode(secret))).slice(0, 8);
    console.log('secret length:', secret.length, '| whitespace:', /\s/.test(secret), '| fingerprint:', fp);
    // ---- END DEBUG ----

    const key = await crypto.subtle.importKey(
      'raw',
      enc.encode(env.RAZORPAY_WEBHOOK_SECRET),
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['sign'],
    );
    const sigBuf = await crypto.subtle.sign('HMAC', key, enc.encode(rawBody));
    const expected = hex(sigBuf).toLowerCase();

    if (expected !== signature) {
      console.log('SIGNATURE MISMATCH!');
      console.log('Expected:', expected);
      console.log('Received:', signature);
      return json({ error: 'Invalid signature' }, 400);
    }

    const payload = JSON.parse(rawBody);
    const event = payload.event;
    const sub = payload.payload?.subscription?.entity;

    // Agar subscription event nahi hai toh gracefully ignore
    if (!sub) {
      console.log('Non-subscription event:', event);
      return json({ ok: true, event, ignored: true });
    }

    // 🌟 BACKGROUND PROCESSING: Cloudflare ko bol rahe hain ki ye kaam background me kare
    // Isse response turant jayega, aur database slow hone se Razorpay timeout nahi hoga.
    context.waitUntil(processDatabase(payload, sub, event, env));

    // 🌟 TURANT 200 OK RETURN KARO
    return json({ ok: true, event, received: true });
  } catch (e) {
    console.error('webhook parse/verify error:', e);
    return json({ error: 'Server error', message: e.message }, 500);
  }
}

// 🌟 BACKGROUND DATABASE FUNCTION (Yahan tumhara saara purana logic hai)
async function processDatabase(payload, sub, event, env) {
  try {
    const subscriptionId = sub.id;
    const userId = sub.notes?.user_id;
    if (!userId) return; // Agar user_id nahi hai, background me chup-chaap return ho jao

    const now = new Date().toISOString();
    const currentEnd = sub.current_end ? new Date(sub.current_end * 1000).toISOString() : null;

    let status = 'active';
    let updateData = {};

    switch (event) {
      case 'subscription.authenticated':
        status = 'authenticated';
        updateData = { status, razorpay_subscription_id: subscriptionId, updated_at: now };
        break;
      case 'subscription.activated':
      case 'subscription.charged':
        status = 'active';
        updateData = {
          status,
          expiry_date: currentEnd,
          next_billing_date: currentEnd,
          razorpay_payment_id: payload.payload?.payment?.entity?.id || null,
          razorpay_subscription_id: subscriptionId,
          updated_at: now,
        };
        break;
      case 'subscription.completed':
        status = 'completed';
        updateData = { status, updated_at: now };
        break;
      case 'subscription.cancelled':
        status = 'cancelled';
        updateData = { status, updated_at: now };
        break;
      case 'subscription.halted':
        status = 'halted';
        updateData = { status, updated_at: now };
        break;
      default:
        return; // Unhandled event
    }

    // ═══ UPDATE existing subscription row ═══
    const patchResp = await fetch(
      `${env.SUPABASE_URL}/rest/v1/subscriptions?razorpay_subscription_id=eq.${encodeURIComponent(subscriptionId)}`,
      {
        method: 'PATCH',
        headers: {
          apikey: env.SUPABASE_SERVICE_ROLE_KEY,
          Authorization: 'Bearer ' + env.SUPABASE_SERVICE_ROLE_KEY,
          'Content-Type': 'application/json',
          Prefer: 'return=representation',
        },
        body: JSON.stringify(updateData),
      },
    );

    let patchedRows = [];
    try {
      patchedRows = await patchResp.json();
    } catch (e) {
      patchedRows = [];
    }

    // ═══ Agar row exist nahi karti → INSERT karo ═══
    if (!Array.isArray(patchedRows) || patchedRows.length === 0) {
      await fetch(`${env.SUPABASE_URL}/rest/v1/subscriptions`, {
        method: 'POST',
        headers: {
          apikey: env.SUPABASE_SERVICE_ROLE_KEY,
          Authorization: 'Bearer ' + env.SUPABASE_SERVICE_ROLE_KEY,
          'Content-Type': 'application/json',
          Prefer: 'resolution=merge-duplicates',
        },
        body: JSON.stringify({
          user_id: userId,
          plan: 'monthly_auto',
          razorpay_subscription_id: subscriptionId,
          start_date: now,
          ...updateData,
        }),
      });
    }

    // ═══ Log payment jab charged ho ═══
    if (event === 'subscription.charged') {
      const p = payload.payload?.payment?.entity;
      if (p) {
        await fetch(`${env.SUPABASE_URL}/rest/v1/payments`, {
          method: 'POST',
          headers: {
            apikey: env.SUPABASE_SERVICE_ROLE_KEY,
            Authorization: 'Bearer ' + env.SUPABASE_SERVICE_ROLE_KEY,
            'Content-Type': 'application/json',
            Prefer: 'resolution=ignore-duplicates',
          },
          body: JSON.stringify({
            user_id: userId,
            razorpay_order_id: p.order_id,
            razorpay_payment_id: p.id,
            razorpay_subscription_id: subscriptionId,
            amount: p.amount,
            currency: p.currency,
            status: p.status,
            plan: 'monthly_auto',
          }),
        });
      }
    }

    // ═══ Membership upgrade / downgrade ═══
    let membership = null;
    if (event === 'subscription.activated' || event === 'subscription.charged') {
      membership = 'premium';
    } else if (
      event === 'subscription.cancelled' ||
      event === 'subscription.halted' ||
      event === 'subscription.completed'
    ) {
      membership = 'free';
    }

    if (membership) {
      await fetch(`${env.SUPABASE_URL}/rest/v1/profiles?id=eq.${userId}`, {
        method: 'PATCH',
        headers: {
          apikey: env.SUPABASE_SERVICE_ROLE_KEY,
          Authorization: 'Bearer ' + env.SUPABASE_SERVICE_ROLE_KEY,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ membership }),
      });
    }

    console.log('Webhook processed successfully:', event, 'for sub:', subscriptionId);
  } catch (error) {
    console.error('Background DB processing error:', error);
  }
}
