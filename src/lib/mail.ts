import { Resend } from "resend";

export interface MailSendResult {
  success: boolean;
  mocked?: boolean;
  error?: string;
  data?: { id?: string } | null;
}

const DEFAULT_FROM_EMAIL = "Fastit Music India <onboarding@fastitmusic.in>";
const DEFAULT_REPLY_TO = "support@fastitmusic.in";

function getFromEmail(): string {
  const configured = process.env.RESEND_FROM_EMAIL?.trim();
  return configured || DEFAULT_FROM_EMAIL;
}

function getLoginUrl(): string {
  return `${process.env.NEXTAUTH_URL || "https://fastitmusic.in"}/login`;
}

function getResendClient(): Resend | null {
  const key = process.env.RESEND_API_KEY?.trim();
  if (!key) {
    return null;
  }
  return new Resend(key);
}

/**
 * Normalizes Resend API / SDK errors into an actionable error message for server logs and UI alerts.
 */
export function formatMailError(error: unknown): string {
  if (!error) return "Unknown email delivery error.";
  if (typeof error === "string") return error;
  if (typeof error === "object") {
    const errObj = error as { message?: string; name?: string; statusCode?: number };
    const msg = errObj.message || errObj.name || "Email provider rejected the request.";
    if (/api key is invalid/i.test(msg)) {
      return "Resend rejected RESEND_API_KEY (API key is invalid). Update RESEND_API_KEY in .env and your live host settings.";
    }
    if (/domain.*not verified|not verified/i.test(msg)) {
      return "Sender domain fastitmusic.in is not verified in Resend. Verify DKIM/SPF DNS records in Resend Domains.";
    }
    return errObj.statusCode ? `${msg} (HTTP ${errObj.statusCode})` : msg;
  }
  return "Failed to send email.";
}

interface SendResendParams {
  to: string;
  subject: string;
  html: string;
  text?: string;
  mockSummary: string;
}

async function sendResendEmail({
  to,
  subject,
  html,
  text,
  mockSummary,
}: SendResendParams): Promise<MailSendResult> {
  const resend = getResendClient();
  const recipient = to.trim();

  if (!resend) {
    if (process.env.NODE_ENV === "production") {
      const missingError = "RESEND_API_KEY is missing in production environment variables.";
      console.error("[MAIL ERROR]", missingError);
      return { success: false, error: missingError };
    }
    console.log("-----------------------------------------");
    console.log("[MOCK MAIL] To:", recipient);
    console.log("[MOCK MAIL] Subject:", subject);
    console.log("[MOCK MAIL] Content:", mockSummary);
    console.log("-----------------------------------------");
    return { success: true, mocked: true };
  }

  try {
    const { data, error } = await resend.emails.send({
      from: getFromEmail(),
      to: [recipient],
      replyTo: DEFAULT_REPLY_TO,
      subject,
      html,
      text,
    });

    if (error) {
      const formatted = formatMailError(error);
      console.error("[MAIL ERROR]", formatted, error);
      return { success: false, error: formatted };
    }

    return { success: true, data };
  } catch (err) {
    const formatted = formatMailError(err);
    console.error("[MAIL EXCEPTION]", formatted, err);
    return { success: false, error: formatted };
  }
}

/**
 * Checks whether RESEND_API_KEY is accepted by Resend and whether the sender domain is verified.
 */
