export async function onRequest(context) {
  const { request, env } = context;

  // केवल POST रिक्वेस्ट अलाउ करें
  if (request.method !== 'POST') {
    return new Response('Method Not Allowed', { status: 405 });
  }

  try {
    const payload = await request.json();
    const { type, record, old_record } = payload;

    // Supabase Webhook से आने वाला डेटा
    const partnerLink = record;
    if (!partnerLink) return new Response('No record', { status: 400 });

    let emailTo, emailSubject, emailHtml;

    // 🔔 केस 1: नई रिक्वेस्ट भेजी गई (INSERT)
    if (type === 'INSERT' && partnerLink.status === 'pending') {
      // यहाँ आपको रिसीवर (partner_id) का ईमेल चाहिए
      // आपको Supabase से partner_id का ईमेल फेच करना होगा
      // (नीचे दिए गए कोड में हम मान रहे हैं कि आपके पास एक हेल्पर फंक्शन है)
      const partnerProfile = await getProfile(partnerLink.partner_id, env);
      const requesterProfile = await getProfile(partnerLink.requester_id, env);

      if (partnerProfile && partnerProfile.email) {
        emailTo = partnerProfile.email;
        emailSubject = `🤝 New Study Partner Request from ${requesterProfile?.name || 'An Aspirant'}`;
        emailHtml = `
          <h2>New Study Partner Request</h2>
          <p>Hi <b>${partnerProfile.name || 'Aspirant'}</b>,</p>
          <p><b>${requesterProfile?.name || 'Someone'}</b> wants to be your study partner on UPSC Study Tracker!</p>
          <p>Open the app to accept or decline the request.</p>
          <a href="https://upscstudytracker.co.in/app#partner" style="background:#8b5cf6;color:#fff;padding:10px 20px;text-decoration:none;border-radius:5px;">View Request</a>
        `;
      }
    }

    // 🔔 केस 2: रिक्वेस्ट एक्सेप्ट हुई (UPDATE)
    if (type === 'UPDATE' && partnerLink.status === 'accepted' && old_record?.status === 'pending') {
      // यहाँ रिक्वेस्टर को ईमेल जाएगा
      const requesterProfile = await getProfile(partnerLink.requester_id, env);
      const partnerProfile = await getProfile(partnerLink.partner_id, env);

      if (requesterProfile && requesterProfile.email) {
        emailTo = requesterProfile.email;
        emailSubject = `✅ ${partnerProfile?.name || 'Your Partner'} accepted your Study Partner request!`;
        emailHtml = `
          <h2>Study Partner Request Accepted!</h2>
          <p>Hi <b>${requesterProfile.name || 'Aspirant'}</b>,</p>
          <p><b>${partnerProfile?.name || 'Your partner'}</b> has accepted your study partner request.</p>
          <p>You can now compare progress, chat, and stay accountable together!</p>
          <a href="https://upscstudytracker.co.in/app#partner" style="background:#10b981;color:#fff;padding:10px 20px;text-decoration:none;border-radius:5px;">Go to Partner Dashboard</a>
        `;
      }
    }

    // अगर ईमेल भेजने की जरूरत नहीं है तो रुक जाएं
    if (!emailTo || !emailSubject || !emailHtml) {
      return new Response('No email triggered', { status: 200 });
    }

    // Brevo API से ईमेल भेजें
    await sendBrevoEmail(emailTo, emailSubject, emailHtml, env);

    return new Response('Email sent successfully', { status: 200 });
  } catch (err) {
    console.error('Error processing webhook:', err);
    return new Response('Internal Server Error', { status: 500 });
  }
}

// 🔹 Supabase से प्रोफाइल फेच करने का हेल्पर
async function getProfile(userId, env) {
  const res = await fetch(`${env.SUPABASE_URL}/rest/v1/profiles?id=eq.${userId}&select=name,email`, {
    headers: {
      apikey: env.SUPABASE_SERVICE_ROLE_KEY,
      Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
    },
  });
  const data = await res.json();
  return data && data.length > 0 ? data[0] : null;
}

// 🔹 Brevo API से ईमेल भेजने का हेल्पर
async function sendBrevoEmail(toEmail, subject, htmlContent, env) {
  const response = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'api-key': env.BREVO_API_KEY, // Cloudflare Environment Variables में डालें
    },
    body: JSON.stringify({
      sender: {
        name: 'UPSC Study Tracker',
        email: 'upscstudytracker@gmail.com', // आपका वेरिफाइड Brevo सेंडर ईमेल
      },
      to: [{ email: toEmail }],
      subject: subject,
      htmlContent: htmlContent,
    }),
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Brevo API error: ${error}`);
  }
}
