"use client";

import { ArrowRight, Eye, EyeOff, MailCheck } from "lucide-react";
import Link from "next/link";
import { useActionState, useEffect, useRef, useState } from "react";
import { submitAuth, verifyEmail, type AuthMode } from "./actions";

const submitLabels = {
  login: "Đăng nhập",
  register: "Tạo tài khoản",
  forgot: "Gửi liên kết đặt lại",
  resend: "Gửi lại thư xác nhận",
  reset: "Lưu mật khẩu mới",
};

function RegistrationComplete({ email }: { email: string }) {
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => { title.current?.focus(); }, []);

  return (
    <div className="registration-complete">
      <span className="help-icon" aria-hidden="true"><MailCheck size={24} /></span>
      <h1 id="account-title" ref={title} tabIndex={-1}>Kiểm tra email</h1>
      <p className="wizard-description">
        Mở hộp thư <strong>{email}</strong> và bấm vào liên kết trong thư Slow Dating để xác nhận tài khoản.
      </p>
      <p className="registration-spam-hint">Chưa thấy thư? Kiểm tra mục Thư rác.</p>
      <Link className="button button-green wizard-next" href="/login">
        Về đăng nhập <ArrowRight size={17} aria-hidden="true" />
      </Link>
      <div className="account-links"><Link href="/resend-confirmation">Gửi lại thư xác nhận</Link></div>
    </div>
  );
}

export function AuthForm({ mode, configured, notice, initialEmail }: {
  mode: AuthMode; configured: boolean; notice?: string; initialEmail?: string;
}) {
  const [state, action, pending] = useActionState(submitAuth.bind(null, mode), {});
  const [visible, setVisible] = useState(false);
  const [email, setEmail] = useState(initialEmail ?? "");
  const newPassword = mode === "register" || mode === "reset";
  if (mode === "register" && state.registrationEmail) return <RegistrationComplete email={state.registrationEmail} />;

  return (
    <>
      {mode === "register" && <>
        <h1 id="account-title">Đăng ký</h1>
        <p className="wizard-description">Tạo tài khoản và xác nhận email để bắt đầu.</p>
      </>}
      {!configured && <p className="account-notice">Dự án đang chờ cấu hình Supabase.</p>}
      {notice && <p className="account-notice" role="status">{notice}</p>}
      {state.message && <p className="account-notice" role="status">{state.message}</p>}
      {state.error && <p className="form-error" role="alert">{state.error}</p>}
      <form className="account-form" action={action}>
        {mode !== "reset" && <label className="name-field">
          <span>Email</span>
          {/* Controlled, so the reset after a failed submit keeps the email that was typed. */}
          <input name="email" type="email" autoComplete="email" placeholder="ban@example.com" value={email}
            onChange={(event) => setEmail(event.target.value)} required />
        </label>}
        {(mode === "login" || newPassword) && <div className="password-field">
          <label className="name-field">
            <span>{mode === "reset" ? "Mật khẩu mới" : "Mật khẩu"}</span>
            <input name="password" type={visible ? "text" : "password"} autoComplete={newPassword ? "new-password" : "current-password"}
              minLength={newPassword ? 8 : undefined} maxLength={128} required />
          </label>
          <button type="button" className="icon-button password-toggle" onClick={() => setVisible(!visible)}
            aria-label={visible ? "Ẩn mật khẩu" : "Hiện mật khẩu"}>
            {visible ? <EyeOff size={17} /> : <Eye size={17} />}
          </button>
        </div>}
        {newPassword && <label className="name-field">
          <span>Nhập lại mật khẩu</span>
          <input name="confirmation" type={visible ? "text" : "password"} autoComplete="new-password" minLength={8} maxLength={128} required />
        </label>}
        {mode === "login" && <Link className="account-text-link account-forgot" href="/forgot-password">Quên mật khẩu?</Link>}
        <button type="submit" disabled={!configured || pending} className="button button-green wizard-next">
          {pending ? "Đang xử lý…" : submitLabels[mode]} <ArrowRight size={17} aria-hidden="true" />
        </button>
      </form>
      <div className="account-links">
        {mode === "login" ? <Link href="/register">Đăng ký</Link> : <Link href="/login">Về đăng nhập</Link>}
        {state.showResend && <Link href="/resend-confirmation">Gửi lại thư xác nhận</Link>}
      </div>
    </>
  );
}

export function VerifyForm({ type, token }: { type: "email" | "recovery"; token: string }) {
  const [state, action, pending] = useActionState(verifyEmail, {});
  return (
    <form action={action}>
      <input type="hidden" name="type" value={type} />
      <input type="hidden" name="token_hash" value={token} />
      {state.error && <p className="form-error" role="alert">{state.error}</p>}
      <button type="submit" className="button button-green wizard-next" disabled={pending}>
        {pending ? "Đang xác thực…" : type === "recovery" ? "Tiếp tục đặt lại mật khẩu" : "Xác nhận email"}
        <ArrowRight size={17} aria-hidden="true" />
      </button>
      {state.error && <div className="account-links">
        <Link href={type === "recovery" ? "/forgot-password" : "/resend-confirmation"}>Yêu cầu liên kết mới</Link>
      </div>}
    </form>
  );
}
