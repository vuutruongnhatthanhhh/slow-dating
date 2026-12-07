import "server-only";
import nodemailer from "nodemailer";

const messages = {
  signup: {
    subject: "Xác nhận tài khoản Slow Dating",
    description: "Xác nhận email để tạo nhân vật và bắt đầu câu thư ở Đảo tâm sự.",
    button: "Xác nhận email",
  },
  recovery: {
    subject: "Đặt lại mật khẩu Slow Dating",
    description: "Mở liên kết bên dưới để tạo mật khẩu mới cho tài khoản của bạn.",
    button: "Đặt lại mật khẩu",
  },
} as const;

export type AuthMailKind = keyof typeof messages;

export function smtpConfig() {
  const host = process.env.SMTP_HOST?.trim();
  const port = Number(process.env.SMTP_PORT);
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS;
  if (!host || !Number.isInteger(port) || port < 1 || port > 65535 || !user || !pass) return null;
  return { host, port, user, pass };
}

export async function sendAuthMail(config: NonNullable<ReturnType<typeof smtpConfig>>, to: string, kind: AuthMailKind, link: URL) {
  const { host, port, user, pass } = config;
  const localSmtp = host === "localhost" || host === "127.0.0.1" || host === "::1";
  const secure = port === 465;
  const transporter = nodemailer.createTransport({
    host,
    port,
    secure,
    requireTLS: !secure && !localSmtp,
    auth: { user, pass },
    connectionTimeout: 2500,
    greetingTimeout: 2000,
    socketTimeout: 3000,
  });
  const { subject, description, button } = messages[kind];
  const href = link.href.replaceAll("&", "&amp;");
  const footer = "Nếu bạn không thực hiện yêu cầu này, bạn có thể bỏ qua thư.";
  await transporter.sendMail({
    from: { name: "Slow Dating", address: user },
    to: { name: "", address: to },
    subject,
    text: `${description}\n\n${link.href}\n\n${footer}`,
    html: `<div lang="vi" style="max-width:520px;margin:auto;padding:24px;background:#fff9f0;color:#2f4637;font-family:Arial,sans-serif">
      <h1>${subject}</h1>
      <p>${description}</p>
      <p><a href="${href}" style="display:inline-block;padding:12px 18px;border-radius:8px;background:#486950;color:#fff;text-decoration:none">${button}</a></p>
      <p>${footer}</p>
    </div>`,
  });
}
