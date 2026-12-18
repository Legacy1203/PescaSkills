(() => {
  "use strict";
  const key = "pescaskills.protectAll.v1";
  const temporaryKey = "pescaskills.stormProtection.v1";
  const base = "https://twish.com.br/api/casalskills/me";
  if (chrome.tabs) {
    let forwarding = false;
    globalThis.PescaSkillsSyncStormProtection = async () => {
      if (forwarding) return;
      const saved = await chrome.storage.local.get(temporaryKey);
      if (!saved[temporaryKey]) return;
      const tabs = await chrome.tabs.query({url: "https://twish.com.br/*"});
      const tab = tabs.find(tab => /^https:\/\/twish\.com\.br\/c\/casalskills(?:\/|$)/i.test(tab.url || ""));
      if (tab) await chrome.tabs.sendMessage(tab.id, {type: "pescaskills.protection.sync"}, {frameId: 0}).catch(() => {});
    };
    chrome.runtime.onMessage.addListener((message, sender, reply) => {
      if (message?.type !== "pescaskills.protectAll" || !sender?.tab) return;
      let url;
      try { url = new URL(sender.url); } catch (_) { return; }
      const allowed = url.origin === "https://www.twitch.tv" &&
        (/^\/(?:popout\/)?casalskills(?:\/|$)/i.test(url.pathname) ||
         (url.pathname === "/embed/casalskills/chat" && url.searchParams.get("parent") === "twish.com.br"));
      if (!allowed || typeof message.account !== "string" || !/^[a-z0-9_]{1,25}$/.test(message.account)) return;
      if (forwarding) { reply({error: "A proteção já está em andamento."}); return; }
      forwarding = true;
      (async () => {
        const tabs = await chrome.tabs.query({url: "https://twish.com.br/*"});
        const tab = tabs.find(tab => /^https:\/\/twish\.com\.br\/c\/casalskills(?:\/|$)/i.test(tab.url || ""));
        if (!tab) throw new Error("Abra o Twish do CasalSkills e conecte sua conta.");
        const result = await chrome.tabs.sendMessage(tab.id, {
          type: "pescaskills.protectAll.execute", account: message.account, action: message.action
        }, {frameId: 0});
        if (!result) throw new Error("Recarregue a página do Twish e tente novamente.");
        return result;
      })().then(reply).catch(async error => {
        const result = {error: error.message};
        await chrome.storage.local.set({[key]: {
          account: message.account, running: false, message: result.error, updatedAt: Date.now()
        }});
        reply(result);
      }).finally(() => { forwarding = false; });
      return true;
    });
    return;
  }
  let pending = false;
  async function request(path, method = "GET") {
    const response = await fetch(base + path, {
      method, credentials: "include", cache: "no-store",
      ...(method === "PUT" ? {headers: {"Content-Type": "application/json"}, body: "{}"} : {}),
      signal: AbortSignal.timeout(8000)
    });
    if (!response.ok) throw new Error("O Twish recusou a proteção (HTTP " + response.status + ").");

    if (method === "GET") return response.json();
  }
  async function protect(account) {
    const me = await request("");
    if (me.login?.toLowerCase() !== account) throw new Error("Confira a conta conectada no Twish.");
    const inventory = await request("/inventory");
    if (!Array.isArray(inventory.fish)) throw new Error("Inventário indisponível.");
    const existing = await request("/whitelist");
    if (!Array.isArray(existing.whitelist)) throw new Error("A lista de espécies protegidas está indisponível.");
    const protectedIds = new Set(existing.whitelist.map(fish => fish.id));
    const species = [...new Set(inventory.fish.filter(fish => fish.count > 0)
      .map(fish => fish.fish_id || fish.id)
      .filter(id => typeof id === "string" && /^[a-z0-9_-]+$/i.test(id) && !protectedIds.has(id)))];
    const prior = (await chrome.storage.local.get(temporaryKey))[temporaryKey];
    let record = prior?.account === account ? prior : {account, ids: [], sawStorm: false};
    const eventState = await chrome.storage.local.get("pescaskills.eventStatus.v1");
    if (eventState["pescaskills.eventStatus.v1"]?.name === "Tempestade" && eventState["pescaskills.eventStatus.v1"]?.active) record.sawStorm = true;
    let completed = 0, failed = 0;
    const publish = (running, message) => chrome.storage.local.set({
      [key]: {account, running, completed, failed, total: species.length, message, updatedAt: Date.now()}
    });
    await publish(true, "Protegendo espécies…");
    for (const id of species) {
      try {
        record = {...record, ids: [...new Set([...record.ids, id])]};
        await chrome.storage.local.set({[temporaryKey]: record});
        await request("/whitelist/" + encodeURIComponent(id), "PUT");
        completed++;
      } catch (_) { failed++; }
      await publish(true, "Protegendo espécies…");
    }
    const fresh = await request("/whitelist");
    if (!Array.isArray(fresh.whitelist)) throw new Error("Não foi possível confirmar as espécies protegidas.");
    const confirmed = new Set(fresh.whitelist.map(fish => fish.id));
    completed = species.filter(id => confirmed.has(id)).length;
    failed = species.length - completed;
    await publish(false, species.length === 0 ? "Todas as espécies do inventário já estão protegidas." :
      failed ? completed + " espécies protegidas. " + failed + " sem confirmação. Clique para tentar novamente." :
      completed + " espécies protegidas.");
  }

  async function unprotect(account) {
    const me = await request("");
    if (me.login?.toLowerCase() !== account) throw new Error("Confira a conta conectada no Twish.");
    const existing = await request("/whitelist");
    if (!Array.isArray(existing.whitelist)) throw new Error("A lista de espécies protegidas está indisponível.");
    const ids = [...new Set(existing.whitelist.map(fish => fish.id)
      .filter(id => typeof id === "string" && /^[a-z0-9_-]+$/i.test(id)))];
    let completed = 0;
    const publish = (running, message) => chrome.storage.local.set({
      [key]: {account, running, completed, total: ids.length, message, action: "unprotect", updatedAt: Date.now()}
    });
    await publish(true, "Desprotegendo espécies…");
    for (const id of ids) {
      try {
        await request("/whitelist/" + encodeURIComponent(id), "DELETE");
        completed++;
      } catch (_) {}
      await publish(true, "Desprotegendo espécies…");
    }
    const fresh = await request("/whitelist");
    if (!Array.isArray(fresh.whitelist)) throw new Error("Não foi possível confirmar o resultado no Twish.");
    const remaining = new Set(fresh.whitelist.map(fish => fish.id));
    completed = ids.filter(id => !remaining.has(id)).length;
    const record = (await chrome.storage.local.get(temporaryKey))[temporaryKey];
    if (record?.account === account) {
      const tracked = record.ids.filter(id => remaining.has(id));
      if (tracked.length) await chrome.storage.local.set({[temporaryKey]: {...record, ids: tracked}});
      else await chrome.storage.local.remove(temporaryKey);
    }
    const failed = ids.length - completed;
    await publish(false, failed
      ? completed + " espécies desprotegidas. " + failed + " ainda protegidas. Tente novamente."
      : "Todas as espécies foram desprotegidas.");
  }

  async function syncProtection() {
    const record = (await chrome.storage.local.get(temporaryKey))[temporaryKey];
    if (!record) return;
    const me = await request("");
    if (me.login?.toLowerCase() !== record.account) return;
    const response = await fetch("https://twish.com.br/api/casalskills/events/active", {
      credentials: "include", cache: "no-store", signal: AbortSignal.timeout(8000)
    });
    if (!response.ok) return;
    const data = await response.json();
    if (!PescaSkillsStatusCore.parseTwishEventApi(data, Date.now())) return;
    const storm = [data.event, data.grande_evento].some(event => event?.name === "Tempestade" && event.seconds_remaining > 0);
    if (storm) {
      await chrome.storage.local.set({[temporaryKey]: {...record, sawStorm: true}});
      return;
    }
    if (!record.sawStorm) return;
    const remaining = [...record.ids];
    for (const id of record.ids) {
      if (typeof id !== "string" || !/^[a-z0-9_-]+$/i.test(id)) continue;
      try {
        await request("/whitelist/" + encodeURIComponent(id), "DELETE");
        remaining.splice(remaining.indexOf(id), 1);
        await chrome.storage.local.set({[temporaryKey]: {...record, ids: [...remaining]}});
      } catch (_) {}
    }
    if (!remaining.length) {
      await chrome.storage.local.remove(temporaryKey);
      await chrome.storage.local.set({[key]: {
        account: record.account, running: false, message: "Tempestade encerrada. Proteções temporárias removidas.", updatedAt: Date.now()
      }});
    }
  }

  chrome.runtime.onMessage.addListener((message, sender, reply) => {
    if (message?.type === "pescaskills.protection.sync" && sender?.id === chrome.runtime.id && !sender?.tab && !pending) {
      pending = true;
      syncProtection().then(() => reply(true), () => reply(false)).finally(() => { pending = false; });
      return true;
    }
    if (message?.type !== "pescaskills.protectAll.execute" || sender?.id !== chrome.runtime.id || sender?.tab || pending) return;
    if (typeof message.account !== "string" || !/^[a-z0-9_]{1,25}$/.test(message.account)) return;
    pending = true;
    (message.action === "unprotect" ? unprotect(message.account) : protect(message.account)).then(() => reply({ok: true})).catch(async error => {
      await chrome.storage.local.set({[key]: {
        account: message.account, running: false, message: error.message, updatedAt: Date.now()
      }});
      reply({error: error.message});
    }).finally(() => { pending = false; });
    return true;
  });
})();