export async function checkMailHealth(): Promise<{
  configured: boolean;
  validKey: boolean;
  sendingOnly?: boolean;
  fromEmail: string;
  domain: string;
  domainVerified: boolean;
  domainStatus: string | null;
  error?: string;
}> {
  const fromEmail = getFromEmail();
  const domainMatch = fromEmail.match(/@([^>\s]+)/);
  const domain = domainMatch ? domainMatch[1].toLowerCase() : "fastitmusic.in";
  const resend = getResendClient();

  if (!resend) {
    return {
      configured: false,
      validKey: false,
      fromEmail,
      domain,
      domainVerified: false,
      domainStatus: null,
      error: "RESEND_API_KEY is not set in environment variables.",
    };
  }

  try {
    const { data, error } = await resend.domains.list();
    if (error) {
      const errObj = error as { name?: string; message?: string };
      if (
        errObj.name === "restricted_api_key" ||
        /restricted to only send emails/i.test(errObj.message || "")
      ) {
        return {
          configured: true,
          validKey: true,
          sendingOnly: true,
          fromEmail,
          domain,
          domainVerified: true,
          domainStatus: "sending_access_only",
        };
      }
      return {
        configured: true,
        validKey: false,
        fromEmail,
        domain,
        domainVerified: false,
        domainStatus: null,
        error: formatMailError(error),
      };
    }

    const domains = Array.isArray(data?.data) ? data.data : [];
    const matchedDomain = domains.find((d) => d.name.toLowerCase() === domain);
    const domainStatus = matchedDomain?.status || null;
    const domainVerified = domainStatus === "verified";

    return {
      configured: true,
      validKey: true,
      fromEmail,
      domain,
      domainVerified,
      domainStatus,
      error: !matchedDomain
        ? `Domain ${domain} was not found in this Resend account.`
        : !domainVerified
          ? `Domain ${domain} status is "${domainStatus}" (expected "verified").`
          : undefined,
    };
  } catch (err) {
    return {
      configured: true,
      validKey: false,
      fromEmail,
      domain,
      domainVerified: false,
      domainStatus: null,
      error: formatMailError(err),
    };
  }
}

/**
 * Sends an approval email to the applicant with their new credentials.
 */
export async function sendApprovalEmail(
  email: string,
  password: string,
  username: string
): Promise<MailSendResult> {
  const loginUrl = getLoginUrl();

  const html = `
    <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #eee; border-radius: 10px;">
      <h2 style="color: #FFD209;">Application Approved! 🚀</h2>
      <p>Congratulations! Your application for <strong>Fastit Music India</strong> has been approved.</p>
      <p>We've created your professional dashboard where you can start distributing your music world-wide.</p>
      
      <div style="background: #f9f9f9; padding: 20px; border-radius: 8px; margin: 20px 0;">
        <p style="margin: 0; font-size: 14px; color: #666;">Login Credentials:</p>
        <p style="margin: 10px 0 0 0;"><strong>Email / Username:</strong> ${email} (or ${username})</p>
        <p style="margin: 5px 0 0 0;"><strong>Password:</strong> <code style="background: #eee; padding: 2px 4px; border-radius: 4px;">${password}</code></p>
      </div>

      <p>For security reasons, we recommend changing your password after your first login.</p>
      
      <a href="${loginUrl}" style="display: inline-block; background: #FFD209; color: #000; padding: 12px 24px; border-radius: 6px; text-decoration: none; font-weight: bold; margin-top: 20px;">
        Login to Dashboard
      </a>

      <hr style="border: none; border-top: 1px solid #eee; margin: 30px 0;" />
      <p style="font-size: 12px; color: #999;">If you have any questions, reply to this email or reach out to support@fastitmusic.in</p>
    </div>
  `;

  const text = [
    "Congratulations! Your application for Fastit Music India has been approved.",
    "",
    "Login Credentials:",
    `Email / Username: ${email} (or ${username})`,
    `Temporary Password: ${password}`,
    "",
    `Login URL: ${loginUrl}`,
    "For security reasons, please change your password after your first login.",
    "",
    "Questions? Contact support@fastitmusic.in",
  ].join("\n");

  return sendResendEmail({
    to: email,
    subject: "Welcome to Fastit Music India | Your Account is Ready",
    html,
    text,
    mockSummary: `User: ${username}, Password: ${password}`,
  });
}

/**
 * Sends an approval notification when the applicant already had an existing portal account.
 */
