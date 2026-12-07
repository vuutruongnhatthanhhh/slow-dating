"use client";

import { useActionState } from "react";
import { characters } from "../../letters";
import { saveSettings, uploadAvatar } from "../../profile-actions";
import { interests, type Profile } from "../../profile";

export default function SettingsForm({ profile, mode }: { profile: Profile; mode: "avatar" | "details" }) {
  const [state, action, pending] = useActionState(mode === "avatar" ? uploadAvatar : saveSettings, {});

  return <form className="account-form" action={action}>
    {mode === "avatar" ? (
      <label className="name-field">
        <span>Ảnh đại diện</span>
        <input name="avatar" type="file" accept="image/jpeg,image/png,image/webp,image/avif,image/gif" required />
      </label>
    ) : (
      <>
        <label className="name-field"><span>Tên hiển thị</span>
          <input name="name" defaultValue={profile.name} maxLength={24} autoComplete="nickname" required />
        </label>
        <p className="locked-gender"><strong>Giới tính nhân vật</strong> {characters[profile.gender].label}</p>
        <label className="name-field"><span>Quan tâm đến</span>
          <select name="interest" defaultValue={profile.interest}>
            {interests.map((interest) => <option value={interest} key={interest}>
              {interest === "both" ? "Cả hai" : characters[interest].label}
            </option>)}
          </select>
        </label>
      </>
    )}
    {state.error && <p className="form-error" role="alert">{state.error}</p>}
    <button type="submit" className={`button ${mode === "avatar" ? "compose-button" : "button-green wizard-next"}`} disabled={pending}>
      {pending ? "Đang lưu…" : mode === "avatar" ? "Tải ảnh lên" : "Lưu thay đổi"}
    </button>
  </form>;
}
