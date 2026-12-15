"use client";
export default function PrintButton() {
  return <button onClick={() => window.print()} className="btn-primary text-sm">প্রিন্ট করুন</button>;
}
