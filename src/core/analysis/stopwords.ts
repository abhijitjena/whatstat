/**
 * Stopword tables for top-words extraction. Injected data, not logic —
 * add languages here without touching the analysis module.
 */

const ENGLISH = [
  "the", "and", "for", "you", "your", "yours", "with", "that", "this", "have",
  "has", "had", "was", "were", "are", "not", "but", "what", "when", "where",
  "who", "how", "why", "will", "would", "shall", "should", "can", "could",
  "from", "they", "them", "their", "there", "then", "than", "too", "very",
  "just", "about", "into", "over", "under", "after", "before", "again", "all",
  "any", "some", "one", "two", "out", "off", "now", "get", "got", "going",
  "gonna", "wanna", "yeah", "yes", "no", "okay", "ok", "hey", "hi", "hello",
  "please", "pls", "plz", "thanks", "thank", "much", "many", "more", "most",
  "also", "because", "been", "being", "did", "does", "doing", "don", "didn",
  "isn", "aren", "wasn", "weren", "won", "wouldn", "couldn", "shouldn", "let",
  "lets", "its", "it's", "i'm", "you're", "we're", "they're", "that's",
  "there's", "what's", "can't", "don't", "won't", "know", "think", "see",
  "come", "say", "said", "tell", "told", "like", "well", "still", "even",
  "back", "here", "our", "us", "we", "me", "my", "i've", "i'll", "i'd", "is",
  "of", "to", "in", "on", "at", "by", "as", "be", "or", "if", "so", "do", "it",
  "an", "a", "up", "am", "im", "di", "da", "na", "ki", "ke", "ko", "se", "me",
  "kya", "kyu", "kyun", "hai", "hain", "ho", "hoon", "hu", "tha", "thi", "the",
  "toh", "to", "bhi", "aur", "ya", "fir", "phir", "kar", "karo", "raha", "rahi",
  "rahe", "nahi", "nahin", "mat", "bas", "ab", "ek", "yeh", "ye", "woh", "wo",
  "isko", "usko", "hum", "tum", "aap", "mera", "meri", "mere", "teri", "tera",
  "bhai", "bro", "yaar", "arre", "accha", "achha", "hmm", "hmmm", "lol",
  "haha", "hahaha", "hehe", "hehehe", "uff", "ufff", "haan", "ha", "nhi",
];

const DEVANAGARI = [
  "है", "हैं", "हो", "हूँ", "हूं", "था", "थी", "थे", "का", "के", "की", "को",
  "से", "में", "और", "या", "ये", "यह", "वो", "वह", "एक", "नहीं", "ना", "मत",
  "क्या", "क्यों", "क्यू", "तो", "भी", "कर", "करो", "रहा", "रही", "रहे",
  "मैं", "मुझे", "तुम", "आप", "हम", "इस", "उस", "पर", "गया", "गई", "गए",
  "कि", "जो", "ने", "लिए", "साथ", "अब", "फिर", "बस", "बहुत", "कुछ", "सब",
  "खुद", "यहाँ", "वहाँ", "अभी", "कभी", "हर", "कोई", "कैसे", "कैसा", "कैसी",
  "कहा", "बोला", "हाँ", "अरे", "भाई", "यार", "अच्छा", "ठीक",
];

export const STOPWORDS: ReadonlySet<string> = new Set([
  ...ENGLISH,
  ...DEVANAGARI,
]);

/**
 * Curated phrases counted case-insensitively per message. Multilingual on
 * purpose: English + romanized Hindi.
 */
export const PHRASES: readonly string[] = [
  "good morning",
  "good afternoon",
  "good evening",
  "good night",
  "gud morning",
  "gud night",
  "thank you",
  "thanks a lot",
  "love you",
  "miss you",
  "how are you",
  "what are you doing",
  "what's up",
  "whats up",
  "on my way",
  "happy birthday",
  "happy anniversary",
  "many happy returns",
  "congratulations",
  "see you",
  "take care",
  "good luck",
  "call me",
  "kya haal hai",
  "kya kar rahe",
  "kya kar rahi",
  "kya chal raha",
  "kahan ho",
  "kab aaoge",
  "milte hain",
  "chal theek hai",
];
