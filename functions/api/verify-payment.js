// POST /api/verify-payment
// Handles one-time orders, subscriptions, and renewals

const ONE_TIME_PLANS = {
  yearly: { days: 365, plan: 'yearly' },
  monthly_once: { days: 30, plan: 'monthly_once' },
};

function json(o, s = 200) {
  return new Response(JSON.stringify(o), {
    status: s,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
}
function hex(buf) {
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
function timingSafeEqual(a, b) {
  if (a.length !== b.length) return false;
  let m = 0;
  for (let i = 0; i < a.length; i++) m |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return m === 0;
}

export async function onRequestPost({ request, env }) {
  try {
    // 1. Auth
    const auth = request.headers.get('Authorization') || '';
    const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
    if (!token) return json({ error: 'Unauthenticated' }, 401);
    const userRes = await fetch(`${env.SUPABASE_URL}/auth/v1/user`, {
      headers: { apikey: env.SUPABASE_ANON_KEY, Authorization: 'Bearer ' + token },
    });
    if (!userRes.ok) return json({ error: 'Invalid session' }, 401);
    const user = await userRes.json();

    // 2. Body
    let body;
    try {
      body = await request.json();
    } catch {
      return json({ error: 'Invalid JSON' }, 400);
    }
    const {
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
      razorpay_subscription_id,
      plan_id,
      is_renewal,
    } = body;

    if (!razorpay_payment_id || !razorpay_signature) return json({ error: 'Missing payment fields' }, 400);

    const enc = new TextEncoder();
    const key = await crypto.subtle.importKey(
      'raw',
      enc.encode(env.RAZORPAY_KEY_SECRET),
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['sign'],
    );
    const auth64 = btoa(`${env.RAZORPAY_KEY_ID}:${env.RAZORPAY_KEY_SECRET}`);

    let amount,
      currency,
      planName,
      expiryDays,
      subscriptionId = null;
    // ✅ Naya variable yahan saaf tareeke se declare kiya
    let _subscriptionExpiryISO = null;

    // Fetch actual payment details directly from Razorpay (Safest way to get amount)
    const pRes = await fetch(`https://api.razorpay.com/v1/payments/${razorpay_payment_id}`, {
      headers: { Authorization: 'Basic ' + auth64 },
    });

    let paymentData = null;
    if (pRes.ok) {
      paymentData = await pRes.json();
      amount = paymentData.amount;
      currency = paymentData.currency;
    }

    // ============ SUBSCRIPTION VERIFY (monthly UPI autopay) ============
    if (razorpay_subscription_id) {
      const sigBuf = await crypto.subtle.sign(
        'HMAC',
        key,
        enc.encode(`${razorpay_payment_id}|${razorpay_subscription_id}`),
      );
      const expected = hex(sigBuf);
      if (!timingSafeEqual(expected, razorpay_signature)) return json({ error: 'Invalid signature' }, 400);

      const sRes = await fetch(`https://api.razorpay.com/v1/subscriptions/${razorpay_subscription_id}`, {
        headers: { Authorization: 'Basic ' + auth64 },
      });
      if (!sRes.ok) return json({ error: 'Subscription not found' }, 400);
      const sub = await sRes.json();

      if (sub.status !== 'active' && sub.status !== 'authenticated') {
        return json({ error: 'Subscription not active: ' + sub.status }, 400);
      }
      if (sub.notes?.user_id && sub.notes.user_id !== user.id) return json({ error: 'User mismatch' }, 403);

      // If payment fetch failed, fallback to subscription amount
      if (!amount) {
        amount = sub.plan?.item?.amount || 0;
        currency = sub.plan?.item?.currency || 'INR';
      }

      planName = 'monthly_auto';
      subscriptionId = razorpay_subscription_id;
      const currentEnd = sub.current_end ? sub.current_end * 1000 : Date.now() + 30 * 86400000;
      expiryDays = Math.max(1, Math.round((currentEnd - Date.now()) / 86400000));
      _subscriptionExpiryISO = new Date(currentEnd).toISOString();
    }
    // ============ ONE-TIME ORDER VERIFY (yearly / monthly_once) ============
    else if (razorpay_order_id) {
      const sigBuf = await crypto.subtle.sign('HMAC', key, enc.encode(`${razorpay_order_id}|${razorpay_payment_id}`));
      const expected = hex(sigBuf);
      if (!timingSafeEqual(expected, razorpay_signature)) return json({ error: 'Invalid signature' }, 400);

      if (!paymentData) return json({ error: 'Payment not found' }, 400);
      if (paymentData.order_id !== razorpay_order_id) return json({ error: 'Order mismatch' }, 400);
      if (!['captured', 'authorized'].includes(paymentData.status)) return json({ error: 'Not captured' }, 400);

      const oRes = await fetch(`https://api.razorpay.com/v1/orders/${razorpay_order_id}`, {
        headers: { Authorization: 'Basic ' + auth64 },
      });
      if (!oRes.ok) return json({ error: 'Order not found' }, 400);
      const order = await oRes.json();
      if (order.notes?.plan_id !== plan_id) return json({ error: 'Plan mismatch' }, 400);
      if (order.notes?.user_id !== user.id) return json({ error: 'User mismatch' }, 403);

      if (paymentData.amount !== order.amount) {
        return json({ error: 'Amount mismatch' }, 400);
      }

      const plan = ONE_TIME_PLANS[plan_id];
      if (!plan) return json({ error: 'Invalid plan' }, 400);
      if (paymentData.notes?.user_id && paymentData.notes.user_id !== user.id)
        return json({ error: 'User mismatch' }, 403);

      amount = paymentData.amount;
      currency = paymentData.currency;
      planName = plan.plan;
      expiryDays = plan.days;
    } else {
      return json({ error: 'Missing order or subscription id' }, 400);
    }

    // ============ Duplicate check ============
    const dupeRes = await fetch(
      `${env.SUPABASE_URL}/rest/v1/payments?razorpay_payment_id=eq.${encodeURIComponent(razorpay_payment_id)}&select=id`,
      { headers: { apikey: env.SUPABASE_SERVICE_ROLE_KEY, Authorization: 'Bearer ' + env.SUPABASE_SERVICE_ROLE_KEY } },
    );
    if (dupeRes.ok) {
      const dupes = await dupeRes.json();
      if (Array.isArray(dupes) && dupes.length > 0) {
        // ✅ Duplicate payment mila, ab DB se user ki actual expiry nikalte hain
        let existingExpiry =
          _subscriptionExpiryISO || new Date(Date.now() + (expiryDays || 30) * 86400000).toISOString();

        try {
          const existSubRes = await fetch(
            `${env.SUPABASE_URL}/rest/v1/subscriptions?user_id=eq.${user.id}&select=expiry_date`,
            {
              headers: {
                apikey: env.SUPABASE_SERVICE_ROLE_KEY,
                Authorization: 'Bearer ' + env.SUPABASE_SERVICE_ROLE_KEY,
              },
            },
          );
          if (existSubRes.ok) {
            const existData = await existSubRes.json();
            if (existData && existData.length > 0 && existData[0].expiry_date) {
              existingExpiry = existData[0].expiry_date;
            }
          }
        } catch (e) {
          console.warn('Could not fetch existing expiry for duplicate:', e);
        }

        // Ab frontend ko poora data bhejo
        return json({
          success: true,
          already_processed: true,
          plan: planName,
          expiry: existingExpiry,
          amount: amount,
        });
      }
    }

    const now = new Date();

    // ═══════════════ EXPIRY CALCULATION ═══════════════
    let expiryISO;
    let renewalExtended = false;

    const isOneTimePlan = planName === 'yearly' || planName === 'monthly_once';

    if (isOneTimePlan) {
      const existingRes = await fetch(
        `${env.SUPABASE_URL}/rest/v1/subscriptions?user_id=eq.${user.id}&select=expiry_date,status,plan`,
        {
          headers: { apikey: env.SUPABASE_SERVICE_ROLE_KEY, Authorization: 'Bearer ' + env.SUPABASE_SERVICE_ROLE_KEY },
        },
      );

      if (existingRes.ok) {
        const existing = await existingRes.json();
        const current = Array.isArray(existing) ? existing[0] : null;

        const isActiveSamePlan =
          current &&
          current.plan === planName &&
          current.status === 'active' &&
          current.expiry_date &&
          new Date(current.expiry_date) > now;

        if (isActiveSamePlan) {
          const baseDate = new Date(current.expiry_date);
          expiryISO = new Date(baseDate.getTime() + expiryDays * 86400000).toISOString();
          renewalExtended = true;
        } else {
          expiryISO = new Date(now.getTime() + expiryDays * 86400000).toISOString();
        }
      } else {
        expiryISO = new Date(now.getTime() + expiryDays * 86400000).toISOString();
      }
    } else {
      expiryISO = _subscriptionExpiryISO || new Date(now.getTime() + expiryDays * 86400000).toISOString();
    }

    // ============ Save subscription ============
    const subPayload = {
      user_id: user.id,
      plan: planName,
      status: 'active',
      razorpay_order_id: razorpay_order_id || null,
      razorpay_payment_id,
      razorpay_subscription_id: subscriptionId,
      amount, // ✅ Now amount will be correctly populated
      currency,
      start_date: now.toISOString(),
      expiry_date: expiryISO,
      next_billing_date: subscriptionId ? expiryISO : null,
      updated_at: now.toISOString(),
    };
    const subRes = await fetch(`${env.SUPABASE_URL}/rest/v1/subscriptions?on_conflict=user_id`, {
      method: 'POST',
      headers: {
        apikey: env.SUPABASE_SERVICE_ROLE_KEY,
        Authorization: 'Bearer ' + env.SUPABASE_SERVICE_ROLE_KEY,
        'Content-Type': 'application/json',
        Prefer: 'resolution=merge-duplicates,return=representation',
      },
      body: JSON.stringify(subPayload),
    });
    if (!subRes.ok) {
      console.error('Sub save failed:', await subRes.text());
      return json({ error: 'Failed to save subscription' }, 500);
    }

    // ============ Sync profiles.membership ============
    try {
      const profileRes = await fetch(`${env.SUPABASE_URL}/rest/v1/profiles?id=eq.${user.id}`, {
        method: 'PATCH',
        headers: {
          apikey: env.SUPABASE_SERVICE_ROLE_KEY,
          Authorization: 'Bearer ' + env.SUPABASE_SERVICE_ROLE_KEY,
          'Content-Type': 'application/json',
          Prefer: 'return=minimal',
        },
        body: JSON.stringify({
          membership: 'premium',
          email: user.email,
          updated_at: new Date().toISOString(),
        }),
      });

      // ✅ Check karo ki Supabase ne sach me update kiya ya nahi
      if (!profileRes.ok) {
        const errText = await profileRes.text();
        console.error('Profile membership sync failed:', errText);
      }
    } catch (e) {
      console.warn('profile membership sync network error:', e.message);
    }

    // ============ Log payment ============
    const payLogRes = await fetch(`${env.SUPABASE_URL}/rest/v1/payments`, {
      method: 'POST',
      headers: {
        apikey: env.SUPABASE_SERVICE_ROLE_KEY,
        Authorization: 'Bearer ' + env.SUPABASE_SERVICE_ROLE_KEY,
        'Content-Type': 'application/json',
        Prefer: 'resolution=ignore-duplicates',
      },
      body: JSON.stringify({
        user_id: user.id,
        razorpay_order_id: razorpay_order_id || null,
        razorpay_payment_id,
        razorpay_subscription_id: subscriptionId || null,
        amount, // ✅ This will now be correct
        currency,
        status: 'captured',
        plan: planName,
      }),
    });

    if (!payLogRes.ok) {
      console.error('Payment log failed:', await payLogRes.text());
    }

    return json({
      success: true,
      plan: planName,
      expiry: expiryISO,
      amount,
      renewal_extended: renewalExtended,
    });
  } catch (e) {
    console.error('verify-payment error:', e);
    return json({ error: 'Server error', message: e.message }, 500);
  }
}
