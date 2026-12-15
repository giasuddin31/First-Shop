/** কাস্টমারের প্রোফাইল ছবি; না থাকলে নামের প্রথম অক্ষর */
export default function Avatar({ src, name, size = 40, className = "" }: { src?: string | null; name?: string | null; size?: number; className?: string }) {
  const initial = Array.from((name || "").trim())[0]?.toUpperCase() || "?";
  const style = { width: size, height: size, fontSize: Math.round(size * 0.42) };
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt={name ? `${name}-এর ছবি` : "প্রোফাইল ছবি"} width={size} height={size} style={style} className={`shrink-0 rounded-full object-cover ${className}`} />;
  }
  return (
    <span aria-hidden="true" style={style} className={`flex shrink-0 items-center justify-center rounded-full bg-brand/10 font-bold text-brand ${className}`}>
      {initial}
    </span>
  );
}