export async function sendExistingUserApprovalEmail(
  email: string,
  username: string,
  applicationType: "ARTIST" | "LABEL" | string
): Promise<MailSendResult> {
  const loginUrl = getLoginUrl();
  const accountKind = applicationType === "LABEL" ? "Label" : "Artist";

  const html = `
    <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #eee; border-radius: 10px;">
      <h2 style="color: #FFD209;">Application Approved! 🚀</h2>
      <p>Great news! Your ${accountKind} application for <strong>Fastit Music India</strong> has been approved.</p>
      <p>Because an account already exists for <strong>${email}</strong>${username ? ` (${username})` : ""}, you can sign in using your existing password or reset it on the login page.</p>
      
      <a href="${loginUrl}" style="display: inline-block; background: #FFD209; color: #000; padding: 12px 24px; border-radius: 6px; text-decoration: none; font-weight: bold; margin-top: 20px;">
        Login to Dashboard
      </a>

      <hr style="border: none; border-top: 1px solid #eee; margin: 30px 0;" />
      <p style="font-size: 12px; color: #999;">If you need a new temporary password, use "Forgot Password" or contact support@fastitmusic.in</p>
    </div>
  `;

  const text = [
    `Your ${accountKind} application for Fastit Music India has been approved.`,
    `Sign in at ${loginUrl} using your existing password for ${email}${username ? ` (${username})` : ""}.`,
    "Need help? Contact support@fastitmusic.in",
  ].join("\n");

  return sendResendEmail({
    to: email,
    subject: `Fastit Music India | ${accountKind} Application Approved`,
    html,
    text,
    mockSummary: `Existing user approved: ${email} (${username})`,
  });
}

/**
 * Sends a password reset email to the user with their new temporary password.
 */
export async function sendPasswordResetEmail(
  email: string,
  newPassword: string,
  username?: string
): Promise<MailSendResult> {
  const loginUrl = getLoginUrl();

  const html = `
    <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #eee; border-radius: 10px;">
      <h2 style="color: #FFD209;">Password Reset Request</h2>
      <p>Hello ${username || email},</p>
      <p>A request has been made to reset your password for your <strong>Fastit Music India</strong> account.</p>
      
      <div style="background: #f9f9f9; padding: 20px; border-radius: 8px; margin: 20px 0;">
        <p style="margin: 0; font-size: 14px; color: #666;">Your New Login Credentials:</p>
        <p style="margin: 10px 0 0 0;"><strong>Email / Username:</strong> ${email}${username ? ` (or ${username})` : ""}</p>
        <p style="margin: 5px 0 0 0;"><strong>New Password:</strong> <code style="background: #eee; padding: 2px 4px; border-radius: 4px;">${newPassword}</code></p>
      </div>

      <p><strong>IMPORTANT:</strong> For security reasons, please login immediately and change your password in your account settings.</p>
      
      <a href="${loginUrl}" style="display: inline-block; background: #FFD209; color: #000; padding: 12px 24px; border-radius: 6px; text-decoration: none; font-weight: bold; margin-top: 20px;">
        Login to Dashboard
      </a>

      <hr style="border: none; border-top: 1px solid #eee; margin: 30px 0;" />
      <p style="font-size: 12px; color: #999;">If you didn't request this, please contact support immediately at support@fastitmusic.in</p>
    </div>
  `;

  const text = [
    `Hello ${username || email},`,
    "Your password for Fastit Music India has been reset.",
    `Email / Username: ${email}${username ? ` (or ${username})` : ""}`,
    `New Password: ${newPassword}`,
    `Login URL: ${loginUrl}`,
    "Please log in immediately and change your password in account settings.",
  ].join("\n");

  return sendResendEmail({
    to: email,
    subject: "Fastit Music India | Password Reset",
    html,
    text,
    mockSummary: `New Password: ${newPassword}`,
  });
}

/**
 * Sends a rejection email to an artist or label when their release is rejected.
 */
export async function sendReleaseRejectionEmail(
  email: string,
  releaseTitle: string,
  userName: string,
  adminFeedback?: string
): Promise<MailSendResult> {
  const dashboardUrl = `${process.env.NEXTAUTH_URL || "https://fastitmusic.in"}/dashboard`;

  const html = `
    <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #eee; border-radius: 10px;">
      <h2 style="color: #ef4444;">Release Rejected ❌</h2>
      <p>Hello ${userName},</p>
      <p>We've reviewed your submission <strong>"${releaseTitle}"</strong> and unfortunately, it has been rejected at this time.</p>
      
      ${adminFeedback ? `
      <div style="background: #fef2f2; padding: 20px; border-radius: 8px; margin: 20px 0; border: 1px solid #fee2e2;">
        <p style="margin: 0; font-size: 14px; color: #991b1b; font-weight: bold;">Feedback from Reviewer:</p>
        <p style="margin: 10px 0 0 0; color: #b91c1c; font-style: italic;">"${adminFeedback}"</p>
      </div>
      ` : ""}

      <p>Please review the feedback and make the necessary changes before resubmitting. You can update your release details and artwork in your dashboard.</p>
      
      <a href="${dashboardUrl}" style="display: inline-block; background: #FFD209; color: #000; padding: 12px 24px; border-radius: 6px; text-decoration: none; font-weight: bold; margin-top: 20px;">
        Go to Dashboard
      </a>

      <hr style="border: none; border-top: 1px solid #eee; margin: 30px 0;" />
      <p style="font-size: 12px; color: #999;">If you have any questions regarding this rejection, please reach out to our content team at support@fastitmusic.in</p>
    </div>
  `;

  return sendResendEmail({
    to: email,
    subject: `Action Required: Release Rejected - ${releaseTitle}`,
    html,
    mockSummary: `Release: ${releaseTitle}, Feedback: ${adminFeedback}`,
  });
}

