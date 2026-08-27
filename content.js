let engine = {
  running: false,
  paused: false,
  index: 0,
  text: "",
  target: null,
  totalMs: 0,
  timer: null
};

let lastActiveTarget = null;

// Track active focus on writable elements
['focusin', 'click', 'keydown'].forEach(evt => {
  document.addEventListener(evt, (e) => {
    if (isWritable(e.target)) {
      lastActiveTarget = e.target;
    }
  }, true);
});

// Safe reactive listener on storage changes
chrome.storage.onChanged.addListener((changes) => {
  if (changes.showWidget || changes.lastUpdated) {
    checkWidgetVisibility();
  }
});

checkWidgetVisibility();

async function checkWidgetVisibility() {
  const data = await chrome.storage.local.get(['showWidget']);
  if (data.showWidget !== false && window === window.top) {
    createFloatingWidget();
  } else {
    removeFloatingWidget();
  }
}

// Shortcuts listener
window.addEventListener('keydown', async (e) => {
  // ESC to Pause
  if (e.key === 'Escape' && engine.running && !engine.paused) {
    e.preventDefault();
    pauseEngine();
    return;
  }

  // Ctrl + Shift + V to Trigger Auto-Type
  if (e.ctrlKey && e.shiftKey && (e.key === 'V' || e.key === 'v')) {
    e.preventDefault();
    e.stopPropagation();

    if (engine.paused) {
      resumeEngine();
    } else {
      initTypeFlow();
    }
    return;
  }
}, true);

async function initTypeFlow() {
  const data = await chrome.storage.local.get(['savedText', 'duration']);
  if (!data.savedText) {
    updateWidgetUI("No text saved!");
    setTimeout(() => updateWidgetUI("Ready"), 2000);
    return;
  }

  let el = lastActiveTarget || document.activeElement;
  if (!el || !isWritable(el)) {
    el = document.querySelector('textarea, input:not([type="hidden"]), [contenteditable="true"], [role="textbox"], .ql-editor');
  }

  if (!el) {
    updateWidgetUI("Click input box!");
    setTimeout(() => updateWidgetUI("Ready"), 2000);
    return;
  }

  lastActiveTarget = el;
  el.focus();

  startEngine(el, data.savedText, (data.duration || 10) * 1000);
}

function isWritable(el) {
  if (!el) return false;
  return el.tagName === 'TEXTAREA' || 
         (el.tagName === 'INPUT' && !['checkbox', 'radio', 'button', 'submit', 'color', 'file'].includes(el.type)) || 
         el.isContentEditable || 
         el.getAttribute('role') === 'textbox' ||
         el.classList?.contains('ql-editor') ||
         el.classList?.contains('CodeMirror-code');
}

function startEngine(target, text, durationMs) {
  clearTimeout(engine.timer);
  engine = {
    running: true,
    paused: false,
    index: 0,
    text: text,
    target: target,
    totalMs: durationMs,
    timer: null
  };

  typeStep();
}

function resumeEngine() {
  engine.paused = false;
  updateWidgetUI("Typing...");
  typeStep();
}

function pauseEngine() {
  clearTimeout(engine.timer);
  engine.paused = true;
  updateWidgetUI("Paused");
}

function typeStep() {
  if (!engine.running || engine.paused) return;

  if (engine.index < engine.text.length) {
    const char = engine.text.charAt(engine.index);
    writeCharacter(engine.target, char);
    engine.index++;

    const percent = Math.round((engine.index / engine.text.length) * 100);
    updateWidgetUI(`${percent}%`);

    const delay = Math.max(5, Math.floor(engine.totalMs / engine.text.length));
    engine.timer = setTimeout(typeStep, delay);
  } else {
    finishEngine();
  }
}

async function finishEngine() {
  clearTimeout(engine.timer);
  engine.running = false;
  engine.paused = false;
  engine.index = 0;
  updateWidgetUI("Done! ✔");

  // Auto clear stored text on complete
  await chrome.storage.local.remove(['savedText']);

  setTimeout(() => {
    updateWidgetUI("Ready");
  }, 2000);
}

function writeCharacter(target, char) {
  if (!target) return;

  if (target.isContentEditable || target.getAttribute('role') === 'textbox') {
    target.focus();
    let success = false;
    try {
      success = document.execCommand('insertText', false, char);
    } catch (e) {
      success = false;
    }

    if (!success) {
      const sel = window.getSelection();
      if (sel && sel.rangeCount > 0) {
        const range = sel.getRangeAt(0);
        range.deleteContents();
        const textNode = document.createTextNode(char);
        range.insertNode(textNode);
        range.setStartAfter(textNode);
        range.setEndAfter(textNode);
        sel.removeAllRanges();
        sel.addRange(range);
      }
    }
    target.dispatchEvent(new Event('input', { bubbles: true }));
  } else {
    target.focus();
    const start = target.selectionStart ?? target.value.length;
    const end = target.selectionEnd ?? target.value.length;
    const val = target.value || "";

    const nativeSetter = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, "value")?.set ||
                         Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value")?.set;

    const nextVal = val.substring(0, start) + char + val.substring(end);

    if (nativeSetter) {
      nativeSetter.call(target, nextVal);
    } else {
      target.value = nextVal;
    }

    target.selectionStart = target.selectionEnd = start + 1;
    target.dispatchEvent(new InputEvent('insertText', { data: char, bubbles: true }));
    target.dispatchEvent(new Event('input', { bubbles: true }));
  }
}

// UI Widget
function createFloatingWidget() {
  removeFloatingWidget();

  const wrap = document.createElement('div');
  wrap.id = 'typeflow-floating-widget';
  wrap.style.cssText = `
    position: fixed; bottom: 24px; right: 24px; z-index: 2147483647;
    background: #0f172a; color: #f8fafc; border: 1px solid #334155;
    padding: 6px 12px; border-radius: 30px; display: flex; align-items: center;
    gap: 8px; font-family: -apple-system, sans-serif; font-size: 12px;
    box-shadow: 0 8px 24px rgba(0,0,0,0.5); backdrop-filter: blur(8px);
    user-select: none;
  `;

  wrap.innerHTML = `
    <span style="font-weight:700; color:#818cf8;">⚡</span>
    <span id="tf-status-badge" style="background:#1e293b; padding:2px 8px; border-radius:10px; font-size:11px;">Ready</span>
    <button id="tf-btn-play" style="background:#6366f1; border:none; color:#fff; border-radius:50%; width:22px; height:22px; cursor:pointer; font-size:9px; display:flex; align-items:center; justify-content:center;">▶</button>
    <span id="tf-btn-hide" style="cursor:pointer; color:#94a3b8; font-size:14px; margin-left:2px;">×</span>
  `;

  document.body.appendChild(wrap);

  document.getElementById('tf-btn-play').addEventListener('click', () => {
    if (!engine.running) initTypeFlow();
    else if (engine.paused) resumeEngine();
    else pauseEngine();
  });

  document.getElementById('tf-btn-hide').addEventListener('click', () => {
    wrap.style.display = 'none';
  });
}

function updateWidgetUI(text) {
  const badge = document.getElementById('tf-status-badge');
  const btn = document.getElementById('tf-btn-play');
  if (badge) badge.innerText = text;
  if (btn) btn.innerText = engine.paused || !engine.running ? "▶" : "⏸";
}

function removeFloatingWidget() {
  const wrap = document.getElementById('typeflow-floating-widget');
  if (wrap) wrap.remove();
}