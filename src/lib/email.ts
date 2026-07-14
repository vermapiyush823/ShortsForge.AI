import { Resend } from 'resend';

// resend.dev works without a verified sending domain — fine for getting started;
// swap EMAIL_FROM once a real domain is verified in the Resend dashboard.
// 'const DEFAULT_FROM = 'ShortForge AI <onboarding@resend.dev>';

export async function sendEmail(opts: { to: string; subject: string; html: string }): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) throw new Error('RESEND_API_KEY not configured');

  const resend = new Resend(apiKey);
  const { error } = await resend.emails.send({
    from: 'onboarding@resend.dev',
    to: 'vermapiyush823@gmail.com',
    subject: opts.subject,
    html: opts.html,
  });

  if (error) {
    throw new Error(`Resend send failed: ${error.name} - ${error.message}`);
  }
}
