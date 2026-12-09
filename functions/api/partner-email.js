export async function onRequest(context) {
  const { request, env } = context;

  // 👇 NAYA CODE: Security Check (Webhook Secret)
  const authHeader = request.headers.get('Authorization');
  if (!authHeader || authHeader !== `Bearer ${env.PARTNER_WEBHOOK_SECRET}`) {
    return new Response('Unauthorized', { status: 401 });
  }
  // 👆 NAYA CODE KHATAM 👆

  if (request.method !== 'POST') {
    return new Response('Method Not Allowed', { status: 405 });
  }

  try {
    const payload = await request.json();
    const { type, record, old_record } = payload;
    const partnerLink = record;

    if (!partnerLink) return new Response('No record found in payload', { status: 200 });

    let emailTo, emailSubject, emailHtml;
    const logoUrl = 'https://i.ibb.co/vxGqtDqg/upsc-study-tracker-logo-1.png';

    // 🔔 केस 1: नई रिक्वेस्ट भेजी गई (INSERT) या री-सेंड की गई (UPDATE to pending)
    if (
      (type === 'INSERT' && partnerLink.status === 'pending') ||
      (type === 'UPDATE' && partnerLink.status === 'pending' && old_record?.status !== 'pending')
    ) {
      const partnerProfile = await getProfile(partnerLink.partner_id, env);
      const requesterProfile = await getProfile(partnerLink.requester_id, env);

      if (partnerProfile && partnerProfile.email) {
        emailTo = partnerProfile.email;
        emailSubject = `🤝 New Study Partner Request from ${requesterProfile?.name || 'An Aspirant'}`;

        emailHtml = `
          <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 600px; margin: 0 auto; background-color: #f9fafb; padding: 20px; border-radius: 16px;">
            <div style="text-align: center; margin-bottom: 24px;">
              <img src="${logoUrl}" alt="UPSC Study Tracker" style="width: 70px; height: 70px; border-radius: 16px; box-shadow: 0 4px 12px rgba(168, 85, 247, 0.3);">
            </div>
            <div style="background-color: #ffffff; padding: 32px; border-radius: 16px; box-shadow: 0 8px 30px rgba(0,0,0,0.08); border: 1px solid #e5e7eb;">
              <h2 style="color: #1f2937; margin-top: 0; font-size: 22px; font-weight: 800; text-align: center;">New Study Partner Request 🤝</h2>
              <p style="color: #4b5563; font-size: 16px; line-height: 1.6; margin-top: 20px;">Hi <strong>${partnerProfile.name || 'Aspirant'}</strong>,</p>
              <p style="color: #4b5563; font-size: 16px; line-height: 1.6;"><strong style="color: #8b5cf6;">${requesterProfile?.name || 'Someone'}</strong> wants to be your study partner on UPSC Study Tracker. You both share the same optional subject and target year!</p>
              <div style="text-align: center; margin: 36px 0;">
                <a href="https://upscstudytracker.co.in/app#partner" style="background: linear-gradient(135deg, #8b5cf6, #ec4899); color: #ffffff; text-decoration: none; padding: 14px 36px; border-radius: 12px; font-weight: 800; font-size: 16px; display: inline-block; box-shadow: 0 8px 24px rgba(236,72,153,0.4);">View Request</a>
              </div>
              <p style="color: #9ca3af; font-size: 14px; text-align: center; margin-bottom: 0;">Open the app to accept or decline the request.</p>
            </div>
          </div>
        `;
      } else {
        return new Response('Error: Partner profile/email not found.', { status: 200 });
      }
    }

    // 🔔 केस 2: रिक्वेस्ट एक्सेप्ट हुई (UPDATE)
    if (type === 'UPDATE' && partnerLink.status === 'accepted' && old_record?.status === 'pending') {
      const requesterProfile = await getProfile(partnerLink.requester_id, env);
      const partnerProfile = await getProfile(partnerLink.partner_id, env);

      if (requesterProfile && requesterProfile.email) {
        emailTo = requesterProfile.email;
        emailSubject = `✅ ${partnerProfile?.name || 'Your Partner'} accepted your request!`;

        emailHtml = `
          <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 600px; margin: 0 auto; background-color: #f9fafb; padding: 20px; border-radius: 16px;">
            <div style="text-align: center; margin-bottom: 24px;">
              <img src="${logoUrl}" alt="UPSC Study Tracker" style="width: 70px; height: 70px; border-radius: 16px; box-shadow: 0 4px 12px rgba(16, 185, 129, 0.3);">
            </div>
            <div style="background-color: #ffffff; padding: 32px; border-radius: 16px; box-shadow: 0 8px 30px rgba(0,0,0,0.08); border: 1px solid #e5e7eb;">
              <h2 style="color: #10b981; margin-top: 0; font-size: 22px; font-weight: 800; text-align: center;">Request Accepted! ✅</h2>
              <p style="color: #4b5563; font-size: 16px; line-height: 1.6; margin-top: 20px;">Hi <strong>${requesterProfile.name || 'Aspirant'}</strong>,</p>
              <p style="color: #4b5563; font-size: 16px; line-height: 1.6;">Great news! <strong style="color: #10b981;">${partnerProfile?.name || 'Your partner'}</strong> has accepted your study partner request.</p>
              <p style="color: #4b5563; font-size: 16px; line-height: 1.6;">You can now compare your daily progress, chat, and stay accountable together.</p>
              <div style="text-align: center; margin: 36px 0;">
                <a href="https://upscstudytracker.co.in/app#partner" style="background: linear-gradient(135deg, #10b981, #34d399); color: #ffffff; text-decoration: none; padding: 14px 36px; border-radius: 12px; font-weight: 800; font-size: 16px; display: inline-block; box-shadow: 0 8px 24px rgba(16,185,129,0.4);">Go to Dashboard</a>
              </div>
            </div>
          </div>
        `;
      } else {
        return new Response('Error: Requester profile/email not found.', { status: 200 });
      }
    }

    // 👇 यहाँ हमने एरर मैसेज में बदलाव किया है ताकि पता चले कि क्या आ रहा है 👇
    if (!emailTo || !emailSubject || !emailHtml) {
      return new Response(`No email triggered. Type: ${type}, Status: ${partnerLink.status}`, { status: 200 });
    }

    // Brevo API से ईमेल भेजें
    const brevoRes = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'api-key': env.BREVO_API_KEY,
      },
      body: JSON.stringify({
        sender: { name: 'UPSC Study Tracker', email: 'updates@upscstudytracker.co.in' },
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
