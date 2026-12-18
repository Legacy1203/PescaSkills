(() => {
  "use strict";
  const eventKey = "pescaskills.eventStatus.v1";
  const historyKey = "pescaskills.eventHistory.v1";
  const transitionKey = "pescaskills.eventTransitions.v1";
  const smartDataKey = "pescaskills.smartData.v1";
  const eventFishingKey = "pescaskills.eventFishing.v1";
  let pending;
  let lastAttempt = -Infinity;

  async function refreshFishing(account) {
    if (typeof account !== "string" || !/^[a-z0-9_]{1,25}$/.test(account)) return;
    const state = await PescaSkillsFishingRefresh.readCooldown(account);
    if (!state) return;
    globalThis.PescaSkillsSyncStormProtection?.().catch(() => {});
    if (state.status === "cooldown") {
      await new Promise(resolve => setTimeout(resolve, 1200));
      const retry = await PescaSkillsFishingRefresh.readCooldown(account).catch(() => null);
      if (retry) {
        await chrome.storage.local.set({[eventFishingKey]: {...retry, account}});
        return;
      }
    }
    await chrome.storage.local.set({[eventFishingKey]: {...state, account}});
  }

  async function refresh(at) {
    const response = await fetch("https://twish.com.br/api/casalskills/events/active", {
      credentials: "include", cache: "no-store", signal: AbortSignal.timeout(6000)
    });
    if (!response.ok) return;
    const data = await response.json();
    const state = PescaSkillsStatusCore.parseTwishEventApi(data, at);
    if (!state) return;
    const [saved, previous] = await Promise.all([
      chrome.storage.local.get([historyKey, smartDataKey]),
      chrome.storage.session.get(transitionKey)
    ]);
    const active = [data.event, data.grande_evento];
    const phases = active.map(event => event?.seconds_remaining > 0
      ? JSON.stringify([event.id ?? null, event.name, event.phase ?? null])
      : null);
    const changed = phases.some((phase, index) => phase && phase !== previous[transitionKey]?.[index]);
    const history = active.flatMap((event, index) => event?.seconds_remaining > 0 ? [{
      name: event.name,
      endsAt: at + event.seconds_remaining * 1000,
      kind: index === 0 ? "regular" : "grand"
    }] : []);
    await chrome.storage.local.set({
      [eventKey]: {...state, updatedAt: at},
      [historyKey]: PescaSkillsEventHistory.update(saved[historyKey], history, at)
    });
    const account = saved[smartDataKey]?.data?.me?.login?.toLowerCase();
    const lastAccount = previous[transitionKey]?.[2];
    if (changed || (account !== lastAccount && phases.some(Boolean))) {
      await refreshFishing(account).catch(() => {});
    }
    await chrome.storage.session.set({[transitionKey]: [...phases, account ?? null]});
  }

  chrome.runtime.onMessage.addListener((message, sender, reply) => {
    if (message?.type !== "pescaskills.events.refresh" || !sender?.tab) return;
    let url;
    try { url = new URL(sender.url); } catch (_) { return; }
    const twitch = url.origin === "https://www.twitch.tv" && /^\/(?:popout\/)?casalskills(?:\/|$)/i.test(url.pathname);
    if (!twitch && url.origin !== "https://twish.com.br") return;

    const at = Date.now();
    if (!pending && at - lastAttempt < 3000) return;
    if (!pending) {
      lastAttempt = at;
      pending = refresh(at).catch(() => {}).finally(() => { pending = null; });
    }
    pending.then(() => reply(true));
    return true;
  });
})();
