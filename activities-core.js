(function(root, factory) {
  const api = factory();
  if (typeof module !== "undefined") module.exports = api;
  root.PescaSkillsActivities = api;
})(typeof globalThis !== "undefined" ? globalThis : this, () => {
  function cards(state, account, now = Date.now()) {
    if (!state || state.account !== account || now - state.updatedAt > 30000 || now < state.updatedAt) return [];
    const result = [];
    const t = state.tournament;
    const remaining = seconds => Math.max(0, Math.ceil(Number(seconds) - (now - state.updatedAt) / 1000));
    if (t?.active === true && Number.isFinite(t.seconds_remaining) && remaining(t.seconds_remaining) > 0) {
      const joined = t.is_participant === true;
      const open = t.join_window_open === true && remaining(t.join_window_seconds_remaining) > 0;
      result.push({kind: "tournament", name: "🏆 Torneio", seconds: remaining(open ? t.join_window_seconds_remaining : t.seconds_remaining),
        joined, canJoin: open && t.is_participant === false, label: joined ? "Participando" : open ? "Entrar" : "Inscrições encerradas",
        detail: open ? "Inscrições abertas" : "Em andamento", timeLabel: open ? "Inscrições fecham em" : "Termina em", command: "$entrar"});
    }
    const h = state.harbour;
    const rooms = [...(Array.isArray(h?.rooms) ? h.rooms : []), ...(Array.isArray(h?.voyages) ? h.voyages : [])];
    const fleet = rooms.find(room => room?.kind === "fleet" && Array.isArray(room.crew) && room.crew.some(member => member.owner && member.boat === "casalskills"));
    if (fleet && ["open","at_sea"].includes(fleet.state)) {
      const joined = fleet.crew.some(member => member.handle?.toLowerCase() === account) || h.mine === fleet.id;
      const max = h.fleet?.max_crew;
      const eligible = Number.isFinite(h.casts_here) && Number.isFinite(h.fleet?.min_casts) && h.casts_here >= h.fleet.min_casts;
      const open = fleet.state === "open" && remaining(fleet.seconds_to_deadline) > 0;
      const full = Number.isFinite(max) && fleet.crew.length >= max;
      const busy = Boolean(h.mine) && h.mine !== fleet.id;
      result.push({kind:"fleet", name:"⛵ Frota do Capitão", seconds: remaining(open ? fleet.seconds_to_deadline : fleet.seconds_to_end),
        joined, canJoin: open && !joined && !full && !busy && eligible && h.released === true && h.boat_enabled === true,
        label: joined ? "Embarcado" : full ? "Lotada" : busy ? "Em outra viagem" : !eligible ? "Requisito de lançadas" : open ? "Embarcar" : "No mar",
        detail: fleet.crew.length + (Number.isFinite(max) ? "/" + max : ""), timeLabel: open ? "Zarpa em" : "No mar", command:"$embarcar"});
    }
    return result;
  }
  return {cards};
});
