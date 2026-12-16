"use strict";

function createForgePanel(towns, quests, onClose) {
  const get = id => document.getElementById(id);
  const dialog = get("forge"), list = get("forge-recipes"), details = get("forge-recipe");
  const speciesFilter = get("forge-species"), typeFilter = get("forge-type");
  const close = get("close-forge"), craft = get("forge-craft"), status = get("forge-status");
  const storageButton = get("forge-show-materials"), recipeButton = get("forge-show-recipes");
  const catalog = [...recipeBook.values()].sort((a, b) => huntMaterials[a.kind].number - huntMaterials[b.kind].number);
  let selected, town, crafting = false, showingMaterials = false;

  for (const kind of Object.keys(huntMaterials)) speciesFilter.add(new Option(quests[kind].name, kind));
  for (const weapon of Object.values(huntWeapons)) typeFilter.add(new Option(weapon.name, weapon.id));

  function materialRow(id, count, cost) {
    const material = materialBook.get(id);
    const row = document.createElement("li");
    const label = document.createElement("span"), rarity = document.createElement("small");
    const amount = document.createElement("strong");
    label.textContent = material.name;
    rarity.textContent = `希少度 ${material.rarity}`;
    label.append(rarity);
    amount.textContent = cost === undefined ? `×${count}` : `${count} / ${cost}`;
    amount.setAttribute("aria-label", cost === undefined ? `${count}個` : `所持 ${count}個、必要 ${cost}個`);
    row.append(label, amount);
    row.toggleAttribute("data-missing", cost !== undefined && count < cost);
    return row;
  }

  function recipeState(recipe) {
    const owned = forgeProgress.stock.weapons.includes(recipe.id);
    return owned ? "owned" : !recipeAvailableAt(recipe, town) ? "town" :
      recipe.requirements.every(([id, cost]) => (forgeProgress.stock.materials[id] ?? 0) >= cost) ? "ready" : "materials";
  }

  function renderDetails() {
    details.hidden = !selected;
    if (!selected) return;
    const recipe = selected;
    const availability = recipeState(recipe);
    const elements = recipe.series.elements?.map(key => forgeAffinity[key].name).join("・") ?? "無属性";
    const effect = recipe.kind === "magragan" ? "爆熱" : recipe.series.poison ? "毒蓄積" : "";
    get("forge-weapon-grade").textContent = [huntWeapons[recipe.type].name, elements, effect,
      `等級 ${recipe.grade}`, `希少度 ${recipe.rarity}`].filter(Boolean).join("　");
    get("forge-weapon-name").textContent = recipe.name;
    get("forge-weapon-trait").textContent = [recipe.ability, recipe.series.detail].filter(Boolean).join("　");
    get("forge-requirements").replaceChildren(...recipe.requirements.map(([id, cost]) =>
      materialRow(id, forgeProgress.stock.materials[id] ?? 0, cost)));
    const condition = get("forge-condition");
    condition.hidden = availability !== "town" && availability !== "owned";
    condition.textContent = availability === "town" ?
      "製作できる拠点　" + recipe.series.towns.map(id => towns.find(post => post.id === id).name).join("、") :
      "受注時にこの武器を選べます。";
    craft.textContent = availability === "owned" ? "製作済み" : availability === "town" ? "専門工房で製作" :
      availability === "materials" ? "素材が足りません" : "製作する";
    craft.disabled = crafting || availability !== "ready";
  }

  function renderRecipes() {
    const from = speciesFilter.value, type = typeFilter.value;
    const visible = catalog.filter(recipe => (!from || recipe.kind === from) && (!type || recipe.type === type));
    if (!visible.includes(selected)) selected = visible.find(recipe => recipeState(recipe) === "ready") ?? visible[0];
    list.replaceChildren();
    for (const recipe of visible) {
      const button = document.createElement("button"), name = document.createElement("strong"), detail = document.createElement("small");
      button.type = "button";
      button.dataset.recipe = recipe.id;
      button.setAttribute("aria-pressed", String(recipe === selected));
      name.textContent = recipe.name;
      const availability = recipeState(recipe);
      const state = availability === "owned" ? "製作済み" : availability === "ready" ? "製作可" : "";
      detail.textContent = [huntWeapons[recipe.type].name, `等級 ${recipe.grade}`, state].filter(Boolean).join("　");
      button.append(name, detail);
      list.append(button);
    }
    if (!visible.length) list.textContent = "条件に合う武器はありません";
    renderDetails();
  }

  function renderMaterials() {
    const stock = forgeProgress.stock.materials;
    const rows = [...materialBook.keys()].filter(id => stock[id] > 0).map(id => materialRow(id, stock[id]));
    get("forge-materials").replaceChildren(...rows);
    get("forge-empty").hidden = rows.length > 0;
  }

  function switchPage(materials) {
    showingMaterials = materials;
    storageButton.setAttribute("aria-pressed", String(materials));
    recipeButton.setAttribute("aria-pressed", String(!materials));
    get("forge-crafting").hidden = materials;
    get("forge-storage").hidden = !materials;
    if (materials) renderMaterials();
    else renderRecipes();
  }

  list.addEventListener("click", event => {
    const button = event.target.closest("[data-recipe]");
    if (!button || crafting) return;
    list.querySelector('[aria-pressed="true"]')?.setAttribute("aria-pressed", "false");
    selected = recipeBook.get(button.dataset.recipe);
    button.setAttribute("aria-pressed", "true");
    status.textContent = "";
    details.firstElementChild.scrollTop = 0;
    renderDetails();
  });
  for (const filter of [speciesFilter, typeFilter]) filter.addEventListener("change", renderRecipes);
  recipeButton.addEventListener("click", () => switchPage(false));
  storageButton.addEventListener("click", () => switchPage(true));
  close.addEventListener("click", onClose);
  craft.addEventListener("click", async () => {
    if (!selected || crafting || dialog.hidden) return;
    const recipe = selected;
    crafting = true;
    craft.disabled = true;
    const result = await forgeProgress.craft(recipe, town);
    crafting = false;
    status.textContent = result === true ? `${recipe.name}を製作しました。受注時に装備できます。` :
      result === "owned" ? "この武器は製作済みです。" : result === "materials" ? "素材が足りません。" :
      result === "town" ? "指定の専門工房で製作できます。" : "保存できませんでした。もう一度お試しください。";
    if (showingMaterials) renderMaterials();
    else renderRecipes();
  });

  return {
    async open(post) {
      town = post;
      get("forge-town").textContent = post.name;
      status.textContent = "";
      dialog.hidden = false;
      switchPage(false);
      close.focus();
      const loaded = await forgeProgress.refresh();
      if (dialog.hidden || town !== post) return;
      if (showingMaterials) renderMaterials();
      else renderRecipes();
      if (!loaded) status.textContent = "素材箱を読み込めませんでした。";
      else if (!forgeProgress.persistent) status.textContent = "素材と武器は今回のプレイ中に保持されます。";
    },
    close() { dialog.hidden = true; },
  };
}
