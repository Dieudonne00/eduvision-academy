"use client";

import { useActionState } from "react";
import { submitPayment } from "./actions";

// One button: "I have paid". The admin matches it against the MoMo account.
export default function PaymentForm({ courseId, slug, total }) {
  const [state, action, pending] = useActionState(submitPayment, null);

  return (
    <form
      action={action}
      className="pay-form"
      onSubmit={(e) => {
        if (!window.confirm(`Did you complete the MoMo payment of ${total}?`)) e.preventDefault();
      }}
    >
      <input type="hidden" name="course_id" value={courseId} />
      <input type="hidden" name="slug" value={slug} />
      {state?.error && <p className="error" role="alert">{state.error}</p>}
      <button type="submit" className="btn btn-primary btn-lg paid-btn" disabled={pending}>
        {pending ? <><span className="spinner" aria-hidden="true" /> Sending…</> : <>✅ I have paid {total}</>}
      </button>
    </form>
  );
}
