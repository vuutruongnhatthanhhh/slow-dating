"use client";

import { Heart, MessageCircle, Send, UserRoundCheck, UserRoundPlus } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { emptyReaction, readReactions, updateReaction } from "../activity";

export default function LetterFeedback({ id }: { id: string }) {
  const [value, setValue] = useState(() => readReactions()[id] ?? emptyReaction);
  const [expanded, setExpanded] = useState(false);
  const [draft, setDraft] = useState("");
  const field = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (expanded) field.current?.focus();
  }, [expanded]);

  function addComment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const body = draft.trim();
    if (!body) return;
    setValue(updateReaction(id, (old) => ({ ...old, comments: [...old.comments, body] })));
    setDraft("");
    field.current?.focus({ preventScroll: true });
  }

  return (
    <div className="letter-feedback">
      <div className="letter-actions">
        <button type="button" aria-pressed={value.liked}
          onClick={() => setValue(updateReaction(id, (old) => ({ ...old, liked: !old.liked })))}>
          <Heart size={16} aria-hidden="true" /> Thích
        </button>
        <button type="button" aria-expanded={expanded} aria-controls="letter-comments" onClick={() => setExpanded(!expanded)}>
          <MessageCircle size={16} aria-hidden="true" /> Bình luận
          {value.comments.length > 0 && <span className="comment-count">{value.comments.length}</span>}
        </button>
        <button type="button" aria-pressed={value.connected}
          title={value.connected ? "Hủy lời mời kết nối" : "Gửi lời mời kết nối"}
          onClick={() => setValue(updateReaction(id, (old) => ({ ...old, connected: !old.connected })))}>
          {value.connected ? <UserRoundCheck size={16} aria-hidden="true" /> : <UserRoundPlus size={16} aria-hidden="true" />}
          Kết nối
        </button>
      </div>
      {value.connected && <p className="connection-status" role="status">Đã lưu lời mời kết nối.</p>}
      <section className="letter-comments" id="letter-comments" hidden={!expanded} aria-label="Bình luận">
        {value.comments.length > 0 && (
          <ul className="comment-list">
            {value.comments.map((comment, index) => (
              <li key={index}><strong>Bạn</strong><p>{comment}</p></li>
            ))}
          </ul>
        )}
        <form className="comment-form" onSubmit={addComment}>
          <label htmlFor="comment-draft">Bình luận của bạn</label>
          <textarea ref={field} id="comment-draft" rows={2} value={draft} onChange={(event) => setDraft(event.target.value)}
            placeholder="Gửi vài lời đến người viết…" />
          <button type="submit" className="button button-green" disabled={!draft.trim()}>
            Gửi bình luận <Send size={15} aria-hidden="true" />
          </button>
        </form>
      </section>
    </div>
  );
}
