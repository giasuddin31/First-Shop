"use client";
import { useState } from "react";
import { useFormStatus } from "react-dom";
import { Loader2 } from "lucide-react";

export function SubmitButton({ children, className = "btn-primary" }: { children: React.ReactNode; className?: string }) {
  const { pending } = useFormStatus();
  return (
    <button disabled={pending} className={className}>
      {pending && <Loader2 size={16} className="animate-spin" />} {children}
    </button>
  );
}

/** দুই ক্লিকে ডিলিট — ভুল করে ডিলিট হওয়া ঠেকায় */
export function ConfirmSubmit({ children, className = "btn-danger text-sm", confirmText = "নিশ্চিত? আবার ক্লিক করুন" }: { children: React.ReactNode; className?: string; confirmText?: string }) {
  const [armed, setArmed] = useState(false);
  const { pending } = useFormStatus();
  return (
    <button
      className={className}
      disabled={pending}
      onClick={(e) => {
        if (!armed) {
          e.preventDefault();
          setArmed(true);
          setTimeout(() => setArmed(false), 4000);
        }
      }}
    >
      {armed ? confirmText : children}
    </button>
  );
}
