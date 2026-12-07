// Browser-only storage. Nothing leaves the device in this demo.
const KEYS = { config: "audition.config.v1", result: "audition.result.v1" };

export const DEFAULT_CONFIG = {
  company: "Northstar Labs",
  role: "Senior Software Engineer",
  behavioral: [
    "Tell me about a time you shipped something under a hard deadline. What did you cut, and why?",
    "Describe a disagreement with a teammate about a technical decision. How was it resolved?",
  ],
  task: "Fix top_k_frequent(nums, k): it should return the k most frequent numbers, most frequent first. Write one or two sentences in the notes box explaining your fix.",
  starter: "def top_k_frequent(nums, k):\n    counts = {}\n    for n in nums:\n        counts[n] = counts.get(n, 0) + 1\n    # BUG: sorts by number, not by frequency\n    return sorted(counts)[:k]\n",
  behavioralSeconds: 60,
  technicalSeconds: 120,
};

function read(key) {
  try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : null; } catch { return null; }
}
function write(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; }
}

let memoryConfig = null, memoryResult = null;
export const store = {
  config: () => ({ ...structuredClone(DEFAULT_CONFIG), ...(memoryConfig ?? read(KEYS.config) ?? {}) }),
  hasSavedConfig: () => Boolean(memoryConfig ?? read(KEYS.config)),
  resetConfig() { memoryConfig = null; try { localStorage.removeItem(KEYS.config); } catch { /* ignore */ } },
  saveConfig(c) { memoryConfig = c; write(KEYS.config, c); },
  result: () => memoryResult ?? read(KEYS.result),
  saveResult(r) { memoryResult = r; write(KEYS.result, r); },
  clearResult() { memoryResult = null; try { localStorage.removeItem(KEYS.result); } catch { /* ignore */ } },
};
