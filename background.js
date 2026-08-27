chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: "saveToTypeFlow",
    title: "Send to TypeFlow",
    contexts: ["selection"]
  });
});

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId === "saveToTypeFlow" && info.selectionText) {
    const data = await chrome.storage.local.get(['snippets']);
    let snippets = data.snippets || [];
    
    // Notun snippet banano
    const newSnippet = {
      id: Date.now(),
      title: "Selection " + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      text: info.selectionText
    };
    
    snippets.unshift(newSnippet);
    await chrome.storage.local.set({ 
      snippets: snippets,
      savedText: info.selectionText,
      activeSnippetId: newSnippet.id
    });
  }
});