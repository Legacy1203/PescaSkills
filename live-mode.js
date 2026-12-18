(() => {
  "use strict";
  const launcher = document.createElement("button");
  launcher.type = "button";
  launcher.textContent = "🎥 Modo Live";
  launcher.style.cssText = "position:fixed;right:16px;bottom:16px;z-index:2147483000;padding:10px 16px;border:1px solid #bc8cff;border-radius:8px;background:#22143c;color:white;font:600 14px system-ui;cursor:pointer";
  const dialog = document.createElement("dialog");
  dialog.setAttribute("aria-label", "Modo Live do CasalSkills");
  dialog.style.cssText = "width:min(1640px,calc(100vw - 32px));max-width:none;max-height:calc(100vh - 32px);box-sizing:border-box;background:#15111f;color:#f7f1ff;border:1px solid #9d65ff;border-radius:10px;padding:16px;font:14px system-ui";
  const toolbar = document.createElement("div");
  toolbar.style.cssText = "display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:12px";
  const title = document.createElement("strong");
  title.textContent = "CasalSkills";
  const close = document.createElement("button");
  close.type = "button";
  close.textContent = "Fechar Modo Live";
  close.style.cssText = "padding:7px 12px;border:1px solid currentColor;border-radius:6px;background:transparent;color:inherit;font:inherit;cursor:pointer";
  close.onclick = () => dialog.close();
  toolbar.append(title, close);
  const frames = document.createElement("div");
  frames.style.cssText = "display:flex;flex-wrap:wrap;gap:12px";
  dialog.append(toolbar, frames);
  document.body.append(launcher, dialog);

  function frame(title, url, basis) {
    const view = document.createElement("iframe");
    view.title = title;
    view.src = url;
    view.style.cssText = "border:0;min-width:0;height:min(70vh,720px);min-height:300px;flex:" + basis;
    return view;
  }

  launcher.onclick = () => {
    if (dialog.open) return;
    const video = frame("Live do CasalSkills", "https://player.twitch.tv/?channel=casalskills&parent=twish.com.br&autoplay=false", "1 1 540px");
    video.allowFullscreen = true;
    const chat = frame("Chat do CasalSkills", "https://www.twitch.tv/embed/casalskills/chat?parent=twish.com.br&darkpopout", "0 1 clamp(320px,28vw,440px)");
    frames.replaceChildren(video, chat);
    dialog.showModal();
  };
  dialog.addEventListener("close", () => frames.replaceChildren());

  function updateRoute() {
    launcher.hidden = !/^\/c\/casalskills(?:\/|$)/i.test(location.pathname);
    if (launcher.hidden && dialog.open) dialog.close();
  }
  const themeKey = "pescaskills.theme.v1";
  function setTheme(theme) {
    const classic = theme !== "skills";
    dialog.style.background = classic ? "#362216" : "#15111f";
    dialog.style.color = classic ? "#fff0bd" : "#f7f1ff";
    dialog.style.borderColor = classic ? "#bc8145" : "#9d65ff";
    launcher.style.background = classic ? "#56351f" : "#22143c";
    launcher.style.borderColor = classic ? "#d59a49" : "#bc8cff";
  }
  setTheme();
  chrome.storage.local.get(themeKey).then(saved => setTheme(saved[themeKey])).catch(() => {});
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && changes[themeKey]) setTheme(changes[themeKey].newValue);
  });

  updateRoute();
  setInterval(updateRoute, 1000);
})();
