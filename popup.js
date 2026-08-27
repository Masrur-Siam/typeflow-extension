document.addEventListener('DOMContentLoaded', async () => {
  const data = await chrome.storage.local.get(['savedText', 'minutes', 'seconds', 'showWidget']);
  if (data.savedText) document.getElementById('textInput').value = data.savedText;
  if (data.minutes !== undefined) document.getElementById('minutesInput').value = data.minutes;
  if (data.seconds !== undefined) document.getElementById('secondsInput').value = data.seconds;
  if (data.showWidget !== undefined) document.getElementById('showWidgetToggle').checked = data.showWidget;
});

// Auto clear popup textarea when storage is cleared
chrome.storage.onChanged.addListener((changes) => {
  if (changes.savedText && !changes.savedText.newValue) {
    const input = document.getElementById('textInput');
    if (input) input.value = "";
  }
});

document.getElementById('saveBtn').addEventListener('click', async () => {
  const text = document.getElementById('textInput').value;
  const minutes = parseInt(document.getElementById('minutesInput').value) || 0;
  const seconds = parseInt(document.getElementById('secondsInput').value) || 0;
  const showWidget = document.getElementById('showWidgetToggle').checked;

  if (!text.trim()) {
    showStatus("Please enter some text!", "#ef4444");
    return;
  }

  const totalSeconds = (minutes * 60) + seconds;
  if (totalSeconds <= 0) {
    showStatus("Set at least 1 second!", "#ef4444");
    return;
  }

  // Pure storage update - no unsafe direct tab messaging
  await chrome.storage.local.set({
    savedText: text,
    minutes: minutes,
    seconds: seconds,
    duration: totalSeconds,
    showWidget: showWidget,
    lastUpdated: Date.now()
  });

  showStatus("Activated! Switch to target box.");
  setTimeout(() => window.close(), 500);
});

document.getElementById('clearBtn').addEventListener('click', async () => {
  document.getElementById('textInput').value = "";
  await chrome.storage.local.remove(['savedText']);
  showStatus("Cleared!", "#ef4444");
});

function showStatus(msg, color = "#34d399") {
  const el = document.getElementById('statusMsg');
  el.style.color = color;
  el.innerText = msg;
}