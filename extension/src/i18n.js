
(function attachI18n(root) {
  'use strict';
  const api = root.GptExporter || (root.GptExporter = {});
  const KEY = 'gptExporter.interfaceLanguage';
  const DEFAULT = 'en';
  const languages = Object.freeze({
    en: 'English', 'zh-CN': '简体中文', 'zh-TW': '繁體中文', es: 'Español', ja: '日本語',
    ko: '한국어', ru: 'Русский', fr: 'Français', de: 'Deutsch'
  });
  const dictionaries = root.GptExporterLocales || {};
  const listeners = new Set();
  let language = DEFAULT;
  let revision = 0;
  const normalize = value => typeof value === 'string' && Object.hasOwn(languages, value) ? value : DEFAULT;

  function t(key, ...args) {
    const selected = dictionaries[language];
    const english = dictionaries.en;
    const pattern = language !== 'zh-CN' && selected && Object.hasOwn(selected, key) ? selected[key] :
      language !== 'zh-CN' && english && Object.hasOwn(english, key) ? english[key] : key;
    return pattern.replace(/\{(\d+)\}/g, (match, index) => Number(index) < args.length ? String(args[index]) : match);
  }

  function apply(container) {
    if (!container?.querySelectorAll) return;
    for (const item of container.querySelectorAll('[data-i18n]')) item.textContent = t(item.dataset.i18n);
    for (const attr of ['aria-label', 'title', 'placeholder', 'alt']) {
      for (const item of container.querySelectorAll('[data-i18n-' + attr + ']')) {
        item.setAttribute(attr, t(item.getAttribute('data-i18n-' + attr)));
      }
    }
    if (container === root.document) container.documentElement.lang = language;
  }

  function update(value) {
    const next = normalize(value);
    if (language === next) return;
    language = next;
    for (const listener of listeners) listener(next);
  }

  const storage = root.chrome?.storage;
  storage?.onChanged?.addListener((changes, area) => {
    if (area !== 'local' || !Object.hasOwn(changes, KEY)) return;
    revision++;
    update(changes[KEY].newValue);
  });

  const initialRevision = revision;
  const ready = (async () => {
    try {
      const saved = await storage?.local?.get(KEY);
      if (revision === initialRevision) update(saved?.[KEY]);
    } catch (_) { /* English remains available even when storage is inaccessible. */ }
  })();

  async function set(value) {
    if (!Object.hasOwn(languages, value)) throw new TypeError('Unsupported interface language');
    await ready;
    if (!storage?.local) throw new Error('Language storage unavailable');
    await storage.local.set({[KEY]: value});
    update(value);
  }

  function subscribe(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  }

  api.i18n = {KEY, DEFAULT, languages, get language() { return language; }, ready, t, apply, set, subscribe, setForDocument: update};
})(globalThis);
