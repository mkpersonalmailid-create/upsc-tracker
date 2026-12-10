// functions/api/calculate-top-performer.js

export async function onRequestPost(context) {
  const { env } = context;

  try {
    // 1. Is hafte ka start date (Monday)
    const now = new Date();
    const dayOfWeek = now.getDay(); // 0 = Sunday
    const diffToMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
    const monday = new Date(now);
    monday.setDate(now.getDate() - diffToMonday);
    monday.setHours(0, 0, 0, 0);
    const weekStart = monday.toISOString().slice(0, 10);

    // 2. Supabase se is hafte ke study sessions fetch karein
    const sessionsRes = await fetch(
      `${env.SUPABASE_URL}/rest/v1/study_sessions?date=gte.${weekStart}&select=user_id,duration_seconds`,
      {
        headers: {
          apikey: env.SUPABASE_SERVICE_ROLE_KEY,
          Authorization: 'Bearer ' + env.SUPABASE_SERVICE_ROLE_KEY,
        },
      },
    );
    const sessions = await sessionsRes.json();

    if (!sessions || sessions.length === 0) {
      return new Response(JSON.stringify({ message: 'No sessions this week' }), { status: 200 });
    }

    // 3. Har user ka total time calculate karein
    const userTimeMap = {};
    sessions.forEach((s) => {
      userTimeMap[s.user_id] = (userTimeMap[s.user_id] || 0) + (s.duration_seconds || 0);
    });

    // 4. Sabse zyada time wala user dhundhein
    let topUserId = null,
      topTime = 0;
    Object.entries(userTimeMap).forEach(([uid, sec]) => {
      if (sec > topTime) {
        topTime = sec;
        topUserId = uid;
      }
    });

    if (!topUserId) {
      return new Response(JSON.stringify({ message: 'No top user found' }), { status: 200 });
    }

    // 5. Us user ka naam fetch karein
    const profileRes = await fetch(`${env.SUPABASE_URL}/rest/v1/profiles?id=eq.${topUserId}&select=name`, {
      headers: {
        apikey: env.SUPABASE_SERVICE_ROLE_KEY,
        Authorization: 'Bearer ' + env.SUPABASE_SERVICE_ROLE_KEY,
      },
    });
    const profile = (await profileRes.json())[0];

    // 6. Purana data delete karein (same week ka)
    await fetch(`${env.SUPABASE_URL}/rest/v1/weekly_top_performers?week_start=eq.${weekStart}`, {
      method: 'DELETE',
      headers: {
        apikey: env.SUPABASE_SERVICE_ROLE_KEY,
        Authorization: 'Bearer ' + env.SUPABASE_SERVICE_ROLE_KEY,
      },
    });

    // 7. Naya data insert karein
    await fetch(`${env.SUPABASE_URL}/rest/v1/weekly_top_performers`, {
      method: 'POST',
      headers: {
        apikey: env.SUPABASE_SERVICE_ROLE_KEY,
        Authorization: 'Bearer ' + env.SUPABASE_SERVICE_ROLE_KEY,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        user_name: profile?.name || 'Aspirant',
        total_seconds: topTime,
        week_start: weekStart,
      }),
    });

    return new Response(JSON.stringify({ success: true, topUserId, topTime }), { status: 200 });
  } catch (e) {
    return new Response(JSON.stringify({ error: e.message }), { status: 500 });
  }
}
