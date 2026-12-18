(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;root.PescaSkillsSmartCore=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
  const titleGroups=['shop_titles','titles','rank_titles','pix_titles','earned_titles'];
  function buildBaitOptions(me,shop){const owned=me?.owned?.baits||{};const meta=new Map((shop?.baits||[]).map(x=>[x.id,x]));return Object.entries(owned).filter(([,n])=>n>0).map(([id,n])=>({...meta.get(id),id,name:meta.get(id)?.name||id,owned:n,equipped:me?.equipment?.bait_id===id})).sort((a,b)=>a.name.localeCompare(b.name));}
  function buildSellOptions(inv){return (inv?.fish||[]).filter(x=>x.count>0).map(x=>({...x,id:x.fish_id||x.id,totalValue:(x.instances||[]).reduce((s,i)=>s+(Number(i.price)||0),0)})).sort((a,b)=>(a.name||a.id).localeCompare(b.name||b.id));}
  function buildTitleOptions(me,titles){const owned=new Set(me?.owned?.title_ids||[]);const all=titleGroups.flatMap(k=>titles?.[k]||[]);return all.filter(x=>owned.has(x.id)).map(x=>({...x,name:x.male_display_name||x.female_display_name||x.id,equipped:me?.equipment?.title_id===x.id})).sort((a,b)=>a.name.localeCompare(b.name));}
  function buildShopOptions(shop){return Object.entries(shop||{}).filter(([,v])=>Array.isArray(v)).flatMap(([category,items])=>items.map(x=>({...x,category}))).filter(x=>x.id&&x.name&&Number.isFinite(Number(x.discounted_cost??x.cost))).sort((a,b)=>a.name.localeCompare(b.name));}
  function buildCommand(kind,id,qty=1){if(kind==='title')return `$titulo ${id}`;const q=Math.max(1,Math.floor(Number(qty)||1));if(kind==='bait')return `$isca ${id} ${q}`;if(kind==='sell')return `$vender ${id} ${q}`;if(kind==='buy')return `$comprar ${id} ${q}`;return ''}
  function buildPortBuyerOptions(inventory, species, login, limit = 3) {
    if (!login) return [];
    const normalize = name => String(name || "").trim().replace(/^@/, "").toLowerCase();
    const account = normalize(login);
    const fishById = new Map();
    for (const fish of buildSellOptions(inventory)) {
      const previous = fishById.get(fish.id);
      fishById.set(fish.id, previous ? {
        ...previous, count: previous.count + fish.count,
        instances: [...(previous.instances || []), ...(fish.instances || [])]
      } : fish);
    }
    return [...new Set(species)].map(id => {
      const fish = fishById.get(id);
      const owned = fish?.count || 0;
      const eligible = (fish?.instances || []).filter(instance =>
        instance && !instance.locked && !instance.escrowed && normalize(instance.caught_by) === account);
      return {
        id, name: fish?.name || id, emoji: fish?.emoji,
        owned, count: Math.min(limit, owned, eligible.length)
      };
    });
  }
  return {buildBaitOptions,buildSellOptions,buildPortBuyerOptions,buildTitleOptions,buildShopOptions,buildCommand};
});
