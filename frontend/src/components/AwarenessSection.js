"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { useLanguage } from "@/lib/LanguageContext";
import { parseAwarenessBody } from "@/lib/awarenessFormat";

function Block({ block }) {
  if (block.type === "heading") {
    return (
      <h4 className="font-serif mt-5 flex items-center gap-2 text-base font-bold text-ink first:mt-0 sm:text-lg">
        <span aria-hidden className="text-xl leading-none">{block.emoji}</span>
        <span>{block.text}</span>
      </h4>
    );
  }
  if (block.type === "ol") {
    return (
      <ol className="mt-3 space-y-2.5">
        {block.items.map((it, j) => (
          <li key={j} className="flex gap-3 text-[15px] leading-relaxed text-ink/80">
            <span className="round-full flex h-6 w-6 shrink-0 items-center justify-center bg-saffron/15 text-xs font-bold text-saffron">
              {j + 1}
            </span>
            <span className="pt-0.5">{it}</span>
          </li>
        ))}
      </ol>
    );
  }
  if (block.type === "ul") {
    return (
      <ul className="mt-3 space-y-2">
        {block.items.map((it, j) => (
          <li key={j} className="flex gap-2.5 text-[15px] leading-relaxed text-ink/80">
            <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-green" aria-hidden />
            <span>{it}</span>
          </li>
        ))}
      </ul>
    );
  }
  if (block.type === "quote") {
    return (
      <blockquote className="round-lg mt-5 border-l-4 border-saffron bg-saffron/5 py-3 pl-4 pr-3 text-[15px] italic leading-relaxed text-ink/85">
        “{block.text}”
      </blockquote>
    );
  }
  return <p className="mt-3 text-[15px] leading-relaxed text-ink/80 first:mt-0">{block.text}</p>;
}

function AwarenessCard({ post }) {
  const { t, lang } = useLanguage();
  const [expanded, setExpanded] = useState(false);

  const title = lang === "hi" ? post.titleHi : post.titleEn;
  const body = lang === "hi" ? post.bodyHi : post.bodyEn;
  const authorTitle = lang === "hi" ? post.authorTitleHi : post.authorTitleEn;
  const blocks = parseAwarenessBody(body);
  const visibleBlocks = expanded ? blocks : blocks.slice(0, 2);
  const hasMore = blocks.length > visibleBlocks.length;

  return (
    <article className="round-xl overflow-hidden border border-ink/10 bg-white shadow-sm">
      <div className="border-b border-ink/[0.06] bg-gradient-to-r from-saffron/10 to-transparent px-5 py-4 sm:px-6">
        <h3 className="font-serif text-xl font-bold leading-snug text-ink sm:text-2xl">{title}</h3>
        {(post.author || authorTitle) && (
          <p className="font-hi mt-1.5 text-xs font-semibold uppercase tracking-wide text-saffron">
            {[authorTitle, post.author].filter(Boolean).join(" — ")}
          </p>
        )}
      </div>
      <div className="font-hi px-5 py-5 sm:px-6">
        {visibleBlocks.map((b, i) => (
          <Block key={i} block={b} />
        ))}
        {(hasMore || expanded) && (
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="round-full mt-5 inline-flex items-center gap-1.5 border border-saffron px-4 py-2 text-xs font-bold uppercase tracking-wide text-saffron transition hover:bg-saffron hover:text-white"
          >
            {expanded ? t("home2.awareness.readLess") : t("home2.awareness.readMore")}
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" className={`transition-transform ${expanded ? "rotate-180" : ""}`}>
              <path d="M6 9l6 6 6-6" />
            </svg>
          </button>
        )}
      </div>
    </article>
  );
}

export default function AwarenessSection() {
  const { t } = useLanguage();
  const [posts, setPosts] = useState(null);

  useEffect(() => {
    apiFetch("/api/awareness")
      .then((d) => setPosts(d.posts || []))
      .catch(() => setPosts([]));
  }, []);

  if (!posts || posts.length === 0) return null;

  return (
    <section className="w-full bg-mist">
      <div className="section-wide">
        <div className="text-center">
          <span className="round-full inline-flex items-center gap-2 bg-saffron/10 px-4 py-1.5 text-xs font-extrabold uppercase tracking-[0.16em] text-saffron">
            {t("home2.awareness.eyebrow")}
          </span>
          <h2 className="font-hero mt-5 text-4xl font-extrabold leading-[1.1] text-ink sm:text-5xl lg:text-6xl">
            {t("home2.awareness.heading")} <span className="text-saffron">{t("home2.awareness.heading2")}</span>
          </h2>
          <p className="font-hi mx-auto mt-5 max-w-xl text-base leading-relaxed text-ink/65">{t("home2.awareness.subheading")}</p>
        </div>

        <div className={`mx-auto mt-10 grid gap-6 ${posts.length === 1 ? "max-w-3xl" : "max-w-5xl lg:grid-cols-2"}`}>
          {posts.map((p) => (
            <AwarenessCard key={p._id} post={p} />
          ))}
        </div>
      </div>
    </section>
  );
}
