import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { setLanguage, setVariantPicker, speak, stopSpeech, isSpeaking } from '../src/core/i18n.js';

/** A fake speech engine: records what started and lets the test end lines by hand. */
function fakeSynth() {
  const started = [];
  let speaking = null;
  globalThis.SpeechSynthesisUtterance = class {
    constructor(text) {
      this.text = text;
    }
  };
  globalThis.speechSynthesis = {
    speak(u) {
      if (speaking) throw new Error(`"${u.text}" started while "${speaking.text}" was still speaking`);
      speaking = u;
      started.push(u.text);
    },
    cancel() {
      speaking = null;
    },
  };
  const end = () => {
    const u = speaking;
    speaking = null;
    u?.onend?.();
  };
  return { started, end };
}

describe('speech queue', () => {
  let synth;
  beforeEach(() => {
    vi.useFakeTimers();
    setLanguage({ a: 'Danke!', b: 'Juhu!', c: 'Tschüss!', n1: 'eins', n2: 'zwei' });
    setVariantPicker(() => 0);
    synth = fakeSynth();
  });
  afterEach(() => {
    stopSpeech();
    vi.useRealTimers();
  });

  it('plays lines one after another and never cuts one off', () => {
    speak('a');
    speak('b');
    speak('c');
    expect(synth.started).toEqual(['Danke!']);
    synth.end();
    vi.advanceTimersByTime(200);
    expect(synth.started).toEqual(['Danke!', 'Juhu!']);
    synth.end();
    vi.advanceTimersByTime(200);
    synth.end();
    vi.advanceTimersByTime(200);
    expect(synth.started).toEqual(['Danke!', 'Juhu!', 'Tschüss!']);
    expect(isSpeaking()).toBe(false);
  });

  it('keeps every counted number, in order', () => {
    speak('n1');
    speak('n2');
    synth.end();
    vi.advanceTimersByTime(200);
    expect(synth.started).toEqual(['eins', 'zwei']);
  });

  it('does not queue the same waiting line twice, but calls every onEnd', () => {
    const ends = [];
    speak('a');
    speak('b', { onEnd: () => ends.push(1) });
    speak('b', { onEnd: () => ends.push(2) });
    synth.end();
    vi.advanceTimersByTime(200);
    synth.end();
    vi.advanceTimersByTime(200);
    expect(synth.started).toEqual(['Danke!', 'Juhu!']);
    expect(ends).toEqual([1, 2]);
  });

  it('moves on when a device never reports the end', () => {
    speak('a');
    speak('b');
    vi.advanceTimersByTime(10000);
    expect(synth.started).toEqual(['Danke!', 'Juhu!']);
  });

  it('forgets waiting lines when the game is left', () => {
    const ends = [];
    speak('a', { onEnd: () => ends.push('a') });
    speak('b', { onEnd: () => ends.push('b') });
    stopSpeech();
    vi.advanceTimersByTime(10000);
    expect(synth.started).toEqual(['Danke!']);
    expect(ends).toEqual(['a', 'b']);
  });
});

describe('speech queue, line added in the pause', () => {
  it('does not start two lines when a new one comes during the pause between lines', () => {
    vi.useFakeTimers();
    setLanguage({ a: 'eins', b: 'zwei', c: 'drei' });
    const synth = fakeSynth();
    speak('a');
    speak('b');
    synth.end(); // "eins" ends, short pause before "zwei"
    speak('c'); // comes in during the pause
    vi.advanceTimersByTime(200);
    expect(synth.started).toEqual(['eins', 'zwei']);
    synth.end();
    vi.advanceTimersByTime(200);
    expect(synth.started).toEqual(['eins', 'zwei', 'drei']);
    stopSpeech();
    vi.useRealTimers();
  });
});

describe('speech queue on slow phone voices', () => {
  it('does not cut off a line that is still being spoken when the end is reported late', () => {
    vi.useFakeTimers();
    setLanguage({ a: 'Hallo! Ich habe Hunger. Bring mir fünf Äpfel, dann darfst du durch!', b: 'Danke!' });
    const synth = fakeSynth();
    globalThis.speechSynthesis.speaking = true;
    speak('a');
    speak('b');
    vi.advanceTimersByTime(15000); // longer than the first guess, the phone is still talking
    expect(synth.started).toHaveLength(1);
    globalThis.speechSynthesis.speaking = false;
    synth.end();
    vi.advanceTimersByTime(200);
    expect(synth.started).toHaveLength(2);
    stopSpeech();
    vi.useRealTimers();
  });

  it('a thank-you with flush drops lines that are still waiting, but never the one being spoken', () => {
    vi.useFakeTimers();
    setLanguage({ a: 'drei', b: 'Tipp hier!', c: 'Danke!' });
    const synth = fakeSynth();
    const ends = [];
    speak('a');
    speak('b', { onEnd: () => ends.push('b') });
    speak('c', { flush: true });
    expect(ends).toEqual(['b']);
    synth.end();
    vi.advanceTimersByTime(200);
    expect(synth.started).toEqual(['drei', 'Danke!']);
    stopSpeech();
    vi.useRealTimers();
  });
});
