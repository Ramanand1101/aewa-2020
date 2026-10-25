// Turns an awareness post's plain-text body into typed blocks for real
// typography — the admin textarea stays plain text, but a few light,
// WhatsApp-style conventions (the exact ones these messages already arrive
// in) get parsed into an emoji sub-heading, a numbered/bulleted list, or a
// pull-quote instead of one undifferentiated wall of text:
//   🚦 Some heading        -> sub-heading (short line starting with an emoji)
//   1. First rule          -> numbered list (consecutive "N. " lines)
//   - Some point           -> bullet list (consecutive "- " lines)
//   "A quoted line"        -> pull-quote (a whole line wrapped in quotes)
//   anything else          -> paragraph
export function parseAwarenessBody(text) {
  const lines = String(text || "").split(/\r?\n/);
  const blocks = [];
  let i = 0;

  const isNumbered = (l) => /^\d+\.\s+/.test(l);
  const isBulleted = (l) => /^[-•]\s+/.test(l);
  const isQuoted = (l) => /^["“][\s\S]+["”]$/.test(l);

  while (i < lines.length) {
    const line = lines[i].trim();
    if (!line) {
      i++;
      continue;
    }

    if (isNumbered(line)) {
      const items = [];
      while (i < lines.length && isNumbered(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ""));
        i++;
      }
      blocks.push({ type: "ol", items });
      continue;
    }

    if (isBulleted(line)) {
      const items = [];
      while (i < lines.length && isBulleted(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-•]\s+/, ""));
        i++;
      }
      blocks.push({ type: "ul", items });
      continue;
    }

    if (isQuoted(line)) {
      blocks.push({ type: "quote", text: line.replace(/^["“]/, "").replace(/["”]$/, "") });
      i++;
      continue;
    }

    let emojiMatch = null;
    try {
      emojiMatch = line.match(/^(\p{Extended_Pictographic}[️‍]*)\s*(.+)$/u);
    } catch {
      // Unicode property escapes unsupported — just falls through to a
      // normal paragraph below, never crashes the render.
    }
    if (emojiMatch && line.length < 90) {
      blocks.push({ type: "heading", emoji: emojiMatch[1], text: emojiMatch[2] });
      i++;
      continue;
    }

    const paraLines = [line];
    i++;
    while (i < lines.length && lines[i].trim() && !isNumbered(lines[i].trim()) && !isBulleted(lines[i].trim()) && !isQuoted(lines[i].trim())) {
      paraLines.push(lines[i].trim());
      i++;
    }
    blocks.push({ type: "p", text: paraLines.join(" ") });
  }

  return blocks;
}
