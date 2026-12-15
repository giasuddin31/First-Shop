/** পেস্ট করা পূর্ণ HTML ডকুমেন্ট থেকে স্টাইল, বডি ও স্ক্রিপ্ট আলাদা করে */
export function splitLandingHtml(html: string) {
  const head = html.match(/<head[^>]*>([\s\S]*?)<\/head>/i)?.[1] ?? "";
  let body = html.match(/<body[^>]*>([\s\S]*)<\/body>/i)?.[1] ?? html.replace(/<head[^>]*>[\s\S]*?<\/head>/i, "").replace(/<\/?(html|!doctype)[^>]*>/gi, "");
  const styles: string[] = [];
  const collectStyles = (src: string) =>
    src.replace(/<style[^>]*>[\s\S]*?<\/style>|<link[^>]+rel=["']?stylesheet["']?[^>]*>/gi, (m) => {
      styles.push(m);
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
  return { styles: styles.join("\n"), body, scripts: scripts.join("\n"), title };
}
