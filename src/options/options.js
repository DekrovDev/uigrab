const DEFAULTS = {
  defaultTab: 'html',
  previewTheme: 'source',
  includeAnimations: true,
  includeFonts: true,
  includeTokens: true,
  autoCopyOnPick: false
};

async function initOptions() {
  const form = document.getElementById('settings-form');
  const status = document.getElementById('status');
  const saved = await chrome.storage.local.get(DEFAULTS);

  document.getElementById('defaultTab').value = saved.defaultTab;
  document.getElementById('previewTheme').value = saved.previewTheme;
  document.getElementById('includeAnimations').checked = Boolean(saved.includeAnimations);
  document.getElementById('includeFonts').checked = Boolean(saved.includeFonts);
  document.getElementById('includeTokens').checked = Boolean(saved.includeTokens);
  document.getElementById('autoCopyOnPick').checked = Boolean(saved.autoCopyOnPick);

  let timer = null;
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const next = {
      defaultTab: document.getElementById('defaultTab').value,
      previewTheme: document.getElementById('previewTheme').value,
      includeAnimations: document.getElementById('includeAnimations').checked,
      includeFonts: document.getElementById('includeFonts').checked,
      includeTokens: document.getElementById('includeTokens').checked,
      autoCopyOnPick: document.getElementById('autoCopyOnPick').checked
    };
    await chrome.storage.local.set(next);
    clearTimeout(timer);
    status.textContent = 'Settings saved';
    timer = setTimeout(() => {
      status.textContent = '';
    }, 2000);
  });
}

document.addEventListener('DOMContentLoaded', initOptions);
