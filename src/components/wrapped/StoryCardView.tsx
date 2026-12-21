"use client";

import type { StoryCard } from "@/core/story";
import { motion, useReducedMotion } from "motion/react";
import { FitTitle } from "./FitTitle";

const EASE = [0.2, 0.8, 0.2, 1] as const;

function Tag({ children }: { children: React.ReactNode }) {
  return (
    <span
      className="inline-flex w-fit items-center rounded-full px-3 py-1 text-sm font-bold"
      style={{ backgroundColor: "var(--skin-tag-bg)", color: "var(--skin-tag-ink)" }}
    >
      {children}
    </span>
  );
}

function Caption({ text }: { text?: string }) {
  if (!text) return null;
  return <p className="mt-auto pt-5 text-sm leading-relaxed font-semibold opacity-90">{text}</p>;
}

export function StoryCardView({ card }: { card: StoryCard }) {
  const reduce = useReducedMotion();
  return (
    <motion.article
      className={`skin-card grain grain-plate skin-${card.skin} relative flex h-full min-h-full w-full flex-col overflow-hidden p-6 sm:p-9`}
      initial={reduce ? false : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.38, ease: EASE }}
    >
      <div className="relative z-10 flex flex-1 flex-col gap-3.5">
        {card.label ? <p className="text-sm font-semibold opacity-80">{card.label}</p> : null}

        {card.kind === "cover" || card.kind === "stat" ? (
          <>
            <h2 className="font-display text-[1.75rem] leading-[1.04] sm:text-4xl">{card.title}</h2>
            <p className="font-display tabular mt-6 text-[clamp(2.5rem,16vw,5.25rem)] leading-[0.95] tracking-[-0.03em]">
              {card.big}
            </p>
            {card.unit ? <p className="text-lg font-bold">{card.unit}</p> : null}
            {card.subtitle ? <p className="text-sm font-semibold opacity-85">{card.subtitle}</p> : null}
            <Caption text={card.caption} />
          </>
        ) : null}

        {card.kind === "split" && card.a && card.b ? (
          <>
            <h2 className="font-display text-[1.75rem] leading-[1.04] sm:text-4xl">{card.title}</h2>
            <div className="mt-4 grid grid-cols-2 gap-5">
              {[card.a, card.b].map((col) => (
                <div key={col.label} className="min-w-0">
                  <p className="text-sm font-bold">{col.label}</p>
                  <p className="font-display tabular mt-1 break-words text-3xl leading-none sm:text-4xl">
                    {col.value}
                  </p>
                  {col.share !== undefined ? (
                    <p className="mt-2">
                      <Tag>{`${Math.round(col.share * 100)}%`}</Tag>
                    </p>
                  ) : null}
                </div>
              ))}
            </div>
            <div className="mt-3 h-4 overflow-hidden rounded-full border border-current/25">
              <motion.div
                className="h-full rounded-full"
                style={{ backgroundColor: "var(--skin-tag-bg)" }}
                initial={reduce ? false : { width: 0 }}
                animate={{ width: `${Math.max(0, Math.min(1, card.a.share ?? 0.5)) * 100}%` }}
                transition={{ duration: 0.7, delay: 0.12, ease: EASE }}
              />
            </div>
            <Caption text={card.caption} />
          </>
        ) : null}

        {card.kind === "grid" && card.grid ? (
          <>
            <h2 className="font-display text-[1.75rem] leading-[1.04] sm:text-4xl">{card.title}</h2>
            <div className="mt-5 grid flex-1 grid-cols-2 content-start border-t border-current/25">
              {card.grid.map((item, i) => (
                <div
                  key={item.label}
                  className={`flex min-h-[7.5rem] flex-col justify-between border-b border-current/25 py-4 ${
                    i % 2 === 0 ? "pr-4" : "border-l border-current/25 pl-4"
                  }`}
                >
                  <p className="text-[0.8125rem] font-bold opacity-80">{item.label}</p>
                  <div>
                    <p className="font-display break-words text-2xl leading-tight sm:text-3xl">
                      {item.value}
                    </p>
                    {item.hint ? <p className="text-xs font-bold opacity-75">{item.hint}</p> : null}
                  </div>
                </div>
              ))}
            </div>
            <Caption text={card.caption} />
          </>
        ) : null}

        {card.kind === "bars" && card.items ? (
          <>
            <h2 className="font-display text-[1.75rem] leading-[1.04] sm:text-4xl">{card.title}</h2>
            {card.subtitle ? <p className="text-sm font-semibold opacity-85">{card.subtitle}</p> : null}
            {card.items.length <= 6 ? (
              <ul className="mt-3 space-y-4">
                {card.items.map((item, idx) => {
                  const maxValue = Math.max(1, ...card.items!.map((i) => i.value));
                  return (
                    <li key={item.label}>
                      <div className="flex items-baseline justify-between gap-3 text-sm">
                        <span className="min-w-0 truncate font-bold">{item.label}</span>
                        <span className="tabular shrink-0 font-semibold">
                          {item.display ?? item.value}
                        </span>
                      </div>
                      <div className="mt-1.5 h-4 overflow-hidden rounded-full bg-current/15">
                        <motion.div
                          className="h-full rounded-full"
                          style={{
                            backgroundColor: item.highlight ? "var(--skin-bar)" : "currentColor",
                          }}
                          initial={reduce ? false : { width: 0 }}
                          animate={{ width: `${Math.max(3, (item.value / maxValue) * 100)}%` }}
                          transition={{ duration: 0.6, delay: 0.1 + idx * 0.05, ease: EASE }}
                        />
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <div className="mt-4 flex flex-1 flex-col justify-end">
                <div className="flex h-44 items-end gap-1 sm:h-56">
                  {card.items.map((item, i) => {
                    const maxValue = Math.max(1, ...card.items!.map((x) => x.value));
                    return (
                      <div key={i} className="flex h-full flex-1 items-end">
                        <motion.div
                          className={`w-full rounded-t-[3px] ${item.highlight ? "" : "opacity-70"}`}
                          style={{
                            backgroundColor: item.highlight ? "var(--skin-bar)" : "currentColor",
                          }}
                          initial={reduce ? false : { height: 0 }}
                          animate={{
                            height: `${Math.max(
                              item.value > 0 ? 4 : 0,
                              (item.value / maxValue) * 100,
                            )}%`,
                          }}
                          transition={{ duration: 0.55, delay: 0.1 + i * 0.015, ease: EASE }}
                        />
                      </div>
                    );
                  })}
                </div>
                <div className="mt-2 flex gap-1 text-[10px] font-semibold opacity-80">
                  {card.items.map((item, i) => (
                    <span key={i} className="flex-1 text-center">
                      {card.items!.length > 12 && i % 3 !== 0 ? "" : item.label}
                    </span>
                  ))}
                </div>
              </div>
            )}
            <Caption text={card.caption} />
          </>
        ) : null}

        {card.kind === "words" && card.words ? (
          <>
            <h2 className="font-display text-[1.75rem] leading-[1.04] sm:text-4xl">{card.title}</h2>
            <ul className="mt-3 flex-1">
              {card.words.map((w) => (
                <li
                  key={w.word}
                  className="flex items-baseline justify-between gap-4 border-b border-current/25 py-3.5"
                >
                  <span className="font-display min-w-0 break-words text-3xl leading-tight sm:text-4xl">
                    {w.word}
                  </span>
                  <span className="tabular shrink-0 text-lg font-bold">×{w.count}</span>
                </li>
              ))}
            </ul>
            <Caption text={card.caption} />
          </>
        ) : null}

        {card.kind === "emojis" && card.emojis ? (
          <>
            <h2 className="font-display text-[1.75rem] leading-[1.04] sm:text-4xl">{card.title}</h2>
            <div className="mt-4 grid flex-1 grid-cols-4 content-start gap-4">
              {card.emojis.map((item, i) => (
                <div key={`${item.emoji}-${i}`} className="flex flex-col items-center gap-2 py-2">
                  <span className="text-5xl leading-none sm:text-6xl" aria-hidden="true">
                    {item.emoji}
                  </span>
                  <span className="tabular text-sm font-bold" aria-label={`Used ${item.count} times`}>
                    ×{item.count}
                  </span>
                </div>
              ))}
            </div>
            <Caption text={card.caption} />
          </>
        ) : null}

        {card.kind === "archetype" ? (
          <>
            <FitTitle
              text={card.title}
              className="font-display mt-1 text-[2.25rem] leading-[1.02] sm:text-5xl"
              maxMobile={36}
              maxDesktop={48}
            />
            {card.subtitle ? <Tag>{card.subtitle}</Tag> : null}
            {card.caption ? (
              <p className="text-base leading-snug font-semibold opacity-90">{card.caption}</p>
            ) : null}
            {card.grid ? (
              <div className="mt-4 grid grid-cols-2 border-t border-current/25">
                {card.grid.map((item, i) => (
                  <div
                    key={item.label}
                    className={`border-b border-current/25 py-3.5 ${
                      i % 2 === 0 ? "pr-4" : "border-l border-current/25 pl-4"
                    }`}
                  >
                    <p className="text-[0.8125rem] font-bold opacity-80">{item.label}</p>
                    <p className="font-display tabular mt-1 break-words text-2xl">{item.value}</p>
                  </div>
                ))}
              </div>
            ) : null}
          </>
        ) : null}

        {card.kind === "outro" ? (
          <>
            <p className="font-display mt-2 text-4xl leading-none sm:text-5xl">Whatstat</p>
            <h2 className="font-display mt-4 text-[1.75rem] leading-[1.04] sm:text-3xl">
              {card.title}
            </h2>
            <p className="text-sm leading-relaxed font-semibold opacity-90">{card.subtitle}</p>
            {card.caption ? (
              <div
                className="mt-2 rounded-2xl p-3.5"
                style={{ backgroundColor: "var(--skin-tag-bg)", color: "var(--skin-tag-ink)" }}
              >
                <p className="text-sm leading-snug font-bold">{card.caption}</p>
              </div>
            ) : null}
          </>
        ) : null}
      </div>

      <div className="relative z-10 mt-6 flex items-center justify-between gap-3 border-t border-current/25 pt-3 text-[11px] font-semibold">
        <span>Made on your device. Nothing left your device.</span>
        <span>Whatstat</span>
      </div>
    </motion.article>
  );
}
