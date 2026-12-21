import { TOP_EMOJI_LIMIT, TOP_PHRASE_LIMIT, TOP_WORD_LIMIT } from "@/core/analysis";

/**
 * Canonical wording for what a saved Wrapped Report contains. The privacy page,
 * the landing FAQ, the library and the report dashboard all describe the same
 * store, so the list lives here once and its limits come from the analysis
 * module. README.md and CONTEXT.md carry a prose version of the same facts.
 */
export const STORED_FIELDS = `chat title, participant names, counts and timings, top words (up to ${TOP_WORD_LIMIT}), top phrases (up to ${TOP_PHRASE_LIMIT}), top emojis (up to ${TOP_EMOJI_LIMIT}), and the archetype`;
