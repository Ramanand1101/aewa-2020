"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { useLanguage } from "@/lib/LanguageContext";

function AwarenessCard({ post }) {
  const [expanded, setExpanded] = useState(false);
  const { t } = useLanguage();

  return (
    <div className="round-xl border border-ink/10 bg-white p-5 shadow-sm sm:p-6">
      <h3 className="font-serif text-lg font-bold leading-snug text-ink">{post.title}</h3>
      {(post.author || post.authorTitle) && (
        <p className="font-hi mt-1 text-xs font-semibold text-saffron">
          {[post.authorTitle, post.author].filter(Boolean).join(" — ")}
        </p>
      )}
      <p className={`font-hi mt-3 whitespace-pre-line text-sm leading-relaxed text-ink/75 ${expanded ? "" : "line-clamp-6"}`}>
        {post.body}
      </p>
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="mt-3 text-xs font-bold uppercase tracking-wide text-saffron underline-offset-2 hover:underline"
      >
        {expanded ? t("home2.awareness.readLess") : t("home2.awareness.readMore")}
      </button>
    </div>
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
        <span className="eyebrow text-saffron">{t("home2.awareness.eyebrow")}</span>
        <h2 className="font-serif mt-3 text-3xl font-bold text-ink sm:text-4xl">{t("home2.awareness.heading")}</h2>
        <p className="font-hi mt-3 max-w-2xl text-ink/70">{t("home2.awareness.subheading")}</p>

        <div className="mt-8 grid gap-6 lg:grid-cols-2">
          {posts.map((p) => (
            <AwarenessCard key={p._id} post={p} />
          ))}
        </div>
      </div>
    </section>
  );
}
