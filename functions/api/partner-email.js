export async function onRequest(context) {
  const { request, env } = context;

  if (request.method !== 'POST') {
    return new Response('Method Not Allowed', { status: 405 });
  }

  try {
    const payload = await request.json();
    const { type, record, old_record } = payload;
    const partnerLink = record;

    if (!partnerLink) return new Response('No record found in payload', { status: 200 });

    let emailTo, emailSubject, emailHtml;

    // Case 1: New Request (INSERT)
    if (type === 'INSERT' && partnerLink.status === 'pending') {
      const partnerProfile = await getProfile(partnerLink.partner_id, env);
      const requesterProfile = await getProfile(partnerLink.requester_id, env);

      if (partnerProfile && partnerProfile.email) {
        emailTo = partnerProfile.email;
        emailSubject = `🤝 New Study Partner Request from ${requesterProfile?.name || 'An Aspirant'}`;
        emailHtml = `<h2>New Study Partner Request</h2><p>Hi <b>${partnerProfile.name || 'Aspirant'}</b>,</p><p><b>${requesterProfile?.name || 'Someone'}</b> wants to be your study partner!</p><p>Open the app to accept or decline.</p><a href="https://upscstudytracker.co.in/app#partner">View Request</a>`;
      } else {
        return new Response('Error: Partner ka profile ya email nahi mila DB me.', { status: 200 });
      }
    }

    // Case 2: Request Accepted (UPDATE)
    if (type === 'UPDATE' && partnerLink.status === 'accepted' && old_record?.status === 'pending') {
      const requesterProfile = await getProfile(partnerLink.requester_id, env);
      const partnerProfile = await getProfile(partnerLink.partner_id, env);

      if (requesterProfile && requesterProfile.email) {
        emailTo = requesterProfile.email;
        emailSubject = `✅ ${partnerProfile?.name || 'Your Partner'} accepted your request!`;
        emailHtml = `<h2>Request Accepted!</h2><p>Hi <b>${requesterProfile.name || 'Aspirant'}</b>,</p><p><b>${partnerProfile?.name || 'Your partner'}</b> accepted your request.</p><a href="https://upscstudytracker.co.in/app#partner">Go to Dashboard</a>`;
      } else {
        return new Response('Error: Requester ka profile ya email nahi mila DB me.', { status: 200 });
      }
    }

    if (!emailTo || !emailSubject || !emailHtml) {
      return new Response(`No email triggered. Type: ${type}, Status: ${partnerLink.status}`, { status: 200 });
    }

    // Send Email via Brevo
    const brevoRes = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'api-key': env.BREVO_API_KEY,
      },
      body: JSON.stringify({
        sender: { name: 'UPSC Study Tracker', email: 'upscstudytracker@gmail.com' },
        to: [{ email: emailTo }],
        subject: emailSubject,
        htmlContent: emailHtml,
      }),
    });

    if (!brevoRes.ok) {
      const brevoError = await brevoRes.text();
      return new Response(`Brevo Error: ${brevoError}`, { status: 200 });
    }

    return new Response('Email sent successfully!', { status: 200 });
  } catch (err) {
    return new Response(`Crash Error: ${err.message}`, { status: 200 });
  }
}

// Fetch Profile Function
async function getProfile(userId, env) {
  const res = await fetch(`${env.SUPABASE_URL}/rest/v1/profiles?id=eq.${userId}&select=name,email`, {
    headers: {
      apikey: env.SUPABASE_SERVICE_ROLE_KEY,
      Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
    },
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Supabase Fetch Failed: ${res.status} - ${errText}`);
  }
  const data = await res.json();
  return data && data.length > 0 ? data[0] : null;
}
