import { siFacebook, siInstagram, siYoutube, siTiktok, siWhatsapp } from "simple-icons";

const ICONS = { facebook: siFacebook, instagram: siInstagram, youtube: siYoutube, tiktok: siTiktok, whatsapp: siWhatsapp };
export type SocialName = keyof typeof ICONS;

export function SocialIcon({ name, size = 20, color }: { name: SocialName; size?: number; color?: string }) {
  const i = ICONS[name];
  return (
    <svg role="img" viewBox="0 0 24 24" width={size} height={size} fill={color || `#${i.hex}`} aria-label={i.title}>
      <path d={i.path} />
    </svg>
  );
}

export function waLink(phone: string, text?: string) {
  const p = phone.replace(/\D/g, "").replace(/^0/, "880");
  return `https://wa.me/${p}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
}
