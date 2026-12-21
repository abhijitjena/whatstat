import type {
  Archetype,
  Connection,
  Rhythms,
  Totals,
  Expression,
  MediaBreakdown,
} from "../types";

interface Signals {
  totals: Totals;
  rhythms: Rhythms;
  connection: Connection;
  expression: Expression;
  media: MediaBreakdown;
  messages: number;
  isGroup: boolean;
  isSpectator: boolean;
  topParticipantShare: number;
  emojiRate: number;
  mediaRate: (kind: keyof MediaBreakdown) => number;
}

interface Candidate extends Archetype {
  score: number;
}

const COPY: Record<string, Omit<Archetype, "id">> = {
  "night-owl": {
    title: "The Night Owl",
    tagline: "Peak hours: after midnight",
    blurb: "The group sleeps, you type. Your chats light up when the world goes quiet.",
  },
  "early-bird": {
    title: "The Early Bird",
    tagline: "First message before the chai",
    blurb: "You greet the day in the group chat before most people have found their shoes.",
  },
  "voice-virtuoso": {
    title: "The Voice Note Virtuoso",
    tagline: "Why type when you can speak?",
    blurb: "Your thumbs rest while your voice does the talking. Paragraphs, but out loud.",
  },
  "sticker-artist": {
    title: "The Sticker Artist",
    tagline: "A picture says a thousand words",
    blurb: "You say more with one sticker than most people manage in a paragraph.",
  },
  "photo-dumper": {
    title: "The Photo Dumper",
    tagline: "Why describe it when you can dump it?",
    blurb: "Memes, screenshots, blurry selfies: your chat is where your camera roll goes to hang out.",
  },
  "emoji-engine": {
    title: "The Emoji Engine",
    tagline: "One emoji per sentence. Minimum.",
    blurb: "Your messages come with a soundtrack of laughing-crying faces.",
  },
  novelist: {
    title: "The Novelist",
    tagline: "Why send three words when 300 will do?",
    blurb: "Long, thoughtful, unhurried. You write letters, other people send texts.",
  },
  minimalist: {
    title: "The Minimalist",
    tagline: "Few letters, maximum impact",
    blurb: "You’ve mastered the art of the short reply. Every word earns its place.",
  },
  "conversation-starter": {
    title: "The Conversation Starter",
    tagline: "The chat begins with you",
    blurb: "Threads wake up when you show up. You’re the first message more often than not.",
  },
  "instant-replier": {
    title: "The Instant Replier",
    tagline: "Your reply time is basically a reflex",
    blurb: "Notifications fear you. You respond faster than a read receipt can blink.",
  },
  "slow-burn": {
    title: "The Slow-Burn Texter",
    tagline: "Good replies take time",
    blurb: "You let the message marinate and come back with something worth waiting for.",
  },
  "link-curator": {
    title: "The Link Curator",
    tagline: "Sharing is caring (with receipts)",
    blurb: "Reels, articles, and ‘you have to see this’. Your chat is a curated feed.",
  },
  "group-chatterbox": {
    title: "The Group Chatterbox",
    tagline: "The group’s loudest voice",
    blurb: "If the group chat were a stage, you’d be holding the microphone.",
  },
  "all-rounder": {
    title: "The All-Rounder",
    tagline: "A little bit of everything",
    blurb: "Texts, emojis, replies, memes. You bring the whole conversation toolkit.",
  },
  spectator: {
    title: "The Spectator",
    tagline: "Here for the plot",
    blurb:
      "You didn’t send a message in this window, but you never missed a beat. Every good story needs an audience.",
  },
};

export function pickArchetype(s: Signals): Archetype {
  const candidates: Candidate[] = [];
  const push = (id: string, score: number) => {
    if (score > 0 && COPY[id]) candidates.push({ id, ...COPY[id], score });
  };

  // Someone who never sent a message is a spectator regardless of the chat's own numbers.
  if (s.isSpectator) {
    return { id: "spectator", ...COPY.spectator };
  }

  const c = s.connection;
  const r = s.rhythms;
  const m = s.messages;

  if (r.nightShare >= 0.2) push("night-owl", r.nightShare / 0.2);
  if (r.morningShare >= 0.25) push("early-bird", r.morningShare / 0.25);

  const audioRate = s.mediaRate("audio");
  if (s.media.audio >= 4 || audioRate >= 0.05) {
    push("voice-virtuoso", Math.max(audioRate / 0.05, s.media.audio / 24));
  }
  const stickerRate = s.mediaRate("sticker");
  if (s.media.sticker >= 6 || stickerRate >= 0.07) {
    push("sticker-artist", Math.max(stickerRate / 0.07, s.media.sticker / 35));
  }
  const imageRate = s.mediaRate("image");
  if (s.media.image >= 10 || imageRate >= 0.07) {
    push("photo-dumper", Math.max(imageRate / 0.07, s.media.image / 50));
  }
  if (s.emojiRate >= 0.8) push("emoji-engine", s.emojiRate / 0.8);
  if (s.totals.avgWordsPerMessage >= 16) {
    push("novelist", s.totals.avgWordsPerMessage / 16);
  }
  if (s.totals.avgWordsPerMessage > 0 && s.totals.avgWordsPerMessage <= 4 && m >= 40) {
    push("minimalist", (5 - s.totals.avgWordsPerMessage) / 5);
  }
  if (c.sessions >= 6 && c.initiators.length > 0) {
    const topInit = c.initiators[0].count / c.sessions;
    if (topInit >= 0.3) push("conversation-starter", topInit / 0.3);
  }
  if (c.medianReplyMs !== null && c.medianReplyMs <= 90_000) {
    push("instant-replier", 90_000 / Math.max(c.medianReplyMs, 15_000));
  }
  if (c.medianReplyMs !== null && c.medianReplyMs >= 3_600_000) {
    push("slow-burn", c.medianReplyMs / 3_600_000);
  }
  if (m > 0 && s.totals.links / m >= 0.04) {
    push("link-curator", (s.totals.links / m) / 0.04);
  }
  if (s.isGroup && s.topParticipantShare >= 0.4) {
    push("group-chatterbox", s.topParticipantShare / 0.4);
  }

  // A little randomness-free tie-break: highest score, earliest registered wins.
  let best: Candidate | null = null;
  for (const cand of candidates) {
    if (!best || cand.score > best.score) best = cand;
  }

  if (best && best.score >= 0.85) {
    return { id: best.id, title: best.title, tagline: best.tagline, blurb: best.blurb };
  }
  const fallback = COPY["all-rounder"];
  return { id: "all-rounder", title: fallback.title, tagline: fallback.tagline, blurb: fallback.blurb };
}
