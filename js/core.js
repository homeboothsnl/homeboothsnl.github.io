export const STORAGE_KEY = "homebooth-snl-settings-v1";

export const DEFAULT_LAYOUTS = [
  { id: "strip-v-2", name: "2 Frames", count: 2, arrangement: "strip-v", orientation: "portrait" },
  { id: "strip-v-3", name: "3 Frames", count: 3, arrangement: "strip-v", orientation: "portrait" },
  { id: "strip-v-4", name: "4 Frames", count: 4, arrangement: "strip-v", orientation: "portrait" },
  { id: "grid-5", name: "5 Frames", count: 5, arrangement: "grid", orientation: "portrait" },
  { id: "grid-6", name: "6 Frames", count: 6, arrangement: "grid", orientation: "portrait" },
  { id: "grid-8", name: "8 Frames", count: 8, arrangement: "grid", orientation: "portrait" },
  { id: "strip-h-4", name: "Horizontal strip", count: 4, arrangement: "strip-h", orientation: "landscape" },
  { id: "collage-6", name: "Photo collage", count: 6, arrangement: "collage", orientation: "portrait" },
  { id: "custom", name: "Custom layout", count: 4, arrangement: "grid", orientation: "portrait", custom: true },
];

export const DEFAULT_TEMPLATES = [
  { id: "korean", name: "Korean aesthetic", background: "#fff8fc", accent: "#edbcd3", brand: "HOMEBOOTH SNL", enabled: true },
  { id: "cute", name: "Cute pastel", background: "#fff0f6", accent: "#f3a8c8", brand: "HOMEBOOTH SNL", enabled: true },
  { id: "minimal", name: "Minimalist white", background: "#fffefa", accent: "#d8d1d2", brand: "HOMEBOOTH SNL", enabled: true },
  { id: "love", name: "Pink love", background: "#ffeef5", accent: "#e879a8", brand: "HOMEBOOTH SNL", enabled: true },
  { id: "lavender", name: "Lavender", background: "#f5efff", accent: "#bba2e8", brand: "HOMEBOOTH SNL", enabled: true },
  { id: "film", name: "Vintage film", background: "#f4ead7", accent: "#b29367", brand: "HOMEBOOTH SNL", enabled: true },
  { id: "retro", name: "Retro", background: "#f7e6d9", accent: "#d28a75", brand: "HOMEBOOTH SNL", enabled: true },
  { id: "clean", name: "Simple clean", background: "#f4faff", accent: "#a9c8df", brand: "HOMEBOOTH SNL", enabled: true },
];

export const PHOTO_FILTERS = {
  original: "none",
  vintage: "sepia(0.35) saturate(0.86) contrast(0.96)",
  warm: "sepia(0.12) saturate(1.13)",
  cool: "hue-rotate(10deg) saturate(0.92)",
  soft: "brightness(1.06) contrast(0.9) saturate(0.92)",
  korean: "brightness(1.08) contrast(0.94) saturate(0.88)",
  bw: "grayscale(1)",
  retro: "sepia(0.25) contrast(1.12) saturate(1.18)",
};

function isValidColor(value) {
  return typeof value === "string" && /^#[\da-f]{6}$/i.test(value);
}

export function loadSettings() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
    const templates = Array.isArray(saved.templates) ? saved.templates : DEFAULT_TEMPLATES;
    const layouts = Array.isArray(saved.layouts) ? saved.layouts : DEFAULT_LAYOUTS;
    return {
      templates: templates
        .filter((item) => item && typeof item.id === "string" && typeof item.name === "string")
        .map((item) => ({
          id: item.id,
          name: item.name.slice(0, 28),
          background: isValidColor(item.background) ? item.background : "#fff8fc",
          accent: isValidColor(item.accent) ? item.accent : "#edbcd3",
          brand: typeof item.brand === "string" ? item.brand.slice(0, 30) : "HOMEBOOTH SNL",
          enabled: item.enabled !== false,
        })),
      layouts: layouts
        .filter((item) => item && typeof item.id === "string" && DEFAULT_LAYOUTS.some((layout) => layout.id === item.id))
        .map((item) => ({ ...DEFAULT_LAYOUTS.find((layout) => layout.id === item.id), enabled: item.enabled !== false })),
    };
  } catch {
    return { templates: [...DEFAULT_TEMPLATES], layouts: [...DEFAULT_LAYOUTS] };
  }
}

export function saveSettings(settings) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
}

function fitCoverDimensions(image, width, height, zoom) {
  const scale = Math.max(width / image.naturalWidth, height / image.naturalHeight) * zoom;
  return { width: image.naturalWidth * scale, height: image.naturalHeight * scale };
}

