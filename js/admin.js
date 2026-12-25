import { DEFAULT_LAYOUTS, loadSettings, saveSettings } from "./core.js";

const settings = loadSettings();
const templateForm = document.querySelector("#template-form");
const templateList = document.querySelector("#template-list");
const layoutList = document.querySelector("#layout-list");

function persistAndRender() {
  saveSettings(settings);
  renderTemplates();
  renderLayouts();
}

function renderTemplates() {
  templateList.replaceChildren();
  if (settings.templates.length === 0) {
    const empty = document.createElement("p");
    empty.className = "form-hint";
    empty.textContent = "Belum ada template. Tambahkan template baru di atas.";
    templateList.append(empty);
    return;
  }

  settings.templates.forEach((template) => {
    const row = document.createElement("article");
    row.className = "template-admin-item";
    const swatch = document.createElement("span");
    swatch.className = "template-admin-swatch";
    swatch.style.background = `linear-gradient(135deg, ${template.background} 0 55%, ${template.accent} 55%)`;
    const details = document.createElement("div");
    details.className = "template-admin-details";
    const name = document.createElement("input");
    name.className = "template-admin-name";
    name.value = template.name;
    name.maxLength = 28;
    name.setAttribute("aria-label", `Nama template ${template.name}`);
    name.addEventListener("change", () => {
      template.name = name.value.trim() || template.name;
      persistAndRender();
    });

    const brand = document.createElement("input");
    brand.className = "template-admin-brand";
    brand.value = template.brand || "HOMEBOOTH SNL";
    brand.maxLength = 30;
    brand.setAttribute("aria-label", `Teks watermark ${template.name}`);
    brand.addEventListener("change", () => {
      template.brand = brand.value.trim() || "HOMEBOOTH SNL";
      saveSettings(settings);
    });

    const colors = document.createElement("div");
    colors.className = "template-admin-colors";
    const background = document.createElement("input");
    background.type = "color";
    background.value = template.background;
    background.setAttribute("aria-label", `Warna background ${template.name}`);
    background.addEventListener("input", () => {
      template.background = background.value;
      swatch.style.background = `linear-gradient(135deg, ${template.background} 0 55%, ${template.accent} 55%)`;
      saveSettings(settings);
    });
    const accent = document.createElement("input");
    accent.type = "color";
    accent.value = template.accent;
    accent.setAttribute("aria-label", `Warna aksen ${template.name}`);
    accent.addEventListener("input", () => {
      template.accent = accent.value;
      swatch.style.background = `linear-gradient(135deg, ${template.background} 0 55%, ${template.accent} 55%)`;
      saveSettings(settings);
    });
    colors.append(background, accent);
    details.append(name, brand, colors);
    const actions = document.createElement("div");
    actions.className = "template-admin-actions";

    const toggleLabel = document.createElement("label");
    toggleLabel.className = "admin-toggle";
    const toggle = document.createElement("input");
    toggle.type = "checkbox";
    toggle.checked = template.enabled;
    toggle.setAttribute("aria-label", `Aktifkan template ${template.name}`);
    toggle.addEventListener("change", () => {
      template.enabled = toggle.checked;
      persistAndRender();
    });
    toggleLabel.append(toggle, document.createTextNode("Aktif"));

    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "button button-soft template-delete";
    remove.textContent = "Hapus";
    remove.addEventListener("click", () => {
      if (!window.confirm(`Hapus template "${template.name}" dari perangkat ini?`)) return;
      settings.templates = settings.templates.filter((item) => item.id !== template.id);
      persistAndRender();
    });

    actions.append(toggleLabel, remove);
    row.append(swatch, details, actions);
    templateList.append(row);
  });
}

function renderLayouts() {
  layoutList.replaceChildren();
  settings.layouts.forEach((layout) => {
    const original = DEFAULT_LAYOUTS.find((item) => item.id === layout.id);
    if (!original) return;
    const row = document.createElement("label");
    row.className = "layout-admin-item";
    const title = document.createElement("span");
    title.textContent = original.name;
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = layout.enabled !== false;
    checkbox.setAttribute("aria-label", `Aktifkan layout ${original.name}`);
    checkbox.addEventListener("change", () => {
      layout.enabled = checkbox.checked;
      saveSettings(settings);
    });
    row.append(title, checkbox);
    layoutList.append(row);
  });
}

templateForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const name = document.querySelector("#template-name").value.trim();
  if (!name) return;

  settings.templates.push({
    id: `custom-${crypto.randomUUID()}`,
    name,
    background: document.querySelector("#template-background").value,
    accent: document.querySelector("#template-accent").value,
    brand: document.querySelector("#template-brand").value.trim() || "HOMEBOOTH SNL",
    enabled: true,
  });
  templateForm.reset();
  document.querySelector("#template-background").value = "#f4edff";
  document.querySelector("#template-accent").value = "#c7a8ef";
  document.querySelector("#template-brand").value = "HOMEBOOTH SNL";
  persistAndRender();
});

renderTemplates();
renderLayouts();
