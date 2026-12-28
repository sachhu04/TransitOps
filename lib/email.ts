import { send, type EmailJSResponseStatus } from '@emailjs/nodejs';

type EmailResult =
  | {
      success: true;
      info: EmailJSResponseStatus;
      error?: never;
    }
  | {
      success: false;
      error: unknown;
      info?: never;
    };

export const sendEmail = async ({
  to,
  subject,
  html,
}: {
  to: string;
  subject: string;
  html: string;
}): Promise<EmailResult> => {
  try {
    const SERVICE_ID = process.env.EMAILJS_SERVICE_ID;
    const TEMPLATE_ID = process.env.EMAILJS_TEMPLATE_ID;
    const PUBLIC_KEY = process.env.EMAILJS_PUBLIC_KEY;
    const PRIVATE_KEY = process.env.EMAILJS_PRIVATE_KEY;

    if (!SERVICE_ID || !TEMPLATE_ID || !PUBLIC_KEY || !PRIVATE_KEY) {
      throw new Error('EmailJS environment variables are missing.');
    }

    const templateParams = {
      to_email: to,
      subject,
      message: html,
    };

    const info = await send(
      SERVICE_ID,
      TEMPLATE_ID,
      templateParams,
      {
        publicKey: PUBLIC_KEY,
        privateKey: PRIVATE_KEY,
      }
    );

    return { success: true, info };
  } catch (error) {
    console.error('EmailJS error:', error);

    return { success: false, error };
  }
};