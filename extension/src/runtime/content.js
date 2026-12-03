(() => {
  'use strict';
  const t = (key, ...args) => globalThis.GptExporter?.i18n?.t(key, ...args) ?? key.replace(/\{(\d+)\}/g, (match, index) => index < args.length ? String(args[index]) : match);
  if (globalThis.__gptExporterContentLoaded) return;
  globalThis.__gptExporterContentLoaded = true;
  const SETTINGS_KEY = 'gptExporter.exportSettings';
  const api = globalThis.GptExporter;
  let busy = false, closeTimer = 0;
  let imageSnapshots = [];

  function captureBranch(conversation, anchor) {
    const branches = conversation.branches || [];
    if (!anchor) return branches.length <= 1 ? (branches[0] || null) : undefined;
    const leaf = branches.find(branch => branch.leafId === anchor);
    if (leaf) return leaf;
    const matches = branches.filter(branch => branch.messageIds.includes(anchor));
    if (matches.length === 1) return matches[0];
    if (!branches.length && conversation.messages.some(message => message.id === anchor)) return null;
    return undefined;
  }

  function appendCaptureSection(conversation, branch, frames) {
    const title = t("采集的图表与演示");
    const id = 'visual-capture-section-' + frames[0].id;
    const entries = frames.map((frame, index) => ({
      frame,
      label: t("画面 {0}", index + 1),
      target: `gpt-exporter-asset:${frame.id}`
    }));
    const message = {
      id, role: 'assistant',
      text: [title, ...entries.map(entry => entry.label)].join('\n'),
      markdown: [`### ${title}`, ...entries.map(({label, target}) => `![${label}](${target})`)].join('\n\n'),
      html: `<h3>${title}</h3>` + entries.map(({label, target}) => `<p><img src="${target}" alt="${label}"></p>`).join(''),
      assetIds: frames.map(frame => frame.id)
    };
    branch?.messageIds.push(id);
    conversation.messages.push(message);
    conversation.assets = [
      ...entries.map(({frame, label}) => ({
        id: frame.id, size: frame.size, messageId: id, kind: 'image',
        name: label + '.png', mimeType: 'image/png', visualCapture: true
      })),
      ...(conversation.assets || [])
    ];
  }

  function appendVisualCaptures(conversation) {
    const frames = api.visualCapture?.getFrames() || [];
    if (!frames.length) return;
    const groups = new Map();
    let skipped = 0;
    for (const frame of frames) {
      const branch = captureBranch(conversation, frame.anchor);
      if (branch === undefined) {
        skipped++;
        continue;
      }
      if (!groups.has(branch)) groups.set(branch, []);
      groups.get(branch).push(frame);
    }
    for (const [branch, items] of groups) appendCaptureSection(conversation, branch, items);
    if (skipped) {
      conversation.warnings = [t("{0} 张采集画面的所属分支无法确认。请在原分支重新采集。", skipped), ...(conversation.warnings || [])];
    }
  }

  function captureLoadedImages(url) {
    const page = api.capturePageKey(url);
    const manual = api.visualCapture?.getFrames() || [];
    const maxCount = 24 - manual.length;
    const maxBytes = Math.min(8 * 1024 * 1024, 24 * 1024 * 1024 - manual.reduce((total, frame) => total + frame.size, 0));
    const frames = new Map(), assets = [];
    let bytes = 0, attempts = 0;
    function captureImage(img, messageId) {
      const {naturalWidth: width, naturalHeight: height} = img;
      if (frames.size >= maxCount || bytes >= maxBytes || attempts >= 64 ||
          !img.complete || !width || !height || width * height > 64000000) return '';
      attempts++;
      const canvas = document.createElement('canvas');
      const scale = Math.min(1, 1200 / width, 1200 / height);
      canvas.width = Math.max(1, Math.floor(width * scale));
      canvas.height = Math.max(1, Math.floor(height * scale));
      let dataUrl;
      try {
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
        // Tainted cross-origin images fail here. Do not re-fetch or bypass that boundary.
        dataUrl = canvas.toDataURL('image/png');
      } catch (_) { return ''; }
      finally { canvas.width = canvas.height = 1; }
      if (!dataUrl.startsWith('data:image/png;base64,')) return '';
      const size = (dataUrl.length - 22) * 3 / 4 - (dataUrl.match(/=+$/)?.[0].length || 0);
      if (!Number.isSafeInteger(size) || size <= 0 || bytes + size > maxBytes) return '';
      const id = 'visual-capture-' + globalThis.crypto.randomUUID();
      const name = (img.getAttribute('alt') || '').trim().slice(0, 200) || t("图片");
      const asset = {id, messageId, size, name: name + '.png', kind:'image', mimeType:'image/png', visualCapture:true};
      frames.set(id, {...asset, dataUrl});
      assets.push(asset);
      bytes += size;
      return id;
    }
    function finalize(conversation) {
      const messages = new Map(conversation.messages.map(message => [message.id, message]));
      conversation.assets = assets.filter(asset => messages.has(asset.messageId));
      for (const asset of conversation.assets) {
        const message = messages.get(asset.messageId);
        (message.assetIds ||= []).push(asset.id);
      }
      imageSnapshots = [{page, frames}, ...imageSnapshots.filter(snapshot => snapshot.page === page)].slice(0, 2);
    }
    return {captureImage, finalize};
  }

  async function collect() {
    await api.i18n?.ready;
    const url = location.href;
    const platform = api.getPlatform(url);
    if (!platform) throw new Error(t("当前网站暂不支持对话导出。"));
    const snapshots = platform.id === 'chatgpt' ? null : captureLoadedImages(url);
    const conversation = snapshots ? api.collectPlatformConversation({document, url, captureImage:snapshots.captureImage}) :
      await api.collectConversation({document, url});
    const currentUrl = location.href;
    if (api.capturePageKey(url) !== api.capturePageKey(currentUrl)) throw new Error(t("对话已切换，请在当前对话重新导出。"));
    if (conversation) {
      conversation.url = currentUrl;
      snapshots?.finalize(conversation);
      appendVisualCaptures(conversation);
    }
    if (!conversation?.messages.length) throw new Error(t("未识别到 {0} 对话消息，请打开具体对话并等待加载；页面结构变化时可能需要更新适配。", platform.label));
    return conversation;
  }

  chrome.runtime.onMessage.addListener((message, sender, respond) => {
    if (sender.id !== chrome.runtime.id) return false;
    if (message?.type === 'GPT_EXPORTER_START_VISUAL_CAPTURE') {
      if (sender.url !== chrome.runtime.getURL('popup.html') || !api.getPlatform(location.href) || !api.visualCapture) {
        respond({ok:false}); return false;
      }
      Promise.resolve(api.i18n?.ready).then(() => respond(api.visualCapture.start({launcher:host})));
      return true;
    }
    if (message?.type === 'GPT_EXPORTER_GET_VISUAL_CAPTURE') {
      if (sender.tab || sender.url !== chrome.runtime.getURL('src/runtime/background.js')) return false;
      const page = api.capturePageKey(location.href);
      imageSnapshots = imageSnapshots.filter(snapshot => snapshot.page === page);
      const localImage = api.capturePageKey(message.url) === page
        ? imageSnapshots.map(snapshot => snapshot.frames.get(message.assetId)).find(Boolean) : undefined;
      const asset = localImage || api.visualCapture?.getFrame(message.assetId, message.url);
      respond(asset ? {ok:true,asset} : {ok:false,error:t("采集画面已清除，或原对话页面已关闭、刷新或切换。")});
      return false;
    }
    if (message?.type === 'GPT_EXPORTER_PROGRESS') {
      if (busy && typeof message.text === 'string') status.textContent = message.text.slice(0,100);
      respond({ok:true}); return false;
    }
    if (message?.type === 'GPT_EXPORTER_RESOLVE_ASSET') {
      if (api.getPlatform(location.href)?.id !== 'chatgpt') { respond({ok:false,error:t("此平台暂不支持读取原始附件。")}); return false; }
      api.resolveAsset(message.asset,{source:message.source,url:message.url})
        .then(asset=>respond({ok:true,asset})).catch(error=>respond({ok:false,error:error.message}));
      return true;
    }
    if (message?.type !== 'GPT_EXPORTER_COLLECT') return false;
    collect().then(conversation=>respond({ok:true,conversation})).catch(error=>respond({ok:false,error:error.message}));
    return true;
  });

  const host = document.createElement('div'); host.id = 'gpt-exporter-launcher';
  const shadow = host.attachShadow({mode:'open'});
  const style = document.createElement('style');
  style.textContent = `
    :host{all:initial;position:fixed;right:24px;bottom:92px;z-index:2147483600;font:14px system-ui,sans-serif;color:#243833;color-scheme:light}
    *{box-sizing:border-box}[hidden]{display:none!important}.split{display:flex;position:relative;justify-content:flex-end}
    button{font:500 14px system-ui,sans-serif;cursor:pointer}button:disabled{cursor:wait;opacity:.65}
    button:focus-visible{outline:3px solid #80d5bc;outline-offset:3px}
    .select,.toggle{height:42px;border:1px solid #5c8e82;background:#164b41;color:#fff;box-shadow:0 3px 12px #0002}
    .select{border-radius:10px 0 0 10px;padding:0 18px;letter-spacing:.5px;font-weight:600}
    .toggle{display:flex;align-items:center;justify-content:center;padding:0;line-height:1;border-left:1px solid #ffffff40;border-radius:0 10px 10px 0;width:44px}
    .toggle svg{display:block;width:24px;height:24px;pointer-events:none}
    .select:hover,.toggle:hover,.toggle[aria-expanded=true]{background:#216455}
    .menu{position:absolute;right:0;bottom:100%;padding-bottom:8px;min-width:164px}
    .options{background:#fff;border:1px solid #dedee4;border-radius:8px;padding:6px;box-shadow:0 5px 14px #0002}
    .menu button{display:block;text-align:left;width:100%;border:0;border-radius:5px;background:transparent;color:#171717;padding:10px 12px;white-space:nowrap}
    .menu button:hover,.menu button:focus-visible{background:#eaf4ef}
    .status{max-width:300px;margin:10px 0 0 auto;background:#fff;color:#243833;border:1px solid #ccdcd5;border-radius:10px;padding:12px;line-height:1.5;box-shadow:0 4px 18px #0002}.status:empty{display:none}
    @media(max-width:480px){:host{right:12px;bottom:84px}}@media print{:host{display:none}}
  `;
  const split = document.createElement('div'); split.className = 'split';
  const select = document.createElement('button'); select.id = 'gpt-exporter-select'; select.className = 'select'; select.type = 'button';
  const toggle = document.createElement('button'); toggle.id = 'gpt-exporter-menu-toggle'; toggle.className = 'toggle'; toggle.type = 'button';
  const arrow = document.createElementNS('http://www.w3.org/2000/svg','svg'); arrow.setAttribute('viewBox','0 0 24 24'); arrow.setAttribute('aria-hidden','true');
  const arrowPath = document.createElementNS('http://www.w3.org/2000/svg','path'); arrowPath.setAttribute('d','M6 9l6 6 6-6'); arrowPath.setAttribute('fill','none'); arrowPath.setAttribute('stroke','currentColor'); arrowPath.setAttribute('stroke-width','2.4'); arrowPath.setAttribute('stroke-linecap','round'); arrowPath.setAttribute('stroke-linejoin','round');
  arrow.append(arrowPath); toggle.append(arrow);
  toggle.setAttribute('aria-haspopup','menu'); toggle.setAttribute('aria-controls','gpt-exporter-selection-menu'); toggle.setAttribute('aria-expanded','false');
  const menu = document.createElement('div'); menu.id = 'gpt-exporter-selection-menu'; menu.className = 'menu'; menu.hidden = true;
  menu.setAttribute('role','menu');
  const options = document.createElement('div'); options.className = 'options'; options.setAttribute('role','none');
  const presets = [["all", "全部", "导出全部消息"], ["questions", "提问", "仅导出提问"], ["answers", "回答", "仅导出回答"]];
  const buttons = presets.map(([preset]) => {
    const button = document.createElement('button'); button.type = 'button'; button.dataset.preset = preset;
    button.setAttribute('role','menuitem');
    button.addEventListener('click', () => launch(preset)); options.append(button); return button;
  });
  const status = document.createElement('p'); status.className = 'status'; status.setAttribute('role','status'); status.setAttribute('aria-live','polite');
  menu.append(options); split.append(select,toggle,menu); shadow.append(style,split,status); document.documentElement.append(host);

  function refreshLanguage() {
    host.lang = api.i18n?.language || 'en';
    select.textContent = busy ? t("正在处理…") : t("选择");
    select.title = t("打开导出页面，选择消息与文件格式");
    select.setAttribute('aria-label', t('打开对话导出页面'));
    toggle.title = t("快捷导出 PDF");
    toggle.setAttribute('aria-label', t('快捷导出范围'));
    menu.setAttribute('aria-label', t('直接导出 PDF'));
    presets.forEach(([, label, title], index) => {
      buttons[index].textContent = t(label);
      buttons[index].title = t(title) + t("，直接保存 PDF");
    });
  }
  refreshLanguage();
  api.i18n?.subscribe(refreshLanguage);

  function setToolbarVisibility(visible) { host.hidden = !visible; }
  try {
    chrome.storage.local.get(SETTINGS_KEY).then(result => {
      const preferences = result?.[SETTINGS_KEY];
      setToolbarVisibility(preferences?.showToolbarButton !== false);
    }).catch(() => {});
    chrome.storage.onChanged.addListener((changes, areaName) => {
      if (areaName !== 'local' || !Object.hasOwn(changes, SETTINGS_KEY)) return;
      setToolbarVisibility(changes[SETTINGS_KEY].newValue?.showToolbarButton !== false);
    });
  } catch (_) {
    // Keep the toolbar visible when extension storage is temporarily unavailable.
  }

  function cancelClose() { clearTimeout(closeTimer); closeTimer = 0; }
  function closeMenu(restoreFocus = false) {
    cancelClose(); menu.hidden = true; toggle.setAttribute('aria-expanded','false');
    if (restoreFocus) toggle.focus();
  }
  function openMenu(focusIndex) {
    if (busy) return;
    cancelClose(); menu.hidden = false; toggle.setAttribute('aria-expanded','true');
    if (focusIndex !== undefined) buttons[focusIndex].focus();
  }
  function scheduleClose() {
    cancelClose(); closeTimer = setTimeout(() => {
      if (!menu.matches(':hover') && !toggle.matches(':hover') && !buttons.includes(shadow.activeElement)) closeMenu();
    },180);
  }
  toggle.addEventListener('pointerenter', event => { if (event.pointerType !== 'touch') openMenu(); });
  toggle.addEventListener('pointerleave', scheduleClose);
  menu.addEventListener('pointerenter', cancelClose); menu.addEventListener('pointerleave', scheduleClose);
  toggle.addEventListener('click', () => openMenu(0));
  toggle.addEventListener('keydown', event => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') { event.preventDefault(); openMenu(event.key === 'ArrowDown' ? 0 : buttons.length - 1); }
    else if (event.key === 'Escape') { event.preventDefault(); closeMenu(true); }
  });
  menu.addEventListener('keydown', event => {
    const index = buttons.indexOf(shadow.activeElement);
    if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); closeMenu(true); }
    else if (event.key === 'Tab') closeMenu();
    else if (['ArrowDown','ArrowUp','Home','End'].includes(event.key)) {
      event.preventDefault();
      const next = event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length - 1 :
        (index + (event.key === 'ArrowDown' ? 1 : -1) + buttons.length) % buttons.length;
      buttons[next].focus();
    }
  });
  document.addEventListener('pointerdown', event => { if (!event.composedPath().includes(host)) closeMenu(); },true);
  document.addEventListener('focusin', event => { if (!event.composedPath().includes(host)) closeMenu(); },true);
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !menu.hidden) {
      event.preventDefault(); event.stopPropagation();
      closeMenu(shadow.activeElement === toggle || buttons.includes(shadow.activeElement));
    }
  },true);
  addEventListener('popstate', () => closeMenu());
  addEventListener('hashchange', () => closeMenu());

  function setBusy(value) {
    busy = value;
    for (const button of [select,toggle,...buttons]) button.disabled = value;
    select.textContent = value ? t("正在处理…") : t("选择");
  }
  async function launch(preset) {
    if (busy) return;
    const returnFocus = shadow.activeElement === select || shadow.activeElement === toggle || buttons.includes(shadow.activeElement);
    setBusy(true); closeMenu();
    status.textContent = preset ? t("正在读取对话并生成 PDF…") : t("正在读取对话…");
    try {
      const conversation = await collect();
      const response = await chrome.runtime.sendMessage(preset ? {type:'GPT_EXPORTER_QUICK',conversation,preset,format:'pdf'} : {type:'GPT_EXPORTER_OPEN',conversation});
      if (!response?.ok) throw new Error(response?.error || t("导出失败，请重试。"));
      status.textContent = preset ? t("已导出 {0} 条消息为 PDF{1}。", response.count, response.missingAssets ? t("；{0} 个媒体缺失，文件中保留提示", response.missingAssets) : '') : '';
    } catch (error) { status.textContent = error.message || t("扩展已更新，请刷新本页后重试。"); }
    finally {
      setBusy(false);
      if (returnFocus && [host,document.body].includes(document.activeElement)) (preset ? toggle : select).focus();
    }
  }
  select.addEventListener('click', () => launch());
})();
