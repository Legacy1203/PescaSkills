(() => {
  "use strict";

  if (window.__twishCommandsV2Loaded) return;
  window.__twishCommandsV2Loaded = true;

  const liveChat = location.pathname === "/embed/casalskills/chat"
    && location.ancestorOrigins[0] === "https://twish.com.br";
  if (location.pathname.startsWith("/embed/") && !liveChat) return;
  const INVENTORY_URL = "https://twish.com.br/c/casalskills/inventory";
  const SHOP_URL = "https://twish.com.br/c/casalskills/shop";
  const COMMANDS_URL = "https://twish.com.br/c/casalskills/commands";
  const ROOT_ID = "twish-commands-v2-root";
  const PANEL_ID = "twish-commands-v2-panel";
  const QUICK_STORAGE_KEY = "twish.quick.shortcuts.v1";
  const FISHING_STATUS_STORAGE_KEY = "pescaskills.fishingStatus.v1";
  const EVENT_STATUS_STORAGE_KEY = "pescaskills.eventStatus.v1";
  const SMART_DATA_STORAGE_KEY = "pescaskills.smartData.v1";
  const EVENT_HISTORY_STORAGE_KEY = "pescaskills.eventHistory.v1";
  const EVENT_FISHING_STORAGE_KEY = "pescaskills.eventFishing.v1";
  let protectionState = null;
  let eventHistoryState = null;
  let smartDataState = null;
  let confirmedFishingState = null;
  let fishingStatusState = null;
  let eventStatusState = null;
  const MAX_QUICK_SHORTCUTS = 6;
  const DEFAULT_QUICK_IDS = ["$pescar", "$evento", "$hoje", "$ranking", "$vender todos"];

  const COMMAND_GROUPS = [
    {
      id: "jogador", icon: "👤", label: "Jogador",
      commands: [
        ["💰","Coins","$coins","Saldo de twishcoins"],
        ["✨","Pontos","$points","Seus pontos acumulados · Atalho: $pts"],
        ["⭐","Nível","$nivel","Nível, XP total e progresso · Atalho: $level"],
        ["📅","Hoje","$hoje","Resumo das pescarias de hoje"],
        ["💎","Apoio","$apoio","Progresso nos selos de apoio"],
        ["🏷","Título","$titulo ","Digite o ID depois do comando"]
      ]
    },
    {
      id: "pesca", icon: "🎣", label: "Pesca",
      commands: [
        ["🎣","Pescar","$pescar","Joga a isca e tenta pescar"],
        ["🐟","Destaque","$destaque","Peixe em destaque do canal"],
        ["🪱","Equipar isca","$isca ","Digite o ID e, opcionalmente, a quantidade"],
        ["↩","Desequipar isca","$desequiparisca","Atalho: $di"],
        ["🪝","Desequipar anzol","$desequiparanzol","Atalho: $da"],
        ["⚙","Autovenda ON","$autovenda on","Ativa a venda automática"],
        ["⚙","Autovenda OFF","$autovenda off","Desativa a venda automática"],
        ["🛡","Whitelist","$whitelist ","Protege uma espécie · Atalho: $wl"],
        ["✖","Remover whitelist","$whitelistremove ","Remove uma espécie · Atalho: $wlr"]
      ]
    },
    {
      id: "duelos", icon: "⚔", label: "Duelos",
      commands: [
        ["⚔","Duelar","$duelar ","Digite o oponente depois do comando"],
        ["✓","Aceitar","$aceitar","Aceita o duelo pendente"],
        ["✕","Recusar","$recusar","Recusa o duelo pendente"],
        ["🚫","Cancelar","$cancelarduelo","Cancela o duelo pendente · Atalho: $cd"],
        ["⌛","Cooldown","$cooldown","Tempo restante para pescar e duelar"]
      ]
    },
    {
      id: "eventos", icon: "🎪", label: "Eventos",
      commands: [
        ["🎪","Evento","$evento","Evento especial ativo no canal"],
        ["🎟️","Entrar","$entrar","Participa do torneio ativo · Atalho: $join"],
        ["🏆","Ranking torneio","$rankingtorneio","Ranking atual · Atalho: $rt"],
        ["⏱","Tempo torneio","$tempotorneio","Tempo até o próximo · Atalho: $tt"]
      ]
    },
    {
      id: "rankings", icon: "🏆", label: "Rankings",
      commands: [
        ["🏆","Ranking","$ranking","Top 3 pela maior captura"],
        ["⬆","Ascensão","$rankingascensao","Maior peixe ascendido · Atalho: $ra"],
        ["✨","Ranking pontos","$rankingpts","Top 3 por pontos acumulados"],
        ["💰","Ranking coins","$rankingcoins","Top 3 por twishcoins · Atalho: $rc"],
        ["📍","Meu rank","$meurank","Sua posição em todos os rankings"]
      ]
    },
    {
      id: "loja", icon: "🎒", label: "Loja",
      commands: [
        ["🎒","Inventário",null,"Abrir seu inventário no site", "inventory"],
        ["🏪","Loja",null,"Abrir a loja no site", "shop"],
        ["🛒","Comprar","$comprar ","Digite o ID e, opcionalmente, a quantidade"],
        ["💵","Vender","$vender ","Digite o ID, todos ou categoria e a quantidade"],
        ["💰","Vender todos","$vender todos","Vende todos os peixes permitidos"]
      ]
    },
    {
      id: "ajuda", icon: "?", label: "Ajuda",
      commands: [
        ["⌨","Comandos",null,"Abrir a página de comandos", "commands"],
        ["?","Tutorial","$tutorial","Receber o link do manual"]
      ]
    },
    {
      id: "ajustes", icon: "⚙", label: "Ajustes", settings: true, commands: []
    }
  ];

  function actionId(command, type, name) {
    return type ? `link:${type}` : command || `name:${name}`;
  }

  function allActions() {
    return COMMAND_GROUPS.flatMap(group =>
      group.commands.map(([icon, name, command, desc, type]) => ({
        id: actionId(command, type, name), icon, label: name, command, desc, type
      }))
    );
  }

  function loadQuickIds() {
    try {
      const parsed = JSON.parse(localStorage.getItem(QUICK_STORAGE_KEY));
      if (Array.isArray(parsed)) return parsed.slice(0, MAX_QUICK_SHORTCUTS);
    } catch (_) {}
    return [...DEFAULT_QUICK_IDS];
  }

  function saveQuickIds(ids) {
    try { localStorage.setItem(QUICK_STORAGE_KEY, JSON.stringify(ids.slice(0, MAX_QUICK_SHORTCUTS))); } catch (_) {}
  }

  function getQuickIds() {
    const valid = new Set(allActions().map(a => a.id));
    return loadQuickIds().filter(id => valid.has(id)).slice(0, MAX_QUICK_SHORTCUTS);
  }

  function updateShortcutCounter() {
    const count = document.querySelector(`#${PANEL_ID} .twish-shortcut-count`);
    if (count) count.textContent = `ATALHOS RÁPIDOS • ${getQuickIds().length}/${MAX_QUICK_SHORTCUTS}`;
  }

  function getFishingUiState() {
    if (confirmedFishingState && confirmedFishingState.account === getFishingAccount()) {
      const seconds = Math.ceil((confirmedFishingState.readyAt - Date.now()) / 1000);
      const cooldown = seconds > 0 ? Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0") : null;
      return {mode: cooldown ? "cooldown" : "available", cooldown, tooltip: cooldown ? "Pescar • " + cooldown : "Pescar"};
    }
    const state=fishingStatusState;
    const age=state ? Date.now()-state.updatedAt : Infinity;
    const match=state?.cooldown?.match(/^(\d{1,2}):(\d{2})$/);
    const hasTime=match && Number(match[2])<60 && Number(match[1])*60+Number(match[2])>0;
    const cooldown=state && Number.isFinite(state.updatedAt) && age>=0 && age<=30000 && state.status === "cooldown" && hasTime ? state.cooldown : null;
    return {mode:cooldown ? "cooldown" : "available",cooldown,tooltip:cooldown ? "Pescar • "+cooldown : "Pescar"};
  }

  function applyFishingStatusToButton(button) {
    if (!button?.dataset?.fishingButton) return;
    const ui = getFishingUiState();
    button.dataset.fishingStatus = ui.mode;
    button.querySelector(".twish-fishing-countdown")?.remove();
    const tip = button.querySelector(".twish-tip");
    if (tip) tip.textContent = ui.cooldown ? `$pescar - ${ui.cooldown}` : "$pescar";
  }

  function refreshFishingButtons() {
    document.querySelectorAll(`#${ROOT_ID} [data-fishing-button="true"]`).forEach(applyFishingStatusToButton);
  }

  function applyFishingStatusToCard(card) {
    if (!card?.dataset?.fishingCard) return;
    const ui = getFishingUiState();
    card.dataset.fishingStatus = ui.mode;
    const desc = card.querySelector(".twish-card-desc");
    if (desc) desc.textContent = ui.tooltip;
  }

  function refreshFishingCards() {
    document.querySelectorAll(`#${PANEL_ID} [data-fishing-card="true"]`).forEach(applyFishingStatusToCard);
  }

  function getEventUiState() {
    return globalThis.PescaSkillsStatusCore?.getEventUiState?.(eventStatusState) || { active: false, tooltip: "$evento" };
  }

  function applyEventStatusToButton(button) {
    if (!button?.dataset?.eventButton) return;
    const ui = getEventUiState();
    button.dataset.eventActive = String(ui.active);
    const tip = button.querySelector(".twish-tip");
    if (tip) tip.textContent = ui.tooltip;
  }

  function applyEventStatusToCard(card) {
    if (!card?.dataset?.eventCard) return;
    const ui = getEventUiState();
    card.dataset.eventActive = String(ui.active);
    const desc = card.querySelector(".twish-card-desc");
    if (desc) desc.textContent = ui.active ? ui.tooltip : "Consulte os eventos do Twish.";
  }

  let activitiesState = null;
  const activityPending = new Map();
  const activityMessages = new Map();

  function requestActivities() {
    return chrome.runtime.sendMessage({type: "pescaskills.activities.refresh"}).catch(() => {});
  }

  function activityCards() {
    return globalThis.PescaSkillsActivities.cards(activitiesState, getFishingAccount());
  }

  function renderActivities(host) {
    for (const activity of activityCards()) {
      const pending = activityPending.has(activity.kind);
      const row = document.createElement("div");
      row.className = "twish-event-active";
      row.dataset.hasSale = "true";
      row.style.cssText = "height:auto;min-height:40px;margin-bottom:6px";
      const name = document.createElement("strong");
      name.textContent = activity.name;
      const time = document.createElement("span");
      time.className = "twish-event-time";
      const seconds = Number.isFinite(activity.seconds) ? activity.seconds : 0;
      time.textContent = (activity.timeLabel ? activity.timeLabel + " " : "") + Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
      time.title = activity.detail;
      const button = document.createElement("button");
      button.type = "button";
      button.className = "twish-event-sell";
      button.textContent = pending ? "Aguardando…" : activity.label;
      button.disabled = pending || !activity.canJoin;
      button.style.opacity = button.disabled ? ".45" : "1";
      button.title = activity.detail;
      button.onclick = () => sendActivityEntry(activity.kind);
      row.append(name, time, button);
      const detail = document.createElement("span");
      detail.style.cssText = "grid-column:1/-1;font-size:10px";
      detail.textContent = activity.detail;
      row.appendChild(detail);
      const message = activityMessages.get(activity.kind);
      if (message) {
        const status = document.createElement("span");
        status.setAttribute("role", "status");
        status.style.cssText = "grid-column:1/-1;font-size:10px;white-space:normal";
        status.textContent = message;
        row.appendChild(status);
      }
      host.appendChild(row);
    }
  }

  async function sendActivityEntry(kind) {
    if (activityPending.has(kind)) return;
    activityPending.set(kind, true);
    activityMessages.delete(kind);
    refreshEventUi();
    try {
      await requestActivities();
      // Storage notifications and the poll response can arrive in either order.
      const saved = await chrome.storage.local.get("pescaskills.activities.v1");
      activitiesState = saved["pescaskills.activities.v1"];
      const activity = activityCards().find(card => card.kind === kind);
      if (!activity?.canJoin) throw new Error("A entrada não está disponível.");
      const editor = findEditor();
      if (!editor) throw new Error("Entre na sua conta da Twitch para usar o chat.");
      const current = editor instanceof HTMLInputElement || editor instanceof HTMLTextAreaElement ? editor.value : editor.textContent;
      if (current?.trim()) throw new Error("Envie ou apague a mensagem que já está no campo do chat.");
      insertCommand(activity.command);
      await new Promise(resolve => setTimeout(resolve, 120));
      const updatedEditor = findEditor();
      const text = updatedEditor instanceof HTMLInputElement || updatedEditor instanceof HTMLTextAreaElement ? updatedEditor.value : updatedEditor?.textContent;
      const send = document.querySelector('[data-a-target="chat-send-button"]');
      if (text?.trim() !== activity.command || !send || send.disabled || send.getAttribute("aria-disabled") === "true") {
        throw new Error("O chat não liberou o envio. Confira o campo de mensagem.");
      }
      send.click();
      for (let attempt = 0; attempt < 6; attempt++) {
        await new Promise(resolve => setTimeout(resolve, 2000));
        await requestActivities();
        const result = await chrome.storage.local.get("pescaskills.activities.v1");
        activitiesState = result["pescaskills.activities.v1"];
        const latest = activityCards().find(card => card.kind === kind);
        if (latest?.joined) return;
        if (!latest || !latest.canJoin) break;
      }
      throw new Error("Entrada sem confirmação do Twish. Confira a resposta do bot no chat.");
    } catch (error) {
      activityMessages.set(kind, error.message);
    } finally {
      activityPending.delete(kind);
      refreshEventUi();
    }
  }

  chrome.storage.local.get("pescaskills.activities.v1").then(saved => {
    activitiesState = saved["pescaskills.activities.v1"];
    refreshEventUi();
  });
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && changes["pescaskills.activities.v1"]) {
      activitiesState = changes["pescaskills.activities.v1"].newValue;
      for (const activity of activityCards()) {
        if (activity.joined) activityMessages.delete(activity.kind);
      }
      refreshEventUi();
    }
  });
  requestActivities();
  setInterval(() => { if (document.visibilityState === "visible") requestActivities(); }, 15000);
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") requestActivities(); });
  window.addEventListener("focus", requestActivities);

  function renderQuickEventStatus() {
    const host = document.querySelector(`#${ROOT_ID} .twish-event-host`);
    if (!host) return;
    host.replaceChildren();
    const eventUi = getEventUiState();
    host.dataset.active = String(eventUi.active);
    renderActivities(host);
    host.dataset.active = String(eventUi.active || activityCards().length > 0);
    if (!eventUi.active) return;

    const active = document.createElement("div");
    active.className = "twish-event-active";
    let details = eventUi.description || "";
    if (eventUi.name) details = details.replace(new RegExp("\\b" + eventUi.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\b", "gi"), "");
    if (eventUi.remaining) details = details.split(eventUi.remaining).join("");
    active.title = details.replace(/^([^\p{L}\p{N}]*?)[!:\-–—•|]+\s*/u, "$1").trim();
    const name = document.createElement("strong");
    name.textContent = eventUi.name;
    const time = document.createElement("span");
    time.className = "twish-event-time";
    time.textContent = `⏱ ${eventUi.remaining}`;
    active.append(name, time);
    if (eventUi.name === "O Kraken" && Number.isFinite(eventUi.healthLeft) && Number.isFinite(eventUi.healthTotal) && eventUi.healthTotal > 0 && eventUi.healthLeft >= 0 && eventUi.healthLeft <= eventUi.healthTotal) {
      active.dataset.hasHealth = "true";
      const health = document.createElement("div");
      health.className = "twish-event-health";
      health.setAttribute("role", "progressbar");
      health.setAttribute("aria-label", "Vida do Kraken");
      health.setAttribute("aria-valuemin", "0");
      health.setAttribute("aria-valuemax", String(eventUi.healthTotal));
      health.setAttribute("aria-valuenow", String(eventUi.healthLeft));
      health.title = `Vida do Kraken: ${eventUi.healthLeft}/${eventUi.healthTotal}`;
      const fill = document.createElement("span");
      fill.className = "twish-event-health-fill";
      fill.style.width = `${eventUi.healthLeft / eventUi.healthTotal * 100}%`;
      health.appendChild(fill);
      const healthText = document.createElement("span");
      healthText.className = "twish-event-health-text";
      healthText.textContent = `${eventUi.healthLeft}/${eventUi.healthTotal}`;
      health.appendChild(healthText);
      active.appendChild(health);
    }
    if (eventUi.buyerSpecies || eventUi.name === "Comprador do Porto") {
      active.dataset.hasSale = "true";
      const buyer = document.createElement("button");
      buyer.type = "button";
      buyer.className = "twish-event-sell";
      buyer.textContent = "🧺";
      buyer.title = "Peixes procurados";
      buyer.setAttribute("aria-label", "Peixes procurados");
      buyer.onclick = () => {
        const panel = document.getElementById(PANEL_ID);
        if (!panel) return;
        togglePanel(true);
        openPortBuyerPicker(panel);
      };
      active.appendChild(buyer);
    }
    if (eventUi.name === "Tempestade") {
      active.dataset.hasSale = "true";
      const protect = document.createElement("button");
      protect.type = "button";
      protect.className = "twish-event-sell";
      const state = protectionState?.account === getFishingAccount() ? protectionState : null;
      const running = state?.running && Date.now() - state.updatedAt < 15000;
      protect.textContent = running ? `🛡️ ${state.completed || 0}/${state.total}` : "🛡️";
      protect.disabled = Boolean(running);
      protect.title = state?.message || "Proteger todas as espécies. Proteção temporária durante a Tempestade.";
      protect.setAttribute("aria-label", "Proteger todas as espécies");
      protect.onclick = () => {
        if (!getEventUiState().active || getEventUiState().name !== "Tempestade") return;
        protectAllSpecies();
      };
      active.appendChild(protect);
      if (state?.message) {
        const status = document.createElement("span");
        status.setAttribute("role", "status");
        status.style.cssText = "grid-column:1/-1;font-size:10px;white-space:normal";
        status.textContent = running ? `Protegendo espécies ${state.completed || 0}/${state.total}` : state.message;
        active.style.height = "auto";
        active.appendChild(status);
      }
    }
    if (eventUi.name === "Venda Turbinada") {
      active.dataset.hasSale = "true";
      const sell = document.createElement("button");
      sell.type = "button";
      sell.className = "twish-event-sell";
      sell.textContent = "💰";
      sell.title = "Vender Todos — preencher $vender todos no chat";
      sell.setAttribute("aria-label", "Vender Todos");
      sell.onclick = event => {
        event.preventDefault();
        event.stopPropagation();
        const latest = getEventUiState();
        if (latest.active && latest.name === "Venda Turbinada") insertCommand("$vender todos");
      };
      active.appendChild(sell);
    }
    if (eventUi.name === "Barco Misterioso" && Number.isFinite(eventUi.progressCount) && Number.isFinite(eventUi.progressTarget) && eventUi.progressTarget > 0) {
      active.dataset.hasProgress = "true";
      const progress = document.createElement("span");
      progress.className = "twish-event-progress";
      progress.textContent = `${eventUi.progressCount}/${eventUi.progressTarget}`;
      progress.setAttribute("aria-label", `${eventUi.progressCount} de ${eventUi.progressTarget} coins arrecadados`);
      active.appendChild(progress);
    }
    host.appendChild(active);
  }

  function refreshEventUi() {
    document.querySelectorAll(`#${ROOT_ID} [data-event-button="true"]`).forEach(applyEventStatusToButton);
    document.querySelectorAll(`#${PANEL_ID} [data-event-card="true"]`).forEach(applyEventStatusToCard);
    renderQuickEventStatus();
  }

  function startFishingStatusSync() {
    if (!chrome?.storage?.local) return;
    chrome.storage.local.get([FISHING_STATUS_STORAGE_KEY, EVENT_STATUS_STORAGE_KEY, SMART_DATA_STORAGE_KEY, EVENT_HISTORY_STORAGE_KEY], result => {
      eventHistoryState = result?.[EVENT_HISTORY_STORAGE_KEY] || null;
      fishingStatusState = result?.[FISHING_STATUS_STORAGE_KEY] || null;
      eventStatusState = result?.[EVENT_STATUS_STORAGE_KEY] || null;
      smartDataState = result?.[SMART_DATA_STORAGE_KEY] || null;
      renderEventHistory();
      window.PescaSkillsAlerts?.observe(fishingStatusState, eventStatusState);
      refreshFishingButtons();
      refreshFishingCards();
      refreshEventUi();
    });
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== "local") return;
      if(changes[EVENT_HISTORY_STORAGE_KEY])eventHistoryState=changes[EVENT_HISTORY_STORAGE_KEY].newValue||null;
      if (changes[FISHING_STATUS_STORAGE_KEY]) {
        fishingStatusState = changes[FISHING_STATUS_STORAGE_KEY].newValue || null;
        if (confirmedFishingState && fishingStatusState?.status === "available" && fishingStatusState.updatedAt >= confirmedFishingState.readyAt) {
          confirmedFishingState = null;
        }
        refreshFishingButtons();
        refreshFishingCards();
      }
      if (changes["pescaskills.protectAll.v1"]) {
        protectionState = changes["pescaskills.protectAll.v1"].newValue;
        refreshEventUi();
      }
      if (changes[SMART_DATA_STORAGE_KEY]) smartDataState = changes[SMART_DATA_STORAGE_KEY].newValue || null;
      const eventFishing = changes[EVENT_FISHING_STORAGE_KEY]?.newValue;
      if (eventFishing) applyConfirmedFishingState(eventFishing, eventFishing.account);
      if (changes[EVENT_STATUS_STORAGE_KEY]) {
        eventStatusState = changes[EVENT_STATUS_STORAGE_KEY].newValue || null;
        refreshEventUi();
      }
      window.PescaSkillsAlerts?.observe(fishingStatusState, eventStatusState);
    });
    setInterval(() => {
      refreshFishingButtons(); refreshFishingCards(); refreshEventUi(); renderEventHistory(); refreshProtectionTest();
      document.querySelector(`#${PANEL_ID}[data-open="true"] .twish-smart`)?.refreshPortBuyer?.();
    }, 1000);
  }

  function watchEventRefresh() {
    let checkedDeadline;
    const request = () => {
      if (document.visibilityState !== "visible") return;
      chrome.runtime.sendMessage({type: "pescaskills.events.refresh"}).catch(() => {});
    };
    document.addEventListener("visibilitychange", request);
    window.addEventListener("focus", request);
    setInterval(request, 15000);
    setInterval(() => {
      const deadline = eventStatusState?.endsAt;
      if (document.visibilityState !== "visible" || !Number.isFinite(deadline) || deadline > Date.now() || deadline === checkedDeadline) return;
      checkedDeadline = deadline;
      request();
    }, 1000);
    request();
  }

  let draggedQuickId = null;

  function moveQuickShortcut(sourceId, targetId, after = false) {
    const ids = getQuickIds();
    if (!ids.includes(sourceId) || sourceId === targetId) return;
    if (targetId !== null && !ids.includes(targetId)) return;
    const reordered = ids.filter(id => id !== sourceId);
    const index = targetId === null ? reordered.length : reordered.indexOf(targetId) + Number(after);
    reordered.splice(index, 0, sourceId);
    saveQuickIds(reordered);
    renderQuickBar();
  }

  function addQuickDropTarget(element, targetId) {
    element.addEventListener("dragover", event => {
      if (!draggedQuickId || draggedQuickId === targetId) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = "move";
      element.classList.add("twish-drop-target");
    });
    element.addEventListener("dragleave", () => element.classList.remove("twish-drop-target"));
    element.addEventListener("drop", event => {
      if (!draggedQuickId) return;
      event.preventDefault();
      event.stopPropagation();
      const sourceId = draggedQuickId;
      draggedQuickId = null;
      element.classList.remove("twish-drop-target");
      const bounds = element.getBoundingClientRect();
      moveQuickShortcut(sourceId, targetId, event.clientX >= bounds.left + bounds.width / 2);
    });
  }

  function renderQuickBar() {
    const quick = document.querySelector(`#${ROOT_ID} .twish-quick`);
    if (!quick) return;
    quick.replaceChildren();

    const actions = allActions();
    const selected = getQuickIds();
    selected.forEach(id => {
      const item = actions.find(a => a.id === id);
      if (item) quick.appendChild(makeQuickButton(item));
    });

    for (let i = selected.length; i < MAX_QUICK_SHORTCUTS; i++) {
      const empty = document.createElement("span");
      empty.className = "twish-quick-empty";
      empty.setAttribute("aria-hidden", "true");
      addQuickDropTarget(empty, null);
      quick.appendChild(empty);
    }

    const menu = document.createElement("button");
    menu.type = "button";
    menu.className = "twish-px-btn twish-menu-btn";
    menu.setAttribute("aria-label", "Abrir menu Twish");
    menu.innerHTML = `<span aria-hidden="true">≡</span><span class="twish-tip">Menu de comandos</span>`;
    menu.addEventListener("click", () => togglePanel());
    quick.appendChild(menu);
  }

  function toggleQuickShortcut(id) {
    let ids = getQuickIds();
    if (ids.includes(id)) {
      ids = ids.filter(x => x !== id);
    } else {
      if (ids.length >= MAX_QUICK_SHORTCUTS) {
        const count = document.querySelector(`#${PANEL_ID} .twish-shortcut-count`);
        if (count) {
          const original = `ATALHOS RÁPIDOS • ${ids.length}/${MAX_QUICK_SHORTCUTS}`;
          count.textContent = "LIMITE DE 6 ATALHOS";
          setTimeout(() => { if (count.isConnected) count.textContent = original; }, 1200);
        }
        return;
      }
      ids.push(id);
    }
    saveQuickIds(ids);
    renderQuickBar();
    updateShortcutCounter();
    const panel = document.getElementById(PANEL_ID);
    const activeGroup = panel?.querySelector(".twish-tab[data-active='true']")?.dataset.group;
    if (panel && activeGroup) renderGroup(panel, activeGroup);
  }

  function findEditor() {
    const candidates = [
      '[data-a-target="chat-input"] [contenteditable="true"]',
      '[data-a-target="chat-input"][contenteditable="true"]',
      '[data-a-target="chat-input"] textarea',
      '[data-a-target="chat-input"] input',
      '[contenteditable="true"][data-a-target="chat-input"]',
      '[contenteditable="true"][role="textbox"]'
    ];
    for (const selector of candidates) {
      const el = document.querySelector(selector);
      if (el && el.getBoundingClientRect().width > 0) return el;
    }
    return null;
  }

  function selectAll(editor) {
    if (editor instanceof HTMLInputElement || editor instanceof HTMLTextAreaElement) {
      editor.select();
      return;
    }
    const sel = window.getSelection();
    const range = document.createRange();
    range.selectNodeContents(editor);
    sel.removeAllRanges();
    sel.addRange(range);
  }

  function moveCaretToEnd(editor) {
    if (editor instanceof HTMLInputElement || editor instanceof HTMLTextAreaElement) {
      const end = editor.value.length;
      editor.setSelectionRange(end, end);
      return;
    }
    const range = document.createRange();
    range.selectNodeContents(editor);
    range.collapse(false);
    const sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
  }

  function insertCommand(command) {
    const editor = findEditor();
    if (!editor) return;
    editor.focus();
    selectAll(editor);

    let allowed = true;
    try {
      allowed = editor.dispatchEvent(new InputEvent("beforeinput", {
        bubbles: true, cancelable: true, composed: true,
        inputType: "insertText", data: command
      }));
    } catch (_) {}

    let inserted = false;
    if (allowed) {
      try { inserted = document.execCommand("insertText", false, command); } catch (_) {}
    }

    if (!inserted && (editor instanceof HTMLInputElement || editor instanceof HTMLTextAreaElement)) {
      const proto = editor instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
      const setter = Object.getOwnPropertyDescriptor(proto, "value")?.set;
      if (setter) setter.call(editor, command);
      else editor.value = command;
      editor.dispatchEvent(new InputEvent("input", {
        bubbles: true, composed: true, inputType: "insertText", data: command
      }));
    }

    editor.focus();
    moveCaretToEnd(editor);
  }

  function getFishingAccount() {
    const login=smartDataState?.data?.me?.login;
    return typeof login === "string" ? login.toLowerCase() : null;
  }

  function applyConfirmedFishingState(state, account) {
    if (!state || getFishingAccount() !== account) return;
    if (confirmedFishingState?.account === account && confirmedFishingState.sampledAt > state.sampledAt) return;
    confirmedFishingState = {...state, account};
    refreshFishingButtons();
    refreshFishingCards();
  }

  function watchFishingSend() {
    const rowSelector='[data-a-target="chat-line-message"], [data-test-selector="chat-line-message"], .chat-line__message';
    let pendingObserver, stopTimer;
    const stop=()=>{pendingObserver?.disconnect();clearTimeout(stopTimer);};
    const arm=()=>{
      const account=getFishingAccount(), editor=findEditor();
      const text=editor instanceof HTMLInputElement || editor instanceof HTMLTextAreaElement ? editor.value : editor?.textContent;
      if (!account || text?.trim()!=="$pescar") return;
      stop();
      const seen=new WeakSet(document.querySelectorAll(rowSelector));
      pendingObserver=new MutationObserver(()=>{
        for(const row of document.querySelectorAll(rowSelector)) {
          if(seen.has(row)) continue;
          const author=row.querySelector('[data-a-target="chat-message-username"], .chat-author__display-name');
          const name=(author?.getAttribute('data-a-user') || author?.textContent || "").trim().toLowerCase();
          const body=row.querySelector('[data-a-target="chat-line-message-body"], [data-test-selector="chat-line-message-body"]');
          const message=body?.textContent || [...row.querySelectorAll('.text-fragment')].map(part=>part.textContent).join("");
          if (!author || !message) continue;
          seen.add(row);
          if(name!==account || message.trim()!=="$pescar") continue;
          stop();
          chrome.runtime.sendMessage({type:"pescaskills.fishing.sent",account}).then(result=>{
            applyConfirmedFishingState(result?.state, account);
          }).catch(()=>{});
          break;
        }
      });
      pendingObserver.observe(document.documentElement,{childList:true,subtree:true,characterData:true});
      stopTimer=setTimeout(stop,10000);
    };
    document.addEventListener("keydown",event=>{
      if(event.key==="Enter" && !event.shiftKey && !event.isComposing && findEditor()?.contains(event.target)) arm();
    },true);
    document.addEventListener("click",event=>{
      if(event.target?.closest?.('[data-a-target="chat-send-button"]')) arm();
    },true);
  }

  function isSmartCommand(id) { return ["$isca ", "$comprar ", "$vender ", "$titulo "].includes(id); }

  const CLICK_SEND_KEY = "pescaskills.clickSendFishing.v1";
  let clickSendPending = false;

  function recordClickSend(stage) {
    const root = document.getElementById(ROOT_ID);
    if (root) root.setAttribute("data-pescaskills-send-stage", stage);
  }

  function getClickSendEnabled() {
    try { return localStorage.getItem(CLICK_SEND_KEY) === "true"; } catch (_) { return false; }
  }

  function setClickSendEnabled(enabled) {
    try { localStorage.setItem(CLICK_SEND_KEY, String(Boolean(enabled))); } catch (_) {}
  }

  function sendFishingFromClick() {
    recordClickSend("started");
    if (clickSendPending || !getClickSendEnabled()) return;
    const editor = findEditor();
    if (!editor) return;
    clickSendPending = true;
    let attempts = 0;
    const check = () => {
      const text = editor instanceof HTMLInputElement || editor instanceof HTMLTextAreaElement ? editor.value : editor.textContent;
      const reason = !getClickSendEnabled() ? "disabled" : !editor.isConnected ? "editor-disconnected" : findEditor() !== editor ? "editor-replaced" : text?.trim() !== "$pescar" ? "text-mismatch" : getFishingUiState().mode !== "available" ? "not-synchronized" : "";
      if (reason) {
        recordClickSend("cancelled:" + reason);
        clickSendPending = false;
        return;
      }
      const button = document.querySelector('[data-a-target="chat-send-button"]');
      if (button && !button.disabled && button.getAttribute("aria-disabled") !== "true" && button.getBoundingClientRect().width > 0) {
        recordClickSend("clicking-chat");
        button.click();
        clickSendPending = false;
        setTimeout(() => {
          const current = findEditor();
          const remaining = current instanceof HTMLInputElement || current instanceof HTMLTextAreaElement ? current.value : current?.textContent;
          recordClickSend(remaining?.trim() === "$pescar" ? "chat-clicked:text-remains" : "chat-clicked:field-cleared");
        }, 250);
      } else if (++attempts < 10) {
        setTimeout(check, 50);
      } else {
        recordClickSend(button ? "send-button-unavailable" : "send-button-missing");
        clickSendPending = false;
      }
    };
    // Twitch's editor updates its internal message state after inserting text.
    // Allow that update to settle before the single send-button click.
    setTimeout(check, 250);
  }

  function runAction(action, fromQuick = false) {
    if (isSmartCommand(action.id)) {
      const panel = document.getElementById(PANEL_ID);
      if (panel) { togglePanel(true); openSmartPicker(panel, action.id); }
      return;
    }
    if (action.id === "$pescar" && getFishingUiState().mode === "cooldown") return;

    if (action.type === "inventory") {
      window.open(INVENTORY_URL, "_blank", "noopener,noreferrer");
      return;
    }
    if (action.type === "shop") {
      window.open(SHOP_URL, "_blank", "noopener,noreferrer");
      return;
    }
    if (action.type === "commands") {
      window.open(COMMANDS_URL, "_blank", "noopener,noreferrer");
      return;
    }
    if (action.command) {
      if (fromQuick && action.id === "$pescar") recordClickSend(getClickSendEnabled() ? "shortcut-enabled" : "shortcut-disabled");
      if (fromQuick && action.id === "$pescar" && clickSendPending) return;
      insertCommand(action.command);
      if (fromQuick && action.id === "$pescar" && action.command === "$pescar" && getClickSendEnabled() && getFishingUiState().mode === "available") sendFishingFromClick();
    }
  }

  function css() {
    return `
      .pescaskills-history{grid-column:1/-1;min-width:0;border:1px solid #6c3c22;padding:12px;background:rgba(244,223,173,.95);color:#3b2114}.pescaskills-history h3{margin:0 0 6px;font:700 14px/1.3 "Courier New",monospace}.pescaskills-history-note,.pescaskills-history-empty{font-size:11px;line-height:1.5;margin:0 0 10px}.pescaskills-history-list{list-style:none;padding:0;margin:0;display:grid;gap:8px}.pescaskills-history-row{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:5px 10px;padding:9px;border:1px solid rgba(108,60,34,.35);background:rgba(255,243,209,.65);font-size:11px}.pescaskills-history-row strong{min-width:0;overflow-wrap:anywhere}.pescaskills-history-status{grid-column:1/-1;font-size:10px;opacity:.85}.pescaskills-history-row time{font-variant-numeric:tabular-nums;white-space:nowrap}html[data-pescaskills-theme="skills"] .pescaskills-history{background:rgba(18,20,33,.96);border-color:#4d2a8f;color:#f5f0ff}html[data-pescaskills-theme="skills"] .pescaskills-history-row{background:#151329;border-color:#353450}html[data-pescaskills-theme="skills"] .pescaskills-history-note{color:#bfb6d3}
      .twish-fishing-countdown{position:absolute;bottom:0;left:0;right:0;text-align:center;font:700 9px/12px monospace;background:#171522;color:#fff;border-radius:2px;pointer-events:none}
      #${ROOT_ID}{position:relative;width:100%;box-sizing:border-box;margin:0 0 7px;font-family:"Courier New",monospace;z-index:50}
      #${ROOT_ID} *{box-sizing:border-box}
      .twish-quick{display:grid;grid-template-columns:repeat(7,34px);justify-content:space-between;gap:4px;align-items:center;width:100%;padding:0 2px}
      .twish-px-btn{width:34px;height:34px;min-width:34px;padding:0;border:2px solid #2b170d;border-radius:2px;background:#a95f2d;box-shadow:inset 0 0 0 2px #d59a49,3px 3px 0 #1c100a;color:#fff0bd;font:700 16px/1 "Courier New",monospace;cursor:pointer;position:relative;display:flex;align-items:center;justify-content:center;text-align:center}
      .twish-px-btn>span:first-child{display:flex;width:100%;height:100%;align-items:center;justify-content:center;line-height:1;text-align:center}
      .twish-px-btn:hover,.twish-px-btn[data-active="true"]{background:#c87a38;transform:translate(-1px,-1px);box-shadow:inset 0 0 0 2px #efbd62,4px 4px 0 #1c100a}
      .twish-px-btn[draggable="true"]{user-select:none}.twish-px-btn.twish-dragging{opacity:.45!important}.twish-drop-target{outline:2px dashed currentColor;outline-offset:2px}.twish-dragging .twish-tip{display:none!important}.twish-px-btn:active{transform:translate(2px,2px);box-shadow:inset 0 0 0 2px #efbd62,1px 1px 0 #1c100a}
      .twish-px-btn[data-fishing-status="cooldown"]{opacity:1;background:#6f5139;color:#cbb891;border-color:#3a281c;box-shadow:inset 0 0 0 2px #8c6a49,3px 3px 0 #1c100a}
      .twish-px-btn[data-fishing-status="available"]{box-shadow:inset 0 0 0 2px #ffe59a,0 0 10px rgba(255,213,90,.72),3px 3px 0 #1c100a}
      .twish-px-btn[data-event-active="true"]{background:#c87a38;box-shadow:inset 0 0 0 2px #ffe59a,0 0 12px rgba(255,213,90,.8),3px 3px 0 #1c100a}
      .twish-event-host{display:none;width:100%;box-sizing:border-box;margin:0 0 6px}.twish-event-host[data-active="true"]{display:block}
      .twish-event-active[data-has-sale="true"]{grid-template-columns:minmax(0,1fr) auto auto}.twish-event-sell{justify-self:end;border:1px solid currentColor;background:transparent;color:inherit;padding:5px 7px;font:700 10px/1.2 "Courier New",monospace;white-space:nowrap;cursor:pointer}.twish-event-sell:hover{background:rgba(128,128,128,.2)}.twish-event-sell:focus-visible{outline:2px solid currentColor;outline-offset:2px}
      .twish-event-active[data-has-health="true"]{position:relative;padding-top:18px}.twish-event-health{position:absolute;top:0;left:0;right:0;height:14px;background:#30121a;overflow:hidden;box-shadow:0 1px 0 rgba(0,0,0,.5)}.twish-event-health-fill{position:absolute;top:0;right:0;display:block;height:100%;background:linear-gradient(90deg,#b91635,#ff354b)}.twish-event-health-text{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#fff;font:700 10px/14px monospace;text-shadow:0 1px 2px #000;pointer-events:none}
      .twish-event-active{grid-column:1/-1;display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;height:40px;gap:8px;padding:6px 10px;border:2px solid #8b5528;background:#f3d89d;box-shadow:inset 0 0 0 2px #fff0c9,3px 3px 0 #72553b;color:#3b2114}.twish-event-active strong{min-width:0;font-size:12px;line-height:1.2;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.twish-event-time{font-size:12px;line-height:1.2;font-weight:900;justify-self:end;white-space:nowrap}.twish-event-active[data-has-progress="true"]{height:50px;row-gap:3px;grid-template-rows:auto auto}.twish-event-active[data-has-progress="true"] .twish-event-time{grid-column:2;grid-row:1/3;align-self:center}.twish-event-progress{grid-column:1;grid-row:2;font-size:10px;font-weight:700;line-height:1.1;opacity:.9}
      .twish-card[data-fishing-status="cooldown"]{opacity:.55;filter:saturate(.25);cursor:not-allowed}.twish-card[data-fishing-status="available"]{filter:none}.twish-card[data-event-active="true"]{filter:none;opacity:1;box-shadow:inset 0 0 0 2px #fff0c9,0 0 10px rgba(255,213,90,.72)}
      .twish-smart{grid-column:1/-1;display:flex;flex-direction:column;gap:10px;min-width:0}.twish-smart-head{display:flex;align-items:center;gap:10px;padding-bottom:9px;border-bottom:1px solid rgba(108,60,34,.3)}.twish-smart-back{flex:0 0 auto;border:1px solid #6c3c22;background:#d2bd92;color:#3a210f;padding:7px 9px;font:800 10px "Courier New",monospace;cursor:pointer}.twish-smart-back:hover{background:#ffe9b6}.twish-smart-heading{min-width:0}.twish-smart-title{font-size:14px;font-weight:900;line-height:1.15}.twish-smart-input{width:100%;height:36px;padding:0 11px;border:1px solid #6c3c22;background:#fff3d1;color:#3a210f;font:700 11px "Courier New",monospace;outline:none}.twish-smart-results{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;align-content:start}.twish-smart-item{min-width:0;display:grid;grid-template-columns:1fr auto;gap:6px 8px;padding:10px;border:1px solid #6c3c22;background:#f4dfad;color:#3b2114;box-shadow:2px 2px 0 rgba(114,85,59,.55)}.twish-smart-item-main{min-width:0}.twish-smart-name{display:block;font-size:11px;font-weight:900;line-height:1.25}.twish-smart-meta{display:block;grid-column:1/-1;font-size:9px;line-height:1.35;color:#765038}.twish-smart-badge{align-self:start;min-height:17px;padding:3px 5px;border:1px solid #8b5528;background:#d69a43;color:#3b2114;font-size:8px;font-weight:900;white-space:nowrap}.twish-smart-badge:empty{display:none}.twish-smart-actions{grid-column:1/-1;display:flex;align-items:center;gap:6px;margin-top:3px;padding-top:8px;border-top:1px solid rgba(108,60,34,.24)}.twish-smart-qty-label{margin-right:auto;font-size:9px;font-weight:800;opacity:.72}.twish-smart-step{width:26px;height:26px;padding:0;border:1px solid #6c3c22;background:#d2bd92;color:#3a210f;font:900 14px/1 "Courier New",monospace;cursor:pointer}.twish-smart-qty-input{width:44px;height:26px;padding:0 4px;border:1px solid #6c3c22;background:#fff3d1;color:#3a210f;text-align:center;font:800 10px "Courier New",monospace}.twish-smart-go{height:27px;padding:0 9px;border:1px solid #542d19;background:#a95f2d;color:#fff0bd;font:900 9px "Courier New",monospace;cursor:pointer}.twish-smart-go:hover{background:#c87a38}.twish-smart-title-action{grid-column:1/-1;justify-self:end;margin-top:3px}.twish-smart-manual{align-self:center;margin-top:2px;padding:7px 12px;border:1px solid #8b6747;background:transparent;color:#594735;font:800 9px "Courier New",monospace;cursor:pointer}.twish-smart-empty{grid-column:1/-1;padding:18px;border:1px dashed rgba(108,60,34,.45);text-align:center;font-size:10px;opacity:.75}@media(max-width:700px){.twish-smart-results{grid-template-columns:1fr}}
      .twish-user-search{grid-column:1/-1;display:flex;flex-direction:column;gap:8px;padding:4px}.twish-user-search-title{font-size:13px;font-weight:900}.twish-user-search-sub{font-size:9px;opacity:.75}.twish-user-search-input{width:100%;padding:9px;border:2px solid #6c3c22;background:#fff3d1;color:#3a210f;font:700 11px "Courier New",monospace;outline:none}.twish-user-results{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;max-height:300px;overflow:auto}.twish-user-result,.twish-user-manual{border:2px solid #6c3c22;background:#d2bd92;color:#3a210f;padding:8px;text-align:left;font:700 10px "Courier New",monospace;cursor:pointer}.twish-user-result:hover,.twish-user-manual:hover{background:#ffe9b6}.twish-user-empty{grid-column:1/-1;padding:12px;font-size:10px;opacity:.7;text-align:center}.twish-user-manual{text-align:center;margin-top:2px}
      .twish-tip{visibility:hidden;opacity:0;pointer-events:none;position:absolute;bottom:43px;left:50%;transform:translateX(-50%);white-space:nowrap;background:#4a2a18;border:2px solid #2a160c;box-shadow:2px 2px 0 #160c07;padding:5px 7px;color:#fff0bd;font:700 10px/1.2 "Courier New",monospace;transition:opacity .08s}
      .twish-px-btn:hover .twish-tip{visibility:visible;opacity:1}
      .twish-menu-btn{margin-left:0}
      .twish-quick-empty{width:34px;height:34px;display:block;border:2px dashed rgba(213,154,73,.42);background:rgba(90,50,30,.18);box-sizing:border-box}
      #${PANEL_ID}{position:fixed;left:50%;top:50%;right:auto;bottom:auto;width:min(600px,calc(100vw - 32px));height:min(650px,calc(100vh - 48px));max-width:none;max-height:none;transform:translate(-50%,-50%);display:none;flex-direction:column;border:3px solid #2a160c;background:#e7c98c;box-shadow:inset 0 0 0 2px #8c4e28,5px 5px 0 rgba(0,0,0,.5);overflow:hidden;color:#3a2114;z-index:2147483646}
      #${PANEL_ID}[data-open="true"]{display:flex}
      .twish-header{height:46px;display:flex;align-items:center;padding:0 10px;background:repeating-linear-gradient(0deg,#7d4426 0,#7d4426 8px,#884b29 8px,#884b29 16px);border-bottom:3px solid #2a160c;color:#fff0bd;text-shadow:2px 2px 0 #351b0f;font-weight:900;letter-spacing:.7px}
      .twish-header-title{font-size:14px;white-space:nowrap;display:flex;align-items:center;flex-shrink:0}.pescaskills-logo{display:block;width:40px;height:40px;max-width:none;object-fit:contain}.twish-header-sub{font-size:9px;opacity:.8;margin-left:7px;white-space:nowrap}
      .twish-shortcut-count{font-size:9px;margin-left:10px;color:#ffe6a6;white-space:nowrap;text-shadow:1px 1px 0 #351b0f}
      .twish-close{margin-left:auto;background:#a64d2d;color:#fff0bd;border:2px solid #2a160c;width:25px;height:25px;min-width:25px;padding:0;font-weight:900;font-size:14px;line-height:1;cursor:pointer;display:flex;align-items:center;justify-content:center;text-align:center}
      .twish-tabs{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:4px;padding:6px;background:#5a321e;border-bottom:3px solid #2a160c;overflow:visible}
      .twish-tab{min-width:0;height:29px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;border:2px solid #2a160c;background:#9c592d;color:#ffe6a6;padding:4px 3px;font:700 9px/1 "Courier New",monospace;cursor:pointer;box-shadow:inset 0 0 0 1px #d99a4e;text-align:center;display:flex;align-items:center;justify-content:center}
      .twish-tab[data-active="true"]{background:#d09a4d;color:#2d190f}
      
      .twish-list{padding:10px;overflow-y:auto;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;flex:1;min-height:0;align-content:start;background-color:#e7c98c;background-image:linear-gradient(rgba(239,217,168,.72),rgba(226,193,132,.72)),url("${chrome.runtime.getURL("assets/pescaskills-background-classic.png")}");background-size:100% 100%,contain;background-position:center;background-repeat:no-repeat;background-attachment:scroll}
      .twish-card{width:100%;min-width:0;display:grid;grid-template-columns:31px 1fr auto 27px;align-items:center;gap:7px;text-align:left;border:2px solid #6c3c22;background:#d2bd92;color:#594735;padding:6px;cursor:pointer;box-shadow:inset 0 0 0 1px #e4d3ae,2px 2px 0 #72553b;font-family:"Courier New",monospace;filter:saturate(.42);opacity:.72;transition:filter .1s,opacity .1s,background .1s,box-shadow .1s}
      .twish-card[data-quick-selected="true"]{background:#f4dfad;color:#3b2114;filter:none;opacity:1;border-color:#6c3c22;box-shadow:inset 0 0 0 2px #fff0c9,0 0 0 2px #d69a43,3px 3px 0 #6f4326}
      .twish-card[data-quick-selected="true"] .twish-card-icon{background:#b96d32;box-shadow:inset 0 0 0 1px #efbd62}
      .twish-card:hover{background:#ffe9b6;transform:translate(-1px,-1px);box-shadow:inset 0 0 0 1px #fff6dc,3px 3px 0 #8a5a31}
      .twish-card-icon{width:29px;height:29px;min-width:29px;min-height:29px;display:flex;align-items:center;justify-content:center;overflow:hidden;background:#9e5c31;border:2px solid #542d19;color:#fff;font-size:14px;line-height:1;font-family:"Segoe UI Emoji","Arial",sans-serif}
      .twish-card-main{min-width:0}.twish-card-name{display:block;font-weight:900;font-size:11px}.twish-card-desc{display:block;margin-top:2px;font-size:9px;line-height:1.2;color:#765038;white-space:normal}
      .twish-card-command{max-width:105px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;padding:3px 4px;background:#5a321e;color:#ffe6a6;border:1px solid #2a160c;font-size:9px}
      .twish-favorite{width:25px;height:25px;padding:0;display:flex;align-items:center;justify-content:center;border:2px solid #6c3c22;background:#8b6747;color:#d9c39a;font-size:13px;line-height:1;cursor:pointer;filter:none}
      .twish-favorite:hover{background:#a77949;color:#fff0bd}
      .twish-favorite[data-selected="true"]{background:#d69a43;color:#fff4b8;border-color:#542d19;box-shadow:inset 0 0 0 1px #f6c96d}
      .twish-settings{grid-column:1/-1;display:flex;flex-direction:column;gap:10px;padding:4px}
      .twish-settings-title{font-size:13px;font-weight:900;color:#3a210f}.twish-theme-select{display:block;width:100%;min-height:38px}.twish-auto-row{display:flex;align-items:center;gap:12px}.twish-auto-row .twish-sound-button{width:100px;min-height:34px;justify-content:center;align-items:center;text-transform:uppercase;flex-shrink:0}.twish-auto-description{font-size:11px;line-height:1.4}html[data-pescaskills-theme="skills"] .twish-theme-select{color-scheme:dark}html[data-pescaskills-theme="classic"] .twish-theme-select{color-scheme:light}
      .twish-sound-section{display:flex;flex-direction:column;gap:8px;margin-top:6px}.twish-sound-row{display:grid;grid-template-columns:100px 110px minmax(70px,1fr) 48px;gap:10px;align-items:center}.twish-sound-row .twish-sound-button{align-items:center;justify-content:center;text-align:center;min-height:34px;padding:7px 8px;text-transform:uppercase;white-space:nowrap}.twish-sound-button:disabled{opacity:.45;cursor:default}.twish-sound-slider{width:100%;min-width:0;margin:0;cursor:pointer;accent-color:#a95f2d}.twish-sound-value{font:700 11px "Courier New",monospace;white-space:nowrap;text-align:right}html[data-pescaskills-theme="skills"] .twish-sound-slider{accent-color:#b35cff}@media(max-width:430px){.twish-sound-row{grid-template-columns:90px 100px minmax(40px,1fr) 40px;gap:5px}}
      .twish-volume-control{display:flex;flex-direction:column;gap:8px;font-size:11px;font-weight:700}.twish-volume-control input{width:100%;min-width:0;cursor:pointer;accent-color:#a95f2d}.twish-volume-limits{display:flex;justify-content:space-between;font-size:9px;opacity:.8}html[data-pescaskills-theme="skills"] .twish-volume-control input{accent-color:#b35cff}.twish-theme-options{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
      .twish-theme-option{display:flex;align-items:flex-start;gap:9px;text-align:left;border:2px solid #2a160c;background:#f0cf86;color:#3a210f;padding:10px;cursor:pointer;font:700 10px/1.35 "Courier New",monospace;box-shadow:inset 0 0 0 1px #d99a4e}
      .twish-theme-option[data-selected="true"]{background:#d09a4d;box-shadow:inset 0 0 0 1px #ffe0a0}
      .twish-theme-radio{font-size:14px;line-height:1}.twish-theme-copy{display:flex;flex-direction:column;gap:3px}.twish-theme-name{font-size:11px}.twish-theme-desc{font-size:9px;font-weight:400;opacity:.78}
      @media(max-width:700px){#${PANEL_ID}{width:min(94vw,600px);height:min(82vh,650px)}.twish-list{grid-template-columns:1fr}.twish-tabs{grid-template-columns:repeat(3,minmax(0,1fr))}} @media(max-width:340px){.twish-px-btn{width:31px;height:31px;min-width:31px}.twish-quick{grid-template-columns:repeat(7,31px);gap:2px}.twish-quick-empty{width:31px;height:31px}.twish-tabs{grid-template-columns:repeat(2,minmax(0,1fr))}.twish-card{grid-template-columns:29px 1fr}.twish-card-command{display:none}}
    `;
  }

  function makeQuickButton(item) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "twish-px-btn";
    b.draggable = true;
    let suppressClick = false;
    b.addEventListener("pointerdown", () => { suppressClick = false; });
    b.addEventListener("dragstart", event => {
      draggedQuickId = item.id;
      suppressClick = true;
      event.dataTransfer.effectAllowed = "move";
      event.dataTransfer.setData("text/plain", item.id);
      b.classList.add("twish-dragging");
    });
    b.addEventListener("dragend", () => {
      draggedQuickId = null;
      b.classList.remove("twish-dragging");
      document.querySelectorAll(`#${ROOT_ID} .twish-drop-target`).forEach(target => target.classList.remove("twish-drop-target"));
    });
    addQuickDropTarget(b, item.id);
    b.setAttribute("aria-label", item.label);
    const tip = item.type ? item.label : item.command;
    b.innerHTML = `<span aria-hidden="true">${item.icon}</span><span class="twish-tip">${tip}</span>`;
    if (item.id === "$pescar") {
      b.dataset.fishingButton = "true";
      applyFishingStatusToButton(b);
    }
    if (item.id === "$evento") {
      b.dataset.eventButton = "true";
      applyEventStatusToButton(b);
    }
    b.addEventListener("click", () => {
      if (suppressClick) return;
      runAction(item, true);
    });
    return b;
  }

  function collectChatUsers(query = "") {
    const selectors = [
      '[data-a-target="chat-message-username"]',
      '.chat-author__display-name',
      '[data-test-selector="message-username"]'
    ];
    const names = new Set();
    selectors.forEach(selector => {
      document.querySelectorAll(selector).forEach(el => {
        const name = (el.getAttribute("data-a-user") || el.textContent || "").trim().replace(/^@/, "");
        if (name && name.length <= 40) names.add(name);
      });
    });
    const term = query.trim().toLocaleLowerCase();
    return [...names].filter(name => !term || name.toLocaleLowerCase().includes(term)).sort((a,b) => a.localeCompare(b)).slice(0, 30);
  }

  function openUserPicker(panel, command) {
    const list = panel.querySelector(".twish-list");
    list.replaceChildren();
    const wrap = document.createElement("div");
    wrap.className = "twish-user-search";
    wrap.innerHTML = `
      <div class="twish-user-search-title">Escolher usuário</div>
      <div class="twish-user-search-sub">Busque entre os usuários visíveis no chat da Twitch.</div>
      <input class="twish-user-search-input" type="search" autocomplete="off" placeholder="Buscar usuário..." aria-label="Buscar usuário no chat">
      <div class="twish-user-results"></div>
      <button type="button" class="twish-user-manual">Digitar manualmente</button>`;
    const input = wrap.querySelector(".twish-user-search-input");
    const results = wrap.querySelector(".twish-user-results");
    const renderResults = () => {
      const users = collectChatUsers(input.value);
      results.replaceChildren();
      if (!users.length) {
        const empty = document.createElement("div");
        empty.className = "twish-user-empty";
        empty.textContent = input.value ? "Nenhum usuário encontrado no chat atual." : "Nenhum usuário identificado no chat ainda.";
        results.appendChild(empty);
        return;
      }
      users.forEach(name => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "twish-user-result";
        button.textContent = name;
        button.addEventListener("click", () => {
          insertCommand(`${command}${name}`);
          togglePanel(false);
        });
        results.appendChild(button);
      });
    };
    input.addEventListener("input", renderResults);
    wrap.querySelector(".twish-user-manual").addEventListener("click", () => {
      insertCommand(command);
      togglePanel(false);
    });
    list.appendChild(wrap);
    renderResults();
    input.focus();
  }

  function smartConfig(command) {
    const core = globalThis.PescaSkillsSmartCore;
    const required = command === "$isca " ? ["me","shop"] : command === "$vender " ? ["me","inventory"] : command === "$titulo " ? ["me","titles"] : ["shop"];
    const d = globalThis.PescaSkillsStatusCore?.getSmartData(smartDataState, required);
    if (!d) return null;
    if (!core) return null;
    if (command === "$isca ") return { kind:"bait", title:"Equipar isca", sub:"Somente iscas que você possui.", options:core.buildBaitOptions(d.me,d.shop), manual:"$isca " };
    if (command === "$vender ") return { kind:"sell", title:"Vender peixe", sub:"Somente peixes do seu inventário.", options:core.buildSellOptions(d.inventory), manual:"$vender " };
    if (command === "$titulo ") return { kind:"title", title:"Escolher título", sub:"Somente títulos desbloqueados.", options:core.buildTitleOptions(d.me,d.titles), manual:"$titulo " };
    if (command === "$comprar ") return { kind:"buy", title:"Comprar item", sub:"Catálogo atual da loja Twish.", options:core.buildShopOptions(d.shop), manual:"$comprar " };
    return null;
  }

  function getPortBuyerOrders(event) {
    const parse = PescaSkillsStatusCore.parsePortBuyerAnnouncement;
    const description = parse(event.description);
    if (description) return description;

    const rows = document.querySelectorAll('[data-a-target="chat-line-message"], [data-test-selector="chat-line-message"], .chat-line__message');
    for (const row of Array.from(rows).reverse()) {
      const author = row.querySelector('[data-a-target="chat-message-username"], .chat-author__display-name');
      const login = (author?.getAttribute("data-a-user") || author?.textContent || "").trim().toLowerCase();
      if (login !== "twishgamebot") continue;
      const body = row.querySelector('[data-a-target="chat-line-message-body"], [data-test-selector="chat-line-message-body"]');
      const text = body?.textContent || Array.from(row.querySelectorAll(".text-fragment"), fragment => fragment.textContent).join("");
      const orders = parse(text);
      if (!orders) continue;
      const elapsed = row.querySelector("time")?.dateTime;
      if (elapsed && Date.parse(elapsed) < eventStatusState.endsAt - 11 * 60 * 1000) break;
      if (event.buyerSpecies?.length && (orders.species.length !== event.buyerSpecies.length || !orders.species.every(id => event.buyerSpecies.includes(id)))) break;
      return orders;
    }
    return event.buyerSpecies?.length ? {species: event.buyerSpecies, limit: 1} : null;
  }

  function portBuyerOptions() {
    const event = getEventUiState();
    if (!event.active || (!event.buyerSpecies && event.name !== "Comprador do Porto")) return null;
    const orders = getPortBuyerOrders(event);
    if (!orders) return null;
    const data = PescaSkillsStatusCore.getSmartData(smartDataState, ["me", "inventory"]);
    if (!data?.me?.login || !Array.isArray(data.inventory?.fish)) return null;
    return PescaSkillsSmartCore.buildPortBuyerOptions(data.inventory, orders.species, data.me.login, orders.limit);
  }

  function openPortBuyerPicker(panel) {
    const list = panel.querySelector(".twish-list");
    const picker = document.createElement("div");
    picker.className = "twish-smart";
    picker.innerHTML = `<div class="twish-smart-head"><button class="twish-smart-back" type="button">← Voltar</button><div class="twish-smart-heading"><div class="twish-smart-title">Peixes procurados</div></div></div><div class="twish-smart-results"></div>`;
    picker.querySelector(".twish-smart-back").onclick = () => renderGroup(panel, panel.dataset.activeGroup || "eventos");
    const results = picker.querySelector(".twish-smart-results");
    let lastSignature;
    picker.refreshPortBuyer = () => {
      const options = portBuyerOptions();
      const event = getEventUiState();
      const message = !event.active || (!event.buyerSpecies && event.name !== "Comprador do Porto")
        ? "O Comprador do Porto encerrou."
        : !options ? "Aguardando os pedidos e o inventário do Twish."
        : options.length === 0 ? "Nenhuma captura própria disponível para os pedidos atuais."
        : "O Twish confirma se ainda há bônus na hora da venda.";
      const signature = JSON.stringify([message, options]);
      if (signature === lastSignature) return;
      lastSignature = signature;
      const note = document.createElement("div");
      note.className = "twish-smart-empty";
      note.textContent = message;
      results.replaceChildren(note);
      for (const fish of options || []) {
        const card = document.createElement("div");
        card.className = "twish-smart-item";
        card.innerHTML = '<div class="twish-smart-item-main"><span class="twish-smart-name"></span></div><div class="twish-smart-actions"><label class="twish-smart-qty-label">Quantidade <input class="twish-smart-qty-input" type="number" min="1" step="1" value="1"></label><button type="button" class="twish-smart-go">Preparar venda</button></div>';
        card.querySelector(".twish-smart-name").textContent = `${fish.emoji || ""} ${fish.name}`.trim();
        const stock = document.createElement("span");
        stock.className = "twish-smart-meta";
        stock.textContent = fish.owned > 0 ? `Você tem ${fish.owned}` : "Você não tem nenhum";
        card.querySelector(".twish-smart-item-main").appendChild(stock);
        if (fish.count === 0) {
          card.querySelector(".twish-smart-actions").remove();
          if (fish.owned > 0) {
            const unavailable = document.createElement("span");
            unavailable.className = "twish-smart-meta";
            unavailable.textContent = "Nenhum exemplar disponível para esta venda.";
            card.appendChild(unavailable);
          }
          results.appendChild(card);
          continue;
        }
        const quantity = card.querySelector("input");
        quantity.max = String(fish.count);
        card.querySelector("button").onclick = () => {
          const current = portBuyerOptions()?.find(item => item.id === fish.id);
          if (!current || current.count < 1) { picker.refreshPortBuyer(); return; }
          const count = Math.min(current.count, Math.max(1, Math.floor(Number(quantity.value) || 1)));
          insertCommand(PescaSkillsSmartCore.buildCommand("sell", current.id, count));
          togglePanel(false);
        };
        results.appendChild(card);
      }
    };
    list.replaceChildren(picker);
    picker.refreshPortBuyer();
    picker.querySelector(".twish-smart-back").focus();
  }

  function openSmartPicker(panel, command) {
    const list = panel.querySelector(".twish-list"); list.replaceChildren();
    let cfg = smartConfig(command); const wrap = document.createElement("div"); wrap.className="twish-smart";
    if (!cfg || !smartDataState?.data) {
      wrap.refreshSmart = () => { if (smartConfig(command)) openSmartPicker(panel,command); };
      wrap.innerHTML=`<div class="twish-smart-head"><button class="twish-smart-back" type="button">← Voltar</button><div class="twish-smart-heading"><div class="twish-smart-title">Aguardando sincronização com o Twish</div></div></div><div class="twish-smart-empty">Abra o Twish do CasalSkills e confira se está conectado. A extensão aguarda dados recentes. Você ainda pode digitar o comando manualmente.</div><button type="button" class="twish-smart-manual">DIGITAR MANUALMENTE</button>`;
      wrap.querySelector(".twish-smart-back").onclick=()=>renderGroup(panel,panel.dataset.activeGroup||"pesca"); wrap.querySelector(".twish-smart-manual").onclick=()=>{insertCommand(command);togglePanel(false)}; list.appendChild(wrap); return;
    }
    const actionLabel=cfg.kind==="bait"?"USAR":cfg.kind==="sell"?"VENDER":cfg.kind==="buy"?"COMPRAR":"EQUIPAR";
    wrap.innerHTML=`<div class="twish-smart-head"><button class="twish-smart-back" type="button">← Voltar</button><div class="twish-smart-heading"><div class="twish-smart-title">${cfg.title}</div></div></div><input class="twish-smart-input" type="search" placeholder="Buscar..." aria-label="Buscar opção"><div class="twish-smart-results"></div><button type="button" class="twish-smart-manual">DIGITAR MANUALMENTE</button>`;
    const input=wrap.querySelector(".twish-smart-input"), results=wrap.querySelector(".twish-smart-results");
    let displayedSignature = JSON.stringify(cfg.options);
    const render=()=>{cfg=smartConfig(command);if(!cfg){openSmartPicker(panel,command);return;}const q=input.value.trim().toLocaleLowerCase();const opts=cfg.options.filter(o=>`${o.name||o.id} ${o.id} ${o.description||""}`.toLocaleLowerCase().includes(q));results.replaceChildren();
      if(!opts.length){const e=document.createElement("div");e.className="twish-smart-empty";e.textContent="Nenhuma opção encontrada.";results.appendChild(e);return;}
      opts.forEach(o=>{const card=document.createElement("div");card.className="twish-smart-item";const qtyMax=cfg.kind==="bait"?o.owned:cfg.kind==="sell"?o.count:null;let meta="";
        if(cfg.kind==="bait")meta=`${o.owned} disponíveis${o.description?` • ${o.description}`:""}`;
        if(cfg.kind==="sell")meta=`${o.count} no inventário • Valor total atual: ${o.totalValue} twishcoins`;
        if(cfg.kind==="buy")meta=`${o.description||o.category||"Item da loja"} • ${o.discounted_cost??o.cost} twishcoins`;
        if(cfg.kind==="title")meta=Number(o.xp_bonus_percent||0)>0?`Bônus de XP: +${o.xp_bonus_percent}%`:"Título desbloqueado";
        card.innerHTML=`<div class="twish-smart-item-main"><span class="twish-smart-name">${o.emoji||""} ${o.name||o.id}</span></div><span class="twish-smart-badge">${o.equipped?"EQUIPADO":""}</span><span class="twish-smart-meta">${meta}</span>`;
        if(cfg.kind==="title"){if(!o.equipped){const b=document.createElement("button");b.type="button";b.className="twish-smart-go twish-smart-title-action";b.textContent=actionLabel;b.onclick=()=>{if(!smartConfig(command)){openSmartPicker(panel,command);return;}insertCommand(PescaSkillsSmartCore.buildCommand("title",o.id));togglePanel(false)};card.appendChild(b);}}
        else {const row=document.createElement("div");row.className="twish-smart-actions";row.innerHTML=`<span class="twish-smart-qty-label">Quantidade</span><button type="button" class="twish-smart-step" data-delta="-1">−</button><input class="twish-smart-qty-input" type="number" min="1" ${qtyMax?`max="${qtyMax}"`:""} value="1"><button type="button" class="twish-smart-step" data-delta="1">+</button><button type="button" class="twish-smart-go">${actionLabel}</button>`;const n=row.querySelector("input");const clamp=()=>{let v=Math.max(1,Math.floor(Number(n.value)||1));if(qtyMax)v=Math.min(v,qtyMax);n.value=String(v);return v;};row.querySelectorAll(".twish-smart-step").forEach(b=>b.onclick=()=>{n.value=String(clamp()+Number(b.dataset.delta));clamp()});n.addEventListener("change",clamp);row.querySelector(".twish-smart-go").onclick=()=>{const latest=smartConfig(command);const item=latest?.options.find(item=>item.id===o.id);if(!item){openSmartPicker(panel,command);return;}const available=latest.kind==="bait"?item.owned:latest.kind==="sell"?item.count:null;const qty=available==null?clamp():Math.min(clamp(),available);if(qty<1){openSmartPicker(panel,command);return;}insertCommand(PescaSkillsSmartCore.buildCommand(latest.kind,o.id,qty));togglePanel(false)};card.appendChild(row);}results.appendChild(card);});};
    wrap.refreshSmart=()=>{const latest=smartConfig(command);if(!latest){openSmartPicker(panel,command);return;}const signature=JSON.stringify(latest.options);if(signature!==displayedSignature){displayedSignature=signature;render();}};
    input.addEventListener("input",render);wrap.querySelector(".twish-smart-back").onclick=()=>renderGroup(panel,panel.dataset.activeGroup||"pesca");wrap.querySelector(".twish-smart-manual").onclick=()=>{insertCommand(command);togglePanel(false)};list.appendChild(wrap);render();input.focus();
  }

  function renderSettings(panel) {
    const list = panel.querySelector(".twish-list");
    list.replaceChildren();
    const currentTheme = window.PescaSkillsTheme?.getTheme?.() || "skills";
    const clickSendEnabled = getClickSendEnabled();
    const soundGroups = [["fishingAlert", "Aviso de Pesca"], ["eventAlert", "Aviso de Evento"]];
    const soundControls = soundGroups.map(([group, label]) => {
      const pref = window.PescaSkillsSound.getSettings(group);
      return `<section class="twish-sound-section" aria-label="${label}"><div class="twish-settings-title">${label}</div><div class="twish-sound-row"><button type="button" class="twish-theme-option twish-sound-button" data-sound-group="${group}" role="switch" aria-checked="${pref.enabled}" aria-label="${label}: ${pref.enabled ? "Ligado" : "Desligado"}" data-selected="${pref.enabled}">${pref.enabled ? "Ligado" : "Desligado"}</button><button type="button" class="twish-theme-option twish-sound-button" data-test-sound="${group}" aria-label="Testar som: ${label}" ${!pref.enabled || !pref.volume ? "disabled" : ""}>Testar som</button><input class="twish-sound-slider" type="range" min="1" max="10" step="1" value="${pref.volume}" data-volume-group="${group}" aria-label="Volume: ${label}"><span class="twish-sound-value"><output data-volume-value="${group}">${pref.volume}</output>/10</span></div></section>`;
    }).join("");
    const notificationControls = [["fishing", "Notificação de pesca disponível"], ["event", "Notificação de eventos"]].map(([group, label]) => {
      const enabled = window.PescaSkillsNotifications?.get(group) === true;
      return `<section class="twish-sound-section"><div class="twish-settings-title">${label}</div><div class="twish-auto-row"><button type="button" class="twish-theme-option twish-sound-button" data-notification-group="${group}" role="switch" aria-label="${label}" aria-checked="${enabled}" data-selected="${enabled}">${enabled ? "Ligado" : "Desligado"}</button><span class="twish-auto-description">${group === "fishing" ? "Aviso no computador quando a pesca ficar disponível." : "Aviso no computador quando um evento começar."}</span></div></section>`;
    }).join("");
    const wrap = document.createElement("div");
    wrap.className = "twish-settings";
    wrap.innerHTML = `
      <div class="twish-settings-title">Tema da extensão</div>
      <select class="twish-theme-option twish-theme-select" data-theme-select aria-label="Tema da extensão">
        <option value="skills" ${currentTheme === "skills" ? "selected" : ""}>Tema Skills</option>
        <option value="classic" ${currentTheme === "classic" ? "selected" : ""}>Tema Clássico</option>
      </select>
      <div class="twish-settings-title">Arremesso automático</div>
      <div class="twish-auto-row"><button type="button" class="twish-theme-option twish-sound-button" data-click-send role="switch" aria-label="Arremesso automático" aria-checked="${clickSendEnabled}" data-selected="${clickSendEnabled}">${clickSendEnabled ? "Ligado" : "Desligado"}</button>
        <span class="twish-auto-description">${clickSendEnabled ? "Um clique no atalho rápido envia $pescar." : "O atalho preenche o chat para você apertar Enter."}</span>
      </div>
      ${soundControls}
      ${notificationControls}`;
    wrap.querySelectorAll("[data-notification-group]").forEach(button => button.addEventListener("click", async () => {
      button.disabled = true;
      try {
        await window.PescaSkillsNotifications.toggle(button.dataset.notificationGroup);
        renderSettings(panel);
      } catch (error) {
        button.disabled = false;
        console.warn("PescaSkills: não foi possível salvar a preferência de notificações.", error);
      }
    }));
    wrap.querySelector("[data-theme-select]").addEventListener("change", event => {
      if (window.PescaSkillsTheme) window.PescaSkillsTheme.setTheme(event.target.value);
      renderSettings(panel);
    });
    wrap.querySelector("[data-click-send]").addEventListener("click", () => {
      setClickSendEnabled(!clickSendEnabled);
      renderSettings(panel);
    });
    wrap.querySelectorAll("[data-sound-group]").forEach(button => button.addEventListener("click", () => {
      const group = button.dataset.soundGroup;
      window.PescaSkillsSound.update(group, {enabled: !window.PescaSkillsSound.getSettings(group).enabled});
      renderSettings(panel);
    }));
    wrap.querySelectorAll("[data-volume-group]").forEach(slider => slider.addEventListener("input", () => {
      const group = slider.dataset.volumeGroup;
      window.PescaSkillsSound.update(group, {volume: slider.value});
      wrap.querySelector(`[data-volume-value="${group}"]`).textContent = String(window.PescaSkillsSound.getSettings(group).volume);
      const pref = window.PescaSkillsSound.getSettings(group);
      wrap.querySelector(`[data-test-sound="${group}"]`).disabled = !pref.enabled || !pref.volume;
    }));
    wrap.querySelectorAll("[data-test-sound]").forEach(button => button.addEventListener("click", () => {
      if (button.dataset.testSound === "fishingAlert") window.PescaSkillsSound.playFishingAlert();
      else window.PescaSkillsSound.playEventAlert();
    }));
    list.appendChild(wrap);
  }

  window.addEventListener("pescaskills-notification-settings", () => {
    const panel = document.getElementById(PANEL_ID);
    if (panel?.dataset.activeGroup === "ajustes") renderSettings(panel);
  });

  function renderEventHistory() {
    const host = document.querySelector(`#${PANEL_ID} .pescaskills-history`);
    const core = globalThis.PescaSkillsEventHistory;
    if (!host || !core) return;
    const view = core.view(eventHistoryState);
    const signature = JSON.stringify(view);
    if (host.dataset.signature === signature) return;
    host.dataset.signature = signature;
    host.replaceChildren();
    const title = document.createElement("h3"); title.textContent = "Histórico de Eventos";
    host.appendChild(title);
    if (!view.entries.length) {
      const empty = document.createElement("p"); empty.className = "pescaskills-history-empty"; empty.textContent = "Nenhum evento registrado hoje."; host.appendChild(empty); return;
    }
    const list = document.createElement("ul"); list.className = "pescaskills-history-list";
    const clock = new Intl.DateTimeFormat("pt-BR", {timeZone:"America/Sao_Paulo",hour:"2-digit",minute:"2-digit",hourCycle:"h23"});
    const labels = {active:"Em andamento",ended:"Encerrado",unconfirmed:"Sem confirmação recente"};
    for (const entry of view.entries) {
      const row = document.createElement("li"); row.className = "pescaskills-history-row";
      const name = document.createElement("strong"); name.textContent = entry.name;
      const time = document.createElement("time"); time.dateTime = new Date(entry.detectedAt).toISOString(); time.textContent = clock.format(new Date(entry.detectedAt)); time.title = "Horário de detecção (Brasília)";
      const status = document.createElement("span"); status.className = "pescaskills-history-status"; status.textContent = labels[entry.status] || labels.unconfirmed;
      row.append(name,time,status); list.appendChild(row);
    }
    host.appendChild(list);
  }

  function refreshProtectionTest() {
    const section = document.querySelector("#" + PANEL_ID + " [data-protection-test]");
    if (!section) return;
    const state = protectionState?.account === getFishingAccount() ? protectionState : null;
    const running = state?.running && Date.now() - state.updatedAt < 15000;
    section.querySelectorAll("button").forEach(button => { button.disabled = Boolean(running); });
    section.querySelector('[role="status"]').textContent = running
      ? `${state.action === "unprotect" ? "Desprotegendo" : "Protegendo"} espécies ${state.completed || 0}/${state.total}`
      : state?.message || "Na Tempestade, a proteção será removida ao confirmar o fim. O teste fora do evento aguarda a próxima Tempestade.";
  }

  function protectAllSpecies(action = "protect") {
    const account = getFishingAccount();
    protectionState = {account, action, running: Boolean(account), completed: 0, total: "…",
      message: account ? "Conectando ao Twish…" : "Abra o Twish conectado e recarregue a página.", updatedAt: Date.now()};
    refreshEventUi();
    refreshProtectionTest();
    if (!account) return;
    chrome.runtime.sendMessage({type: "pescaskills.protectAll", account, action}).then(result => {
      if (result?.error) throw new Error(result.error);
      if (!result) throw new Error("Recarregue a extensão e as páginas da Twitch e do Twish.");
    }).catch(error => {
      protectionState = {account, running: false, message: error.message, updatedAt: Date.now()};
      refreshEventUi();
      refreshProtectionTest();
    });
  }

  function renderGroup(panel, groupId) {
    const group = COMMAND_GROUPS.find(g => g.id === groupId) || COMMAND_GROUPS[0];
    panel.dataset.activeGroup = group.id;
    panel.querySelectorAll(".twish-tab").forEach(t => t.dataset.active = String(t.dataset.group === group.id));
    const list = panel.querySelector(".twish-list");
    list.replaceChildren();

    if (group.settings) {
      renderSettings(panel);
      return;
    }

    group.commands.forEach(([icon, name, command, desc, type]) => {
      const card = document.createElement("button");
      card.type = "button";
      card.className = "twish-card";
      const id = actionId(command, type, name);
      const selected = getQuickIds().includes(id);
      card.dataset.quickSelected = String(selected);
      if (id === "$pescar") card.dataset.fishingCard = "true";
      if (id === "$evento") card.dataset.eventCard = "true";
      const shown = ["inventory", "shop", "commands"].includes(type) ? "ABRIR ↗" : command;
      card.innerHTML = `<span class="twish-card-icon">${icon}</span><span class="twish-card-main"><span class="twish-card-name">${name}</span><span class="twish-card-desc">${desc}</span></span><span class="twish-card-command">${shown}</span><span class="twish-favorite" role="button" tabindex="0" aria-label="${selected ? "Remover dos" : "Adicionar aos"} atalhos rápidos" data-selected="${selected}">${selected ? "★" : "☆"}</span>`;
      if (id === "$pescar") applyFishingStatusToCard(card);
      if (id === "$evento") applyEventStatusToCard(card);
      const favorite = card.querySelector(".twish-favorite");
      const toggleFavorite = event => {
        event.preventDefault();
        event.stopPropagation();
        toggleQuickShortcut(id);
      };
      favorite.addEventListener("click", toggleFavorite);
      favorite.addEventListener("keydown", event => {
        if (event.key === "Enter" || event.key === " ") toggleFavorite(event);
      });
      card.addEventListener("click", () => {
        if (id === "$duelar ") {
          openUserPicker(panel, command);
          return;
        }
        if (isSmartCommand(id)) {
          openSmartPicker(panel, id);
          return;
        }
        runAction({ id, command, type });
        if (!["inventory", "shop", "commands"].includes(type)) togglePanel(false);
      });
      list.appendChild(card);
    });
    if (group.id === "eventos") {
      const test = document.createElement("section");
      test.className = "twish-smart";
      test.dataset.protectionTest = "true";
      const button = document.createElement("button");
      button.type = "button";
      button.className = "twish-smart-go";
      button.style.cssText = "height:auto;padding:10px";
      button.textContent = "🛡️ Proteger todas as espécies (teste)";
      button.onclick = () => protectAllSpecies();
      const status = document.createElement("span");
      status.className = "twish-smart-meta";
      status.setAttribute("role", "status");
      const unprotect = document.createElement("button");
      unprotect.type = "button";
      unprotect.className = "twish-smart-go";
      unprotect.style.cssText = "height:auto;padding:10px";
      unprotect.textContent = "Desproteger todas as espécies";
      unprotect.title = "Remove também as proteções que você colocou manualmente.";
      unprotect.onclick = () => protectAllSpecies("unprotect");
      test.append(button, unprotect, status);
      list.appendChild(test);
      refreshProtectionTest();
      const history = document.createElement("section"); history.className = "pescaskills-history"; history.setAttribute("aria-label","Histórico de eventos de hoje");
      list.appendChild(history); renderEventHistory();
    }
  }

  function togglePanel(force) {
    const panel = document.getElementById(PANEL_ID);
    const menu = document.querySelector(`#${ROOT_ID} .twish-menu-btn`);
    if (!panel) return;
    const next = typeof force === "boolean" ? force : panel.dataset.open !== "true";
    panel.dataset.open = String(next);
    if (menu) menu.dataset.active = String(next);
  }

  function buildPanel() {
    const panel = document.createElement("section");
    panel.id = PANEL_ID;
    panel.dataset.open = "false";
    panel.innerHTML = `
      <div class="twish-header">
        <span class="twish-header-title">TWISH • COMANDOS</span>
        <span class="twish-header-sub">atalhos de pesca</span>
        <span class="twish-shortcut-count"></span>
        <button type="button" class="twish-close" aria-label="Fechar">×</button>
      </div>
      <nav class="twish-tabs"></nav>
      <div class="twish-list"></div>
    `;
    panel.querySelector(".twish-close").addEventListener("click", () => togglePanel(false));
    const tabs = panel.querySelector(".twish-tabs");
    COMMAND_GROUPS.forEach(group => {
      const tab = document.createElement("button");
      tab.type = "button";
      tab.className = "twish-tab";
      tab.dataset.group = group.id;
      tab.textContent = `${group.icon} ${group.label}`;
      tab.addEventListener("click", () => renderGroup(panel, group.id));
      tabs.appendChild(tab);
    });
    renderGroup(panel, COMMAND_GROUPS[0].id);
    return panel;
  }

  function findMountPoint() {
    const editor = findEditor();
    if (!editor) return null;
    const chatInput = editor.closest('[data-a-target="chat-input"]');
    if (liveChat) {
      const composer = editor.closest(".chat-input") || chatInput?.parentElement;
      return composer?.parentElement || null;
    }
    if (chatInput?.parentElement) return chatInput.parentElement;

    let node = editor;
    for (let i = 0; i < 6 && node?.parentElement; i++, node = node.parentElement) {
      const rect = node.parentElement.getBoundingClientRect();
      if (rect.width >= 220 && rect.width <= 600) return node.parentElement;
    }
    return editor.parentElement;
  }

  function mount() {
    if (document.getElementById(ROOT_ID)) return;
    const orphanPanel = document.getElementById(PANEL_ID);
    if (orphanPanel) orphanPanel.remove();
    const mountPoint = findMountPoint();
    if (!mountPoint) return;

    const style = document.createElement("style");
    style.dataset.twishCommandsV2 = "true";
    style.textContent = css();
    document.head.appendChild(style);

    const root = document.createElement("div");
    root.id = ROOT_ID;
    const eventHost = document.createElement("div");
    eventHost.className = "twish-event-host";
    const quick = document.createElement("div");
    quick.className = "twish-quick";

    const panel = buildPanel();
    document.body.appendChild(panel);
    root.appendChild(eventHost);
    root.appendChild(quick);
    if (liveChat) {
      const editor = findEditor();
      const composer = editor?.closest(".chat-input") || editor?.closest('[data-a-target="chat-input"]')?.parentElement;
      root.style.padding = "5px 12px 2px";
      quick.style.justifyContent = "start";
      quick.style.columnGap = "6px";
      mountPoint.insertBefore(root, composer);
    } else {
      mountPoint.insertBefore(root, mountPoint.firstChild);
    }
    renderQuickBar();
    renderQuickEventStatus();
  }

  let scheduled = false;
  const observer = new MutationObserver(() => {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => {
      scheduled = false;
      const root = document.getElementById(ROOT_ID);
      if (root && !root.isConnected) root.remove();
      mount();
    });
  });

  observer.observe(document.documentElement, { childList: true, subtree: true });
  startFishingStatusSync();
  watchFishingSend();
  if (!liveChat) watchEventRefresh();
  mount();
})();
