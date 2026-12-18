(() => {
  "use strict";
  let pending = false, lastAttempt = -Infinity;
  async function readCooldown(account) {
    const at = Date.now();
    const response = await fetch("https://twish.com.br/api/casalskills/me", {
      credentials: "include", cache: "no-store", signal: AbortSignal.timeout(6000)
    });
    if (!response.ok) return null;
    const data = await response.json();
    if (typeof data?.login !== "string" || data.login.toLowerCase() !== account) return null;
    const state = PescaSkillsStatusCore.parseTwishFishingApi(data, at);
    return state && {...state, sampledAt: at};
  }
  globalThis.PescaSkillsFishingRefresh = {readCooldown};
  chrome.runtime.onMessage.addListener((message, sender, reply) => {
    if (message?.type !== "pescaskills.fishing.sent" || !sender?.tab) return;
    let url;
    try { url = new URL(sender.url); } catch (_) { return; }
    const embedded = url.pathname === "/embed/casalskills/chat" && url.searchParams.get("parent") === "twish.com.br";
    if (url.origin !== "https://www.twitch.tv" || (!embedded && !/^\/(?:popout\/)?casalskills(?:\/|$)/i.test(url.pathname))) return;
    const account = message.account;
    if (typeof account !== "string" || !/^[a-z0-9_]{1,25}$/.test(account)) return;
    if (pending || Date.now()-lastAttempt < 2000) { reply(null); return; }
    pending = true;
    lastAttempt = Date.now();
    (async () => {
      let state = await readCooldown(account);
      if (state?.status === "available") {
        await new Promise(resolve => setTimeout(resolve, 1200));
        state = await readCooldown(account);
      }
      return state ? {state} : null;
    })().then(reply, () => reply(null)).finally(() => { pending = false; });
    return true;
  });
})();
