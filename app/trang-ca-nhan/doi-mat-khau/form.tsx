"use client";

import { useActionState } from "react";
import { changePassword } from "../../auth/actions";

export default function ChangePasswordForm() {
  const [state, action, pending] = useActionState(changePassword, {});

  return (
    <form className="account-form" action={action}>
      {state.error && <p className="form-error" role="alert">{state.error}</p>}
      {state.message && <p className="account-notice" role="status">{state.message}</p>}
      <label className="name-field">
        <span>Mật khẩu hiện tại</span>
        <input name="currentPassword" type="password" autoComplete="current-password" maxLength={128} required />
      </label>
      <label className="name-field">
        <span>Mật khẩu mới</span>
        <input name="password" type="password" autoComplete="new-password" minLength={8} maxLength={128} required />
      </label>
      <label className="name-field">
        <span>Nhập lại mật khẩu mới</span>
        <input name="confirmation" type="password" autoComplete="new-password" minLength={8} maxLength={128} required />
      </label>
      <button type="submit" className="button button-green wizard-next" disabled={pending}>
        {pending ? "Đang lưu…" : "Lưu mật khẩu mới"}
      </button>
    </form>
  );
}
