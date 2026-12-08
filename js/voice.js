// AI interviewer "Sam" (ElevenLabs Agents). The agent is public (no auth), so the browser connects with its ID;
// no API key is in the page. Limit who can use it with the agent's allowlist and daily call limit in ElevenLabs.
export const AGENT_ID = "agent_8601m4jjdxh5e0srb286bcynvek5";
const SDK_URL = new URL("../vendor/elevenlabs/client.js", import.meta.url).href;

/** Messages the app sends to the agent (its prompt reacts to exactly these). */
export const APP_MESSAGES = { technical: "Start technical part", wrapUp: "Wrap up" };

/**
 * Start a voice conversation. Returns { id(), send(text), end(), levels(), stub } or throws with a plain-language message.
 * levels() gives the current microphone and speaker volume, 0 to 1: { input, output }.
 * Callbacks: onMessage({ source: "ai" | "user", text }), onMode("speaking" | "listening"), onEnd(reason), onError(text).
 */
export async function startVoice({ dynamicVariables, onMessage, onMode = () => {}, onEnd = () => {}, onError = () => {}, stub = false }) {
  if (stub) return startStubVoice({ dynamicVariables, onMessage, onMode, onEnd });
  if (!navigator.mediaDevices?.getUserMedia) throw new Error("This browser does not allow microphone access.");
  let mod;
  try { mod = await import(/* @vite-ignore */ SDK_URL); } catch { throw new Error("The voice interviewer could not be loaded. Check the internet connection."); }
  const Conversation = mod.Conversation || mod.VoiceConversation;
  if (!Conversation?.startSession) throw new Error("The voice interviewer library is not available.");
  let conv;
  try {
    conv = await Conversation.startSession({
      agentId: AGENT_ID,
      connectionType: "websocket",
      dynamicVariables,
      onMessage: m => onMessage({ source: m.source === "user" ? "user" : "ai", text: String(m.message ?? "") }),
      onModeChange: m => onMode(m.mode),
      onDisconnect: d => onEnd(d?.reason || "disconnected"),
      onError: (message) => onError(String(message || "Voice connection error")),
    });
  } catch (error) {
    const name = error?.name || "";
    if (name === "NotAllowedError") throw new Error("Microphone access was blocked. Allow the microphone for this site to talk with the interviewer.");
    throw new Error(`The voice interviewer could not connect (${error?.message || error}).`);
  }
  return {
    stub: false,
    id: () => (typeof conv.getId === "function" ? conv.getId() : null),
    send: text => { try { conv.sendUserMessage(text); } catch { /* connection closing */ } },
    end: async () => { try { await conv.endSession(); } catch { /* already closed */ } },
    levels: () => {
      try { return { input: Number(conv.getInputVolume()) || 0, output: Number(conv.getOutputVolume()) || 0 }; } catch { return { input: 0, output: 0 }; }
    },
  };
}

/** Scripted stand-in for tests and demos without a microphone (?voice=stub). */
function startStubVoice({ dynamicVariables: v, onMessage, onMode, onEnd }) {
  const timers = [];
  let ended = false, mode = "listening";
  const say = (ms, source, text) => timers.push(setTimeout(() => {
    if (ended) return;
    mode = source === "ai" ? "speaking" : "listening";
    onMode(mode);
    onMessage({ source, text });
  }, ms));
  const q = String(v.behavioral_questions || "").split("\n").filter(Boolean);
  say(300, "ai", `Hi ${v.candidate_name}, I'm Sam from ${v.company}. This audition takes two minutes. Ready?`);
  say(1500, "user", "Yes, ready.");
  say(2500, "ai", (q[0] || "Tell me about a recent project.").replace(/^\d+\.\s*/, ""));
  say(5500, "user", "We had two weeks to launch. I cut the saved-cards feature and shipped the core checkout on time.");
  say(8000, "ai", "Thanks, got it. " + (q[1] || "").replace(/^\d+\.\s*/, ""));
  say(11000, "user", "We measured both options on one endpoint and kept REST for now.");
  const finish = () => { if (ended) return; ended = true; timers.forEach(clearTimeout); onMode("listening"); onEnd("stub ended"); };
  return {
    stub: true,
    id: () => "stub-conversation",
    send: text => {
      if (text === APP_MESSAGES.technical) {
        timers.splice(0).forEach(clearTimeout); // like the real agent: drop the rest of part 1
        say(200, "ai", "Thanks. Let's switch to the technical part. Please look at the code editor.");
        say(2500, "user", "The bug is that it sorts by number. I'll sort the keys by their count instead.");
        say(4500, "ai", "What's the time complexity, and how would you make it faster?");
      } else if (text === APP_MESSAGES.wrapUp) {
        timers.splice(0).forEach(clearTimeout);
        say(150, "ai", `That's time. Thank you, ${v.candidate_name}. The hiring team at ${v.company} will review your audition. Goodbye!`);
        timers.push(setTimeout(finish, 700));
      }
    },
    end: async () => finish(),
    levels: () => (ended ? { input: 0, output: 0 } : mode === "speaking" ? { input: 0, output: 0.3 + 0.3 * Math.random() } : { input: 0.1 + 0.3 * Math.random(), output: 0 }),
  };
}
