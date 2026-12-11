/**
 * Language layer. The child never sees written text: child-facing strings are only spoken.
 * Written text is used in the parent area only.
 *
 * Every string lives in a language file (src/data/lang/<code>.json). Recorded audio can
 * be added later per key in `audio`; until then the browser's speech synthesis is used.
 */
let dict = {};
let voiceLang = 'de-DE';
let audio = {};
let pick = (n) => Math.floor(Math.random() * n);

/**
 * A language entry is a text or a list of texts that mean the same. For a list, one is
 * chosen at random each time, so Piko and the guards don't always say the same words.
 */
export function setVariantPicker(fn) {
  pick = fn;
}

export function setLanguage(data, audioFiles = {}) {
  dict = data;
  voiceLang = data.meta?.voice ?? 'de-DE';
  audio = audioFiles;
}

/**
 * Text of a key. A param is a plain value, or { key } for a word from the language file,
 * for example t('guard.request', { n: { key: 'number.5' }, items: { key: 'item.apple.many' } }).
 */
export function t(key, params = {}) {
  const entry = dict[key] ?? key;
  const s = Array.isArray(entry) ? entry[pick(entry.length)] ?? entry[0] : entry;
  return s.replace(/\{(\w+)\}/g, (_, k) => {
    const v = params[k];
    if (v && typeof v === 'object' && v.key) return t(v.key, v.params);
    return String(v ?? '');
  });
}

export function numberWord(n) {
  return t(`number.${n}`);
}

/**
 * Speaks a key, or a list of keys as one utterance. An entry can be { key, params }.
 * onEnd is called when speaking ended (or right away when there is no speech). Never throws.
 */
export function speak(keys, { rate = 0.9, pitch = 1.3, interrupt = true, onEnd } = {}) {
  const list = (Array.isArray(keys) ? keys : [keys]).map((k) => (typeof k === 'string' ? { key: k } : k));
  if (list.length === 1 && !list[0].params && audio[list[0].key]) {
    try {
      const a = new Audio(audio[list[0].key]);
      if (onEnd) a.onended = onEnd;
      a.play();
    } catch {
      onEnd?.();
    }
    return;
  }
  try {
    const synth = globalThis.speechSynthesis;
    if (!synth) return onEnd?.();
    if (interrupt) synth.cancel();
    const u = new SpeechSynthesisUtterance(list.map((k) => t(k.key, k.params)).join(' '));
    u.lang = voiceLang;
    u.rate = rate;
    u.pitch = pitch;
    if (onEnd) {
      u.onend = onEnd;
      u.onerror = onEnd;
    }
    synth.speak(u);
  } catch {
    // no speech available
    onEnd?.();
  }
}

export function speakNumber(n, opts) {
  speak(`number.${n}`, opts);
}
