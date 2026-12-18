(() => {
  "use strict";
  let pending, lastAt = -Infinity;
  async function read(path) {
    const response = await fetch("https://twish.com.br/api/casalskills/" + path, {
      credentials:"include", cache:"no-store", signal:AbortSignal.timeout(6000)
    });
    if (!response.ok) throw new Error("Consulta indisponível");
    return response.json();
  }
  chrome.runtime.onMessage.addListener((message, sender, reply) => {
    if (message?.type !== "pescaskills.activities.refresh" || !sender?.tab) return;
    let url;
    try { url = new URL(sender.url); } catch (_) { return; }
    const twitch = url.origin === "https://www.twitch.tv" && (/^\/(?:popout\/)?casalskills(?:\/|$)/i.test(url.pathname) ||
      url.pathname === "/embed/casalskills/chat" && url.searchParams.get("parent") === "twish.com.br");
    if (!twitch && url.origin !== "https://twish.com.br") return;
    if (!pending && Date.now() - lastAt < 1000) { reply(true); return; }
    if (!pending) {
      const at = Date.now(); lastAt = at;
      pending = (async () => {
        const [me, tournament, harbour] = await Promise.allSettled([read("me"),read("tournament"),read("expeditions")]);
        if (me.status !== "fulfilled" || typeof me.value.login !== "string") return;
        await chrome.storage.local.set({"pescaskills.activities.v1":{
          account:me.value.login.toLowerCase(), updatedAt:at,
          tournament:tournament.status === "fulfilled" ? tournament.value : null,
          harbour:harbour.status === "fulfilled" ? harbour.value : null
        }});
      })().catch(() => {}).finally(() => { pending = null; });
    }
    pending.then(() => reply(true));
    return true;
  });
})();