/**
 * Sends a confirmation email to the candidate when they apply.
 */
export async function sendJobApplicationConfirmation(
  email: string,
  name: string,
  roleTitle: string
): Promise<MailSendResult> {
  const html = `
    <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #eee; border-radius: 10px;">
      <h2 style="color: #f00a88;">Application Received! 📝</h2>
      <p>Hello ${name},</p>
      <p>Thank you for your interest in joining <strong>Fastit Music India</strong>! We've received your application for the <strong>"${roleTitle}"</strong> role.</p>
      <p>Our review team is currently looking over your credentials and pitch. We typically get back to candidates within 3-5 business days.</p>
      
      <div style="background: #f9f9f9; padding: 15px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #f00a88;">
        <p style="margin: 0; font-size: 14px; color: #666;"><strong>Next Steps:</strong></p>
        <p style="margin: 5px 0 0 0; font-size: 13px; color: #333;">If your skills align with our current requirements, we will reach out to you via this email address to schedule an interview.</p>
      </div>

      <p>In the meantime, feel free to explore our public platform and catalog at <a href="https://fastitmusic.in" style="color: #f00a88; font-weight: bold; text-decoration: none;">fastitmusic.in</a>.</p>

      <hr style="border: none; border-top: 1px solid #eee; margin: 30px 0;" />
      <p style="font-size: 12px; color: #999;">This is an automated confirmation. Please do not reply directly to this email. For queries, contact careers@fastitmusic.in</p>
    </div>
  `;

  return sendResendEmail({
    to: email,
    subject: `Fastit Music India | Application Received - ${roleTitle}`,
    html,
    mockSummary: "Candidate confirmation sent.",
  });
}

/**
 * Sends status updates on job applications.
 */
export async function sendJobApplicationStatusUpdate(
  email: string,
  name: string,
  roleTitle: string,
  status: string
): Promise<MailSendResult> {
  const statusLabel = status.toUpperCase();
  let statusText = "";
  let statusColor = "#ffc301"; // Yellow for pending/review

  if (statusLabel === "REVIEWED") {
    statusText = "Our hiring team has completed the initial review of your portfolio and Cover Letter. Your profile has been shortlisted for further evaluation.";
    statusColor = "#00b0fc";
  } else if (statusLabel === "REJECTED") {
    statusText = "Thank you for taking the time to apply and share your portfolio with us. Unfortunately, we have decided not to move forward with your application for this specific position at this time. We will keep your resume on file for future openings that match your skills.";
    statusColor = "#ef4444";
  } else {
    statusText = "Your job application status has been updated to PENDING as we continue our review process.";
  }

  const html = `
    <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #eee; border-radius: 10px;">
      <h2 style="color: ${statusColor};">Application Status Update 📢</h2>
      <p>Hello ${name},</p>
      <p>We are writing to provide an update on your application for the <strong>"${roleTitle}"</strong> role at Fastit Music India.</p>
      
      <div style="background: #f9f9f9; padding: 20px; border-radius: 8px; margin: 20px 0; border-left: 4px solid ${statusColor};">
        <p style="margin: 0; font-size: 13px; color: #666; text-transform: uppercase; font-weight: bold; letter-spacing: 0.5px;">Current Status:</p>
        <p style="margin: 5px 0 10px 0; font-size: 16px; color: #000; font-weight: bold;">${statusLabel}</p>
        <p style="margin: 0; font-size: 14px; color: #333; line-height: 1.5;">${statusText}</p>
      </div>

      <p>If any next steps are required (such as scheduling an interview/technical task), our HR team will contact you directly via this thread.</p>
      
      <hr style="border: none; border-top: 1px solid #eee; margin: 30px 0;" />
      <p style="font-size: 12px; color: #999;">Best regards,<br/>Fastit Music India Talent Acquisition Team</p>
    </div>
  `;

  return sendResendEmail({
    to: email,
    subject: `Fastit Music India | Application Status Update - ${roleTitle}`,
    html,
    mockSummary: `Status changed to ${statusLabel}`,
  });
}

