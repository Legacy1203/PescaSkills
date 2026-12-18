(() => {
  "use strict";

  const FISHING_STORAGE_KEY = "pescaskills.fishingStatus.v1";
  const SMART_DATA_STORAGE_KEY = "pescaskills.smartData.v1";
  const core = globalThis.PescaSkillsStatusCore;
  if (!core || !chrome?.storage?.local) return;

  let lastFishingSignature = "";
  function publishFishing(force = false) {
    const parsed = core.parseTwishFishingTitle(document.title);
    const signature = `${parsed.status}|${parsed.cooldown || ""}`;
    if (!force && signature === lastFishingSignature) return;
    lastFishingSignature = signature;
    chrome.storage.local.set({ [FISHING_STORAGE_KEY]: { ...parsed, updatedAt: Date.now() } });
  }

  function requestEventRefresh() {
    chrome.runtime.sendMessage({type: "pescaskills.events.refresh"}).catch(() => {});
  }

  async function publishSmartData() {
    try {
      const urls = { me:"/api/casalskills/me", inventory:"/api/casalskills/me/inventory", shop:"/api/casalskills/shop", titles:"/api/casalskills/titles" };
      const entries = await Promise.all(Object.entries(urls).map(async ([key,url]) => { const r=await fetch(url,{credentials:"same-origin"}); if(!r.ok) throw new Error(`${key}:${r.status}`); return [key,await r.json()]; }));
      chrome.storage.local.set({ [SMART_DATA_STORAGE_KEY]: { data:Object.fromEntries(entries), fetchedAt:Object.fromEntries(entries.map(([key])=>[key,Date.now()])), updatedAt:Date.now() } });
    } catch (_) {}
  }

  publishFishing(true);
  publishSmartData();
  requestEventRefresh();

  const title = document.querySelector("title");
  if (title) new MutationObserver(() => publishFishing()).observe(title, { childList: true, characterData: true, subtree: true });

  setInterval(() => publishFishing(true), 1000);
  setInterval(publishSmartData, 15000);
  setInterval(requestEventRefresh, 15000);
  addEventListener("pagehide", () => chrome.storage.local.remove(FISHING_STORAGE_KEY), { once: true });
})();
