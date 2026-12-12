import { app } from '../app.js';
import { t } from '../core/i18n.js';
import { GENDERS, ANIMALS, LIMITS, newProfile, validateProfile } from '../core/profiles.js';
import { secondsToday, lastDays } from '../core/playtime.js';
import { startGame } from '../game.js';
import { h, mount, showPage } from './dom.js';
import { avatarHtml, animalSvg, photoFromFile } from './avatars.js';
import { languageSwitch, languageCodes, languageName, uiLanguage } from './language.js';
import { hasVoice } from '../core/i18n.js';
import { languages } from '../data/lang/index.js';
import { skillProgress, aloneShare } from '../core/progress.js';
import { isIos, isInstalled, canPrompt, promptInstall, onInstallChange } from './install.js';
import { displayMode } from '../services/screen.js';

/**
 * Parent page (portrait): profiles, learning report, "play yourself", install, technical notes.
 * A simple parental gate (a multiplication question) keeps small children out.
 */
let unlocked = false;

export function lockParents() {
  unlocked = false;
}

export function renderParents(view = { name: 'list' }) {
  showPage('parents');
  if (!unlocked) return renderGate(view);
  if (view.name === 'edit') return renderForm(view.profile);
  if (view.name === 'report') return renderReport(view.profile);
  return renderList();
}

const back = () => (location.hash = '');
const header = (title, onBack = back) =>
  h('header', { class: 'bar' }, h('button', { class: 'btn back', onclick: onBack, 'aria-label': t('ui.back') }, '‹ ', t('ui.back')), h('h1', {}, title));

// ---------- gate ----------

function renderGate(view) {
  const a = 3 + Math.floor(Math.random() * 7);
  const b = 3 + Math.floor(Math.random() * 7);
  const input = h('input', { type: 'text', inputmode: 'numeric', pattern: '[0-9]*', autocomplete: 'off', class: 'gate-input', 'aria-label': t('ui.gate.question', { a, b }) });
  const msg = h('p', { class: 'error', role: 'alert' });
  const submit = (e) => {
    e.preventDefault();
    if (Number(input.value.trim()) === a * b) {
      unlocked = true;
      renderParents(view);
    } else {
      msg.textContent = t('ui.gate.wrong');
      input.value = '';
      setTimeout(() => renderGate(view), 900);
    }
  };
  mount(
    'parents',
    header(t('ui.gate.title')),
    h('main', { class: 'column' }, h('form', { class: 'card gate', onsubmit: submit }, h('label', {}, t('ui.gate.question', { a, b }), input), msg, h('button', { class: 'btn primary', type: 'submit' }, t('ui.gate.ok')))),
  );
  input.focus();
}

// ---------- list ----------

function renderList() {
  const profiles = app.profiles();
  const cards = profiles.map((p) => {
    const { playtime } = app.reportFor(p);
    const minutes = Math.round(secondsToday(playtime) / 60);
    return h(
      'div',
      { class: 'card profile' },
      h('span', { class: 'avatar small', html: avatarHtml(p.avatar) }),
      h('div', { class: 'grow' }, h('strong', {}, p.name), h('div', { class: 'muted' }, `${p.age} · ${t(`parent.gender.${p.gender}`)} · ${languageName(p.lang ?? 'de')}`), h('div', { class: 'muted' }, t('parent.today', { m: minutes, max: p.dailyMinutes }))),
      h(
        'div',
        { class: 'actions' },
        h('button', { class: 'btn secondary', onclick: () => renderParents({ name: 'report', profile: p }) }, t('parent.report')),
        h('button', { class: 'btn secondary', onclick: () => renderParents({ name: 'edit', profile: p }) }, t('parent.edit')),
      ),
    );
  });

  mount(
    'parents',
    header(t('parent.title')),
    h(
      'main',
      { class: 'column' },
      languageSwitch(() => renderParents()),
      h('section', {}, h('h2', {}, t('parent.profiles')), cards, h('button', { class: 'btn primary wide', onclick: () => renderParents({ name: 'edit', profile: null }) }, '+ ', t('parent.add'))),
      h('section', { class: 'card' }, h('h2', {}, t('parent.tryTitle')), h('p', {}, t('parent.tryText')), h('button', { class: 'btn primary', onclick: () => startGame(null, { guest: true, onExit: () => renderParents() }) }, '▶ ', t('parent.tryButton'))),
      installSection(),
      h('section', { class: 'card' }, h('h2', {}, t('parent.techTitle')), h('ul', { class: 'notes' }, ['offline', 'update', 'privacy', 'sound', 'voice', 'screen', 'lock', 'devices'].map((k) => h('li', {}, t(`parent.tech.${k}`)))), h('p', { class: 'muted version' }, t('parent.version', { v: `${typeof __BUILD__ === 'string' ? __BUILD__ : 'dev'} · ${displayMode()} · ${globalThis.screen?.orientation?.type ?? '-'}` }))),
    ),
  );
}

function installSection() {
  const slot = h('div');
  const render = () => {
    slot.replaceChildren();
    if (isInstalled()) return slot.append(h('p', {}, '✓ ', t('parent.installDone')));
    if (canPrompt()) slot.append(h('button', { class: 'btn primary', onclick: () => promptInstall() }, t('ui.install')));
    const tips = isIos() ? ['parent.installIos', 'parent.installAndroid'] : ['parent.installAndroid', 'parent.installIos'];
    slot.append(h('ul', { class: 'notes' }, tips.map((k) => h('li', {}, t(k)))));
  };
  render();
  onInstallChange(render);
  return h('section', { class: 'card' }, h('h2', {}, t('parent.installTitle')), h('p', {}, t('parent.installText')), slot);
}

// ---------- form ----------

function renderForm(existing) {
  const isNew = !existing;
  const p = structuredClone(existing ?? newProfile(undefined, uiLanguage()));
  p.lang ??= 'de'; // profiles from before languages existed
  const errors = h('div', { class: 'error', role: 'alert' });

  const range = ([a, b]) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
  const select = (key, values, label = (v) => String(v)) =>
    h('select', { onchange: (e) => (p[key] = Number(e.target.value)) }, values.map((v) => h('option', { value: String(v), selected: v === p[key] }, label(v))));
  const minuteOptions = [5, 10, 15, 20, 30, 45, 60, 90, 120];
  if (!minuteOptions.includes(p.dailyMinutes)) minuteOptions.push(p.dailyMinutes);

  const field = (labelKey, control, hintKey) => h('label', { class: 'field' }, h('span', { class: 'label' }, t(labelKey)), control, hintKey ? h('small', { class: 'muted' }, t(hintKey)) : null);

  // The child's language, with a hint when this device has no voice for it.
  const voiceHint = h('small', { class: 'warn', role: 'status' });
  const checkVoice = async () => {
    voiceHint.textContent = '';
    const code = p.lang;
    const ok = await hasVoice(languages[code].meta.voice);
    if (ok === false && p.lang === code) voiceHint.textContent = t('parent.voiceMissing', { lang: languageName(code) });
  };
  const langSelect = h(
    'select',
    { onchange: (e) => ((p.lang = e.target.value), checkVoice()) },
    languageCodes.map((c) => h('option', { value: c, selected: c === p.lang }, languageName(c))),
  );
  checkVoice();

  const name = h('input', { type: 'text', value: p.name, maxlength: '30', autocomplete: 'off', oninput: (e) => (p.name = e.target.value) });

  const genders = h(
    'div',
    { class: 'chips', role: 'radiogroup' },
    GENDERS.map((g) =>
      h('label', { class: 'chip' }, h('input', { type: 'radio', name: 'gender', value: g, checked: p.gender === g, onchange: () => (p.gender = g) }), h('span', {}, t(`parent.gender.${g}`))),
    ),
  );

  // Profile picture: an animal or a photo (which stays on this device).
  const avatars = h('div', { class: 'avatar-pick' });
  const fileInput = h('input', {
    type: 'file',
    accept: 'image/*',
    hidden: true,
    onchange: async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        p.avatar = { type: 'photo', data: await photoFromFile(file) };
        renderAvatars();
      } catch {
        errors.textContent = t('parent.storageFull');
      }
    },
  });
  const renderAvatars = () => {
    const items = [
      ...ANIMALS.map((id) =>
        h('button', { type: 'button', class: `pick${p.avatar.type === 'animal' && p.avatar.id === id ? ' on' : ''}`, 'aria-label': id, html: animalSvg(id), onclick: () => ((p.avatar = { type: 'animal', id }), renderAvatars()) }),
      ),
      p.avatar.type === 'photo' ? h('button', { type: 'button', class: 'pick on', html: avatarHtml(p.avatar) }) : null,
      h('button', { type: 'button', class: 'pick photo', 'aria-label': t('parent.avatar.photo'), onclick: () => fileInput.click() }, '📷'),
    ];
    avatars.replaceChildren(...items.filter(Boolean));
  };
  renderAvatars();

  const status = h('p', { class: 'ok', role: 'status' });
  const save = (e) => {
    e.preventDefault();
    p.name = p.name.trim();
    const problems = validateProfile(p);
    if (problems.length) {
      errors.replaceChildren(...problems.map((k) => h('div', {}, t(k))));
      return;
    }
    if (!app.saveProfile(p)) {
      errors.textContent = t('parent.storageFull');
      return;
    }
    renderParents();
  };

  const danger = [];
  if (!isNew) {
    danger.push(
      confirmButton('parent.resetProgress', 'parent.resetConfirm', () => {
        app.resetProgress(p.id);
        status.textContent = t('parent.done');
      }),
      confirmButton('parent.delete', 'parent.deleteConfirm', () => {
        app.deleteProfile(p.id);
        renderParents();
      }),
    );
  }

  mount(
    'parents',
    header(isNew ? t('parent.add') : p.name || t('parent.edit'), () => renderParents()),
    h(
      'main',
      { class: 'column' },
      h(
        'form',
        { class: 'card form', onsubmit: save, novalidate: true },
        field('parent.field.name', name),
        field('parent.field.age', select('age', range(LIMITS.age))),
        h('label', { class: 'field' }, h('span', { class: 'label' }, t('parent.field.lang')), langSelect, h('small', { class: 'muted' }, t('parent.field.langHint')), voiceHint),
        h('fieldset', { class: 'field' }, h('legend', { class: 'label' }, t('parent.field.gender')), genders),
        h('fieldset', { class: 'field' }, h('legend', { class: 'label' }, t('parent.field.avatar')), avatars, fileInput, h('small', { class: 'muted' }, t('parent.avatar.photoHint'))),
        field('parent.field.countsTo', select('countsTo', range(LIMITS.countsTo)), 'parent.field.countsToHint'),
        field('parent.field.minutes', select('dailyMinutes', minuteOptions.sort((a, b) => a - b)), 'parent.field.minutesHint'),
        errors,
        h('div', { class: 'row' }, h('button', { class: 'btn secondary', type: 'button', onclick: () => renderParents() }, t('parent.cancel')), h('button', { class: 'btn primary', type: 'submit' }, t('parent.save'))),
      ),
      danger.length ? h('section', { class: 'card danger' }, danger, status) : null,
    ),
  );
  if (isNew) name.focus();
}

