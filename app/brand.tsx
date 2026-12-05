import { Heart, Waves } from "lucide-react";

export default function Brand() {
  return (
    <span className="brand" aria-label="Slow Dating">
      <span className="brand-mark" aria-hidden="true">
        <Heart size={20} />
        <Waves size={18} />
      </span>
      <span>slow <em>dating</em><b>.</b></span>
    </span>
  );
}