/**
 * Sends the official offer letter.
 */
export async function sendOfferLetterEmail(
  email: string,
  name: string,
  roleTitle: string
): Promise<MailSendResult> {
  const currentDate = new Date().toLocaleDateString("en-IN", {
    day: "numeric", month: "long", year: "numeric"
  });

  const html = `
    <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 25px; border: 2px solid #000; border-radius: 0px; box-shadow: 6px 6px 0px 0px #22c55e;">
      <div style="text-align: center; margin-bottom: 25px; border-bottom: 2px solid #eee; padding-bottom: 15px;">
        <h1 style="color: #22c55e; margin: 0 0 5px 0; font-size: 24px; font-weight: 900; letter-spacing: -0.5px;">FASTIT MUSIC INDIA</h1>
        <p style="margin: 0; font-size: 12px; color: #666; font-weight: bold; text-transform: uppercase; letter-spacing: 1px;">Official Offer of Employment</p>
      </div>

      <p style="font-size: 13px; color: #555; text-align: right; margin-bottom: 20px;"><strong>Date:</strong> ${currentDate}</p>
      
      <p>Dear <strong>${name}</strong>,</p>
      <p>On behalf of Fastit Music India, we are absolutely thrilled to offer you the position of <strong>"${roleTitle}"</strong>! Your outstanding skills, portfolio, and vision perfectly align with our mission to revolutionize independent music distribution in India.</p>
      
      <h3 style="color: #000; border-bottom: 1px solid #000; padding-bottom: 5px; margin-top: 25px;">Employment Terms & Details:</h3>
      <table style="width: 100%; border-collapse: collapse; margin: 15px 0; font-size: 14px;">
        <tr>
          <td style="padding: 8px 0; color: #666; width: 40%;"><strong>Role Title:</strong></td>
          <td style="padding: 8px 0; color: #000;"><strong>${roleTitle}</strong></td>
        </tr>
        <tr>
          <td style="padding: 8px 0; color: #666;"><strong>Department:</strong></td>
          <td style="padding: 8px 0; color: #000;">Engineering / Operations Support</td>
        </tr>
        <tr>
          <td style="padding: 8px 0; color: #666;"><strong>Employment Type:</strong></td>
          <td style="padding: 8px 0; color: #000;">Full-Time</td>
        </tr>
        <tr>
          <td style="padding: 8px 0; color: #666;"><strong>Location:</strong></td>
          <td style="padding: 8px 0; color: #000;">Assam / Remote Option</td>
        </tr>
        <tr>
          <td style="padding: 8px 0; color: #666;"><strong>Joining Date:</strong></td>
          <td style="padding: 8px 0; color: #000;">Within next 15-30 days (To be mutually agreed)</td>
        </tr>
      </table>

      <div style="background: #f0fdf4; border: 1px solid #bbf7d0; padding: 15px; border-radius: 4px; margin: 25px 0;">
        <p style="margin: 0; font-size: 13px; color: #166534; line-height: 1.5;">
          <strong>What's Next:</strong> Please review this offer. If you accept, please reply to this email stating your confirmation. Our HR operations manager will contact you with onboarding documents and contract signature portals shortly.
        </p>
      </div>

      <p>We are incredibly excited about the prospect of you joining the team and helping shape the future of independent Indian music acts!</p>
      
      <p style="margin-top: 30px; margin-bottom: 0;">Sincerely,</p>
      <p style="margin: 5px 0 0 0; font-weight: bold; color: #22c55e;">Aashish Verma</p>
      <p style="margin: 0; font-size: 12px; color: #666;">Founder & Director, Fastit Music India</p>
    </div>
  `;

  return sendResendEmail({
    to: email,
    subject: `Official Offer of Employment | ${roleTitle} - Fastit Music India`,
    html,
    mockSummary: "Offer letter sent successfully!",
  });
}