/** A button that needs a second tap within 4 seconds. */
function confirmButton(labelKey, confirmKey, action) {
  let armed = false;
  const btn = h('button', {
    type: 'button',
    class: 'btn danger',
    onclick: () => {
      if (!armed) {
        armed = true;
        btn.textContent = t(confirmKey);
        setTimeout(() => {
          armed = false;
          btn.textContent = t(labelKey);
        }, 4000);
        return;
      }
      action();
    },
  }, t(labelKey));
  return btn;
}

// ---------- report ----------

function renderReport(p) {
  const { learner, playtime } = app.reportFor(p);
  const today = Math.round(secondsToday(playtime) / 60);
  const days = lastDays(playtime, 7);
  const maxMin = Math.max(p.dailyMinutes, ...days.map((d) => d.minutes), 1);
  const weekday = (d) => new Date(`${d}T12:00`).toLocaleDateString(uiLanguage(), { weekday: 'short' });

  const skills = Object.entries(app.skills).map(([id, s]) => {
    const st = learner.skills[id] ?? { level: 1, attempts: 0, successes: 0 };
    return h(
      'div',
      { class: 'skill' },
      h('div', { class: 'row between' }, h('strong', {}, t(s.nameKey)), h('span', { class: 'muted' }, t('parent.level', { level: st.level, max: s.maxLevel }))),
      h('div', { class: 'meter' }, h('span', { style: `width:${(st.level / s.maxLevel) * 100}%` })),
      progressChart(skillProgress(learner.history, id), s.maxLevel),
    );
  });

  const recent = learner.history.slice(-8).reverse();
  const struggling = Object.keys(app.skills).filter((id) => learner.history.filter((r) => r.skill === id).slice(-3).some((r) => r.maxHelp >= 2 || !r.solved));

  // A hint when this device has no voice for the child's language.
  const voiceHint = h('p', { class: 'warn card', role: 'status', hidden: true });
  const code = p.lang ?? 'de';
  hasVoice(languages[code].meta.voice).then((ok) => {
    if (ok === false) {
      voiceHint.textContent = t('parent.voiceMissing', { lang: languageName(code) });
      voiceHint.hidden = false;
    }
  });

  const result = (r) => (!r.solved ? t('parent.result.left', { h: r.maxHelp }) : r.maxHelp > 0 ? t('parent.result.help', { h: r.maxHelp }) : t('parent.result.alone'));

  mount(
    'parents',
    header(`${t('parent.report')}: ${p.name}`, () => renderParents()),
    h(
      'main',
      { class: 'column' },
      h('section', { class: 'card report-head' }, h('span', { class: 'avatar small', html: avatarHtml(p.avatar) }), h('div', {}, h('div', {}, t('parent.missions', { n: learner.missionsCompleted })), h('div', {}, t('parent.today', { m: today, max: p.dailyMinutes })))),
      voiceHint,
      h('section', { class: 'card' }, h('h2', {}, t('parent.skills')), skills, progressLegend(), h('p', { class: struggling.length ? 'warn' : 'muted' }, struggling.length ? t('parent.helpNeeded', { list: struggling.map((id) => t(app.skills[id].nameKey)).join(', ') }) : t('parent.helpNone'))),
      h(
        'section',
        { class: 'card' },
        h('h2', {}, t('parent.week')),
        h(
          'div',
          { class: 'week' },
          days.map((d) => h('div', { class: 'day' }, h('div', { class: 'bar-wrap' }, h('span', { class: d.minutes > p.dailyMinutes ? 'over' : '', style: `height:${(d.minutes / maxMin) * 100}%` })), h('small', {}, String(d.minutes)), h('small', { class: 'muted' }, weekday(d.day)))),
        ),
      ),
      h(
        'section',
        { class: 'card' },
        h('h2', {}, t('parent.recent')),
        recent.length
          ? h('ul', { class: 'history' }, recent.map((r) => h('li', {}, h('span', {}, t(app.skills[r.skill]?.nameKey ?? r.skill)), h('span', { class: r.solved && !r.maxHelp ? 'good' : 'muted' }, result(r)))))
          : h('p', { class: 'muted' }, t('parent.noHistory')),
      ),
    ),
  );
}

