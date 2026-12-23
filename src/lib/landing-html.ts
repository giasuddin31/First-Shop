import postcss, { type ChildNode, type Rule } from "postcss";

const SCOPE = ".landing-content";
const ROOT = /^(?:html|body|:root)(?![\w-])/i;

/** একটা সিলেক্টরকে ল্যান্ডিং-এর ভেতরে সীমাবদ্ধ করে; html/body/:root বলতে ল্যান্ডিং-এর মোড়কটা বোঝায় */
function scopeSelector(sel: string): string {
  let rest = sel.trim();
  if (!ROOT.test(rest)) return `${SCOPE} ${rest}`;
  // "html body.x > .y" → শুরুর html/body অংশগুলো বাদ, সাথের ক্লাস (.x) থেকে যায়
  let own = "";
  while (ROOT.test(rest)) {
    rest = rest.replace(ROOT, "");
    const suffix = rest.match(/^[^\s>+~]*/)![0];
    own += suffix;
    rest = rest.slice(suffix.length);
    const next = rest.replace(/^\s*>?\s*/, "");
    if (!ROOT.test(next)) break;
    rest = next;
  }
  const scoped = SCOPE + own + rest;
  // স্ক্রিপ্ট পরে <body>-তে ক্লাস বসালেও (যেমন body.menu-open .menu) যেন কাজ করে
  return own.startsWith(".") && rest.trim() ? `${scoped}, body${own} ${SCOPE}${rest}` : scoped;
}

function insideRuleOrKeyframes(node: Rule) {
  let p = node.parent as ChildNode | undefined;
  while (p) {
    if (p.type === "rule" || (p.type === "atrule" && /keyframes$/i.test(p.name))) return true;
    p = p.parent as ChildNode | undefined;
  }
  return false;
}

/**
 * পেস্ট করা ডিজাইনের CSS শুধু ল্যান্ডিং-এর অংশে লাগে।
 * না হলে "*{padding:0}", "button{...}", ".card{...}"-এর মতো সাধারণ নিয়ম নিচের চেকআউট ফর্ম ভেঙে দেয়।
 */
export function scopeLandingCss(css: string): string {
  try {
    const root = postcss.parse(css);
    root.walkRules((rule) => {
      if (insideRuleOrKeyframes(rule)) return;
      const isRoot = rule.selectors.some((s) => /^(?:html|body|:root)$/i.test(s.trim()));
      rule.selectors = rule.selectors.map(scopeSelector);
      // body-তে overflow hidden পুরো পেজে লাগত; মোড়কে hidden দিলে ভেতরের sticky হেডার আটকায় না
      if (isRoot) rule.walkDecls(/^overflow(-x|-y)?$/i, (d) => { if (d.value.trim() === "hidden") d.value = "clip"; });
    });
    return root.toString();
  } catch {
    return css; // ভাঙা CSS হলে যেমন আছে তেমনই
  }
}

/** পেস্ট করা পূর্ণ HTML ডকুমেন্ট থেকে স্টাইল, বডি ও স্ক্রিপ্ট আলাদা করে */
export function splitLandingHtml(html: string) {
  const head = html.match(/<head[^>]*>([\s\S]*?)<\/head>/i)?.[1] ?? "";
  const bodyTag = html.match(/<body\b[^>]*>/i)?.[0] ?? "";
  const attr = (name: string) => bodyTag.match(new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, "i"))?.slice(1).find((x) => x !== undefined)?.replace(/"/g, "&quot;") ?? "";
  let body = html.match(/<body[^>]*>([\s\S]*)<\/body>/i)?.[1] ?? html.replace(/<head[^>]*>[\s\S]*?<\/head>/i, "").replace(/<\/?(html|!doctype)[^>]*>/gi, "");
  const styles: string[] = [];
  const collectStyles = (src: string) =>
    src.replace(/<style[^>]*>[\s\S]*?<\/style>|<link[^>]+rel=["']?stylesheet["']?[^>]*>/gi, (m) => {
      styles.push(m.replace(/^(<style[^>]*>)([\s\S]*)(<\/style>)$/i, (_, open, css, close) => open + scopeLandingCss(css) + close));
      return "";
    });
  collectStyles(head);
  body = collectStyles(body);
  const scripts: string[] = [];
  const collectScripts = (src: string) =>
    src.replace(/<script[\s\S]*?<\/script>/gi, (m) => {
      scripts.push(m);
      return "";
    });
  collectScripts(head);
  body = collectScripts(body);
  const title = head.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]?.trim();
  return { styles: styles.join("\n"), body, scripts: scripts.join("\n"), title, bodyClass: attr("class"), bodyStyle: attr("style") };
}
