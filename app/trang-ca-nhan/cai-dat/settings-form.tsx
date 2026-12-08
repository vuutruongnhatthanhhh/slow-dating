"use client";

import Image from "next/image";
import { useActionState, useEffect, useRef, useState } from "react";
import { characters } from "../../letters";
import { saveSettings, uploadAvatar } from "../../profile-actions";
import { interests, profileNameMaxLength, type Profile } from "../../profile";

export function AvatarSettingsForm({ currentAvatar }: { currentAvatar: string }) {
  const [state, action, pending] = useActionState(uploadAvatar, {});
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const activePreview = useRef<string | null>(null);

  useEffect(() => () => {
    if (activePreview.current) URL.revokeObjectURL(activePreview.current);
  }, []);

  function previewFile(file?: File) {
    const nextPreview = file ? URL.createObjectURL(file) : null;
    if (activePreview.current) URL.revokeObjectURL(activePreview.current);
    activePreview.current = nextPreview;
    setPreviewUrl(nextPreview);
  }

  return <div className="settings-avatar">
    <Image
      key={previewUrl ?? currentAvatar}
      src={previewUrl ?? currentAvatar}
      alt={previewUrl ? "Xem trước ảnh đại diện" : "Ảnh đại diện hiện tại"}
      width={62}
      height={62}
      unoptimized
      onError={() => {
        if (previewUrl && activePreview.current === previewUrl) previewFile();
      }}
    />
    <form className="account-form" action={action} onReset={() => previewFile()}>
      <label className="name-field">
        <span>Ảnh đại diện</span>
        <input name="avatar" type="file" accept="image/jpeg,image/png,image/webp,image/avif,image/gif"
          onChange={(event) => previewFile(event.currentTarget.files?.[0])} required />
      </label>
      {state.error && <p className="form-error" role="alert">{state.error}</p>}
      <button type="submit" className="button compose-button" disabled={pending}>
        {pending ? "Đang lưu…" : "Tải ảnh lên"}
      </button>
    </form>
  </div>;
}

export default function SettingsForm({ profile }: { profile: Profile }) {
  const [state, action, pending] = useActionState(saveSettings, {});

  return <form className="account-form" action={action}>
    <label className="name-field">
      <span id="settings-name-label">Tên hiển thị</span>
      <input name="name" defaultValue={profile.name} maxLength={profileNameMaxLength} autoComplete="nickname"
        aria-labelledby="settings-name-label" aria-describedby="settings-name-limit" required />
      <small id="settings-name-limit">Tối đa {profileNameMaxLength} ký tự</small>
    </label>
    <p className="locked-gender"><strong>Giới tính nhân vật</strong> {characters[profile.gender].label}</p>
    <label className="name-field"><span>Quan tâm đến</span>
      <select name="interest" defaultValue={profile.interest}>
        {interests.map((interest) => <option value={interest} key={interest}>
          {interest === "both" ? "Cả hai" : characters[interest].label}
        </option>)}
      </select>
    </label>
    {state.error && <p className="form-error" role="alert">{state.error}</p>}
    <button type="submit" className="button button-green wizard-next" disabled={pending}>
      {pending ? "Đang lưu…" : "Lưu thay đổi"}
    </button>
  </form>;
}