export function drawPhotoFrame(context, photo, rect, accent) {
  const { x, y, width, height } = rect;
  context.save();
  context.fillStyle = "#ffffff";
  context.fillRect(x, y, width, height);
  context.beginPath();
  context.rect(x, y, width, height);
  context.clip();

  const image = photo.image;
  const rotation = ((photo.rotation || 0) % 360) * Math.PI / 180;
  const zoom = Math.max(1, Number(photo.zoom) || 1);
  const sideways = Math.abs(photo.rotation || 0) % 180 === 90;
  const dimensions = sideways
    ? fitCoverDimensions(image, height, width, zoom)
    : fitCoverDimensions(image, width, height, zoom);
  const brightness = Number(photo.brightness ?? 100);
  const contrast = Number(photo.contrast ?? 100);
  const saturation = Number(photo.saturation ?? 100);
  const cropX = Number(photo.cropX) || 0;
  const cropY = Number(photo.cropY) || 0;

  context.translate(x + width / 2, y + height / 2);
  context.rotate(rotation);
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = "high";
  context.filter = `${PHOTO_FILTERS[photo.filter] || "none"} brightness(${brightness}%) contrast(${contrast}%) saturate(${saturation}%)`;
  context.drawImage(
    image,
    -dimensions.width / 2 + cropX * width,
    -dimensions.height / 2 + cropY * height,
    dimensions.width,
    dimensions.height,
  );
  context.restore();

  context.strokeStyle = accent;
  context.lineWidth = Math.max(3, Math.min(width, height) * 0.012);
  context.strokeRect(x, y, width, height);
}

export function calculatePhotoRects(count, arrangement, width, height, gap, columns = 2) {
  if (arrangement === "strip-v") {
    const photoWidth = width * 0.64;
    const photoHeight = (height - gap * (count - 1)) / count;
    return Array.from({ length: count }, (_, index) => ({
      x: (width - photoWidth) / 2,
      y: index * (photoHeight + gap),
      width: photoWidth,
      height: photoHeight,
    }));
  }

  if (arrangement === "strip-h") {
    const photoHeight = height * 0.64;
    const photoWidth = (width - gap * (count - 1)) / count;
    return Array.from({ length: count }, (_, index) => ({
      x: index * (photoWidth + gap),
      y: (height - photoHeight) / 2,
      width: photoWidth,
      height: photoHeight,
    }));
  }

  const columnCount = Math.max(1, Math.min(count, Number(columns) || Math.ceil(Math.sqrt(count))));
  const rowCount = Math.ceil(count / columnCount);
  const photoWidth = (width - gap * (columnCount - 1)) / columnCount;
  const photoHeight = (height - gap * (rowCount - 1)) / rowCount;
  return Array.from({ length: count }, (_, index) => ({
    x: (index % columnCount) * (photoWidth + gap),
    y: Math.floor(index / columnCount) * (photoHeight + gap),
    width: photoWidth,
    height: photoHeight,
  }));
}

export function renderPrintCanvas({
  canvas,
  photos,
  arrangement,
  columns,
  template,
  orientation,
  marginMm,
  customText,
  decoration,
  customBackground,
}) {
  const width = orientation === "landscape" ? 1772 : 1181;
  const height = orientation === "landscape" ? 1181 : 1772;
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d", { alpha: false });
  if (!context) throw new Error("Canvas tidak tersedia di browser ini.");

  context.fillStyle = customBackground || template.background;
  context.fillRect(0, 0, width, height);
  const shortSide = Math.min(width, height);
  const scale = shortSide / 1181;
  const margin = Math.max(0, Number(marginMm) || 0) * (shortSide / 152.4);
  const top = margin + 94 * scale;
  const bottom = margin + 150 * scale;
  const areaWidth = width - margin * 2;
  const areaHeight = height - top - bottom;
  const gap = Math.max(12, shortSide * 0.014);
  const rects = calculatePhotoRects(photos.length, arrangement, areaWidth, areaHeight, gap, columns)
    .map((rect) => ({ ...rect, x: rect.x + margin, y: rect.y + top }));

  rects.forEach((rect, index) => {
    drawPhotoFrame(context, photos[index], rect, template.accent);
  });

  context.fillStyle = template.accent;
  context.globalAlpha = 0.75;
  context.fillRect(margin, margin + 34 * scale, areaWidth, Math.max(2, 3 * scale));
  context.globalAlpha = 1;

  const centerX = width / 2;
  context.textAlign = "center";
  context.fillStyle = "#493341";
  context.font = `700 ${Math.round(30 * scale)}px system-ui, sans-serif`;
  context.fillText(template.brand || "HOMEBOOTH SNL", centerX, margin + 78 * scale, areaWidth);

  const footerY = height - margin - 42 * scale;
  context.fillStyle = "#604d58";
  context.font = `600 ${Math.round(18 * scale)}px system-ui, sans-serif`;
  const footer = [customText.trim(), new Intl.DateTimeFormat("id-ID", { dateStyle: "medium" }).format(new Date())]
    .filter(Boolean)
    .join("  ·  ");
  context.fillText(footer, centerX, footerY - 24 * scale, areaWidth);
  context.font = `700 ${Math.round(17 * scale)}px system-ui, sans-serif`;
  context.fillText("HOMEBOOTH SNL", centerX, footerY + 8 * scale, areaWidth);

  if (decoration !== "none") {
    const marks = decoration === "hearts" ? ["♡", "♡", "♡", "♡"] : ["✦", "✧", "✦", "✧"];
    context.fillStyle = template.accent;
    context.font = `700 ${Math.round(30 * scale)}px system-ui, sans-serif`;
    context.textAlign = "left";
    context.fillText(marks[0], margin + 4 * scale, top - 15 * scale);
    context.textAlign = "right";
    context.fillText(marks[1], width - margin - 4 * scale, top - 15 * scale);
    context.textAlign = "left";
    context.fillText(marks[2], margin + 4 * scale, height - bottom + 32 * scale);
    context.textAlign = "right";
    context.fillText(marks[3], width - margin - 4 * scale, height - bottom + 32 * scale);
  }

  return { width, height };
}
