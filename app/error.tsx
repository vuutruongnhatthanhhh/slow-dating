"use client";

import AuthShell from "./auth/shell";

export default function AppError({ retry }: { retry: () => void }) {
  return <AuthShell
    title="Chưa thể tải Slow Dating"
    description="Kết nối có thể đang bị gián đoạn. Bạn thử tải lại trang nhé."
  >
    <button type="button" className="button button-green wizard-next" onClick={() => retry()}>
      Thử lại
    </button>
  </AuthShell>;
}