// ---------- progress chart ----------

const OUTCOME_COLOR = { alone: '#43a047', hint: '#fbc02d', help: '#fb8c00', left: '#9e9e9e' };

/**
 * The last tasks of one skill as a small chart: one dot per task, left to right, as high as
 * the level it was played at, coloured by how it went (see progressLegend).
 */
function progressChart(points, maxLevel) {
  if (!points.length) return null;
  const W = 300;
  const H = 64;
  const pad = 10;
  const step = points.length > 1 ? (W - pad * 2) / (points.length - 1) : 0;
  const x = (i) => (points.length > 1 ? pad + i * step : W / 2);
  const y = (level) => H - pad - ((level - 1) / Math.max(1, maxLevel - 1)) * (H - pad * 2);
  const grid = Array.from({ length: maxLevel }, (_, i) => `<line x1="0" x2="${W}" y1="${y(i + 1)}" y2="${y(i + 1)}" stroke="#eceff1" stroke-width="1"/>`).join('');
  const line = points.map((p, i) => `${x(i).toFixed(1)},${y(p.level).toFixed(1)}`).join(' ');
  const dots = points.map((p, i) => `<circle cx="${x(i).toFixed(1)}" cy="${y(p.level).toFixed(1)}" r="5" fill="${OUTCOME_COLOR[p.outcome]}" stroke="#fff" stroke-width="1.5"/>`).join('');
  const svg = `<svg viewBox="0 0 ${W} ${H}" width="100%" height="${H}" role="img" aria-label="${t('parent.progress.levels')}">${grid}<polyline points="${line}" fill="none" stroke="#b0bec5" stroke-width="2"/>${dots}</svg>`;
  const share = aloneShare(points);
  return h(
    'div',
    { class: 'progress' },
    h('div', { class: 'chart', html: svg }),
    h('small', { class: 'muted' }, t('parent.progress.alone', { a: Math.round(share * points.length), n: points.length })),
  );
}

function progressLegend() {
  return h(
    'div',
    { class: 'legend' },
    Object.entries(OUTCOME_COLOR).map(([k, c]) => h('span', {}, h('i', { style: `background:${c}` }), t(`parent.legend.${k}`))),
    h('small', { class: 'muted' }, t('parent.progress.levels')),
  );
}
