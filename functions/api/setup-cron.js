export async function onRequestPost(context) {
  const { request, env } = context;
  const authHeader = request.headers.get('Authorization');

  if (!authHeader) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401 });
  }

  // 1. Check karo ki request bhejne wala Admin hai ya nahi
  const token = authHeader.replace('Bearer ', '');
  const userRes = await fetch(`${env.SUPABASE_URL}/auth/v1/user`, {
    headers: { Authorization: `Bearer ${token}`, apikey: env.SUPABASE_ANON_KEY },
  });
  const user = await userRes.json();

  if (!user || !user.id) {
    return new Response(JSON.stringify({ error: 'Invalid session' }), { status: 401 });
  }

  const profileRes = await fetch(`${env.SUPABASE_URL}/rest/v1/profiles?id=eq.${user.id}&select=is_admin`, {
    headers: { Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`, apikey: env.SUPABASE_SERVICE_ROLE_KEY },
  });

  const profile = (await profileRes.json())[0];
  if (!profile || !profile.is_admin) {
    return new Response(JSON.stringify({ error: 'Admin access required' }), { status: 403 });
  }

  // 2. Agar Admin hai, toh RPC call karo aur Secret Key env se uthao
  try {
    const body = await request.json();

    const rpcRes = await fetch(`${env.SUPABASE_URL}/rest/v1/rpc/manage_daily_cron`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
        apikey: env.SUPABASE_SERVICE_ROLE_KEY,
      },
      body: JSON.stringify({
        p_job_name: body.jobName,
        p_time_utc: body.cronFormat,
        p_title: body.title,
        p_body: body.msg,
        p_service_key: env.SUPABASE_SERVICE_ROLE_KEY, // 👈 Key Cloudflare se aa rahi hai
      }),
    });

    if (!rpcRes.ok) {
      const errorText = await rpcRes.text();
      throw new Error(errorText);
    }

    return new Response(JSON.stringify({ success: true }), { status: 200 });
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), { status: 500 });
  }
}
