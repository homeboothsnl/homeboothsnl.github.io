import {
  DEFAULT_LAYOUTS,
  PHOTO_FILTERS,
  calculatePhotoRects,
  drawPhotoFrame,
  loadSettings,
  renderPrintCanvas,
} from "./core.js";

const settings = loadSettings();
const state = {
  layout: null,
  template: null,
  photos: [],
  selectedPhoto: 0,
  stream: null,
  facingMode: "user",
  retakeIndex: null,
  columns: 2,
  supabase: null,
  captureToken: 0,
  cameraToken: 0,
};

const $ = (selector) => document.querySelector(selector);
const welcomeStep = $("#welcome-step");
const setupStep = $("#setup-step");
const cameraStep = $("#camera-step");
const reviewStep = $("#review-step");
const finalStep = $("#final-step");
const video = $("#camera-video");
const cameraPlaceholder = $("#camera-placeholder");
const cameraStatus = $("#camera-status");
const cameraCountdown = $("#camera-countdown");
const cameraFlash = $("#camera-flash");
const captureButton = $("#capture-button");
const resultCanvas = $("#result-canvas");

function showStep(activeStep) {
  [welcomeStep, setupStep, cameraStep, reviewStep, finalStep].forEach((step) => {
    step.hidden = step !== activeStep;
  });
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function enabledLayouts() {
  return settings.layouts.filter((layout) => layout.enabled !== false);
}

function renderLayoutOptions() {
  const container = $("#layout-options");
  container.replaceChildren();
  enabledLayouts().forEach((layout) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "layout-option";
    button.setAttribute("aria-pressed", String(state.layout?.id === layout.id));
    const preview = document.createElement("span");
    preview.className = `layout-thumb ${layout.arrangement}`;
    const count = layout.custom ? Number($("#custom-count").value) : layout.count;
    const slots = Math.min(count, 8);
    for (let index = 0; index < slots; index += 1) {
      preview.append(document.createElement("i"));
    }
    const name = document.createElement("strong");
    name.textContent = layout.name;
    const detail = document.createElement("small");
    detail.textContent = layout.custom ? "Atur sendiri" : `${layout.count} foto`;
    button.append(preview, name, detail);
    button.addEventListener("click", () => selectLayout(layout, button));
    container.append(button);
  });

  const firstLayout = enabledLayouts()[0];
  if (!state.layout && firstLayout) selectLayout(firstLayout, container.firstElementChild);
}

function selectLayout(layout, button) {
  state.layout = layout;
  document.querySelectorAll(".layout-option").forEach((item) => item.setAttribute("aria-pressed", String(item === button)));
  $("#custom-layout-row").hidden = !layout.custom;
  if (!layout.custom && layout.orientation) $("#orientation").value = layout.orientation;
}

function renderTemplateOptions() {
  const container = $("#template-options");
  container.replaceChildren();
  const templates = settings.templates.filter((template) => template.enabled);
  templates.forEach((template) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "template-option";
    button.setAttribute("aria-pressed", "false");
    button.style.setProperty("--template-bg", template.background);
    button.style.setProperty("--template-accent", template.accent);
    const swatch = document.createElement("span");
    swatch.className = "template-swatch";
    const name = document.createElement("strong");
    name.textContent = template.name;
    button.append(swatch, name);
    button.addEventListener("click", () => {
      state.template = template;
      document.querySelectorAll(".template-option").forEach((item) => item.setAttribute("aria-pressed", String(item === button)));
      $("#custom-background").value = template.background;
    });
    container.append(button);
  });
  if (!state.template && templates.length > 0) container.firstElementChild.click();
  if (templates.length === 0) {
    const warning = document.createElement("p");
    warning.className = "form-hint";
    warning.textContent = "Belum ada template aktif. Aktifkan atau tambahkan template di halaman kelola.";
    container.append(warning);
  }
}

function currentCount() {
  return state.layout?.custom ? Number($("#custom-count").value) : Number(state.layout?.count || 0);
}

function currentArrangement() {
  return state.layout?.custom ? $("#custom-arrangement").value : state.layout?.arrangement || "grid";
}

function currentColumns() {
  if (state.layout?.custom) return Number($("#custom-columns").value);
  if (currentArrangement() === "grid" || currentArrangement() === "collage") {
    return Math.ceil(Math.sqrt(currentCount()));
  }
  return state.columns;
}

function stopCamera() {
  if (state.stream) {
    state.stream.getTracks().forEach((track) => track.stop());
    state.stream = null;
  }
  video.srcObject = null;
  video.hidden = true;
  cameraPlaceholder.hidden = false;
}

async function openCamera() {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new Error("Kamera tidak tersedia. Buka situs melalui HTTPS di Safari versi terbaru.");
  }
  const requestToken = ++state.cameraToken;
  stopCamera();
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: false,
    video: {
      facingMode: { ideal: state.facingMode },
      width: { ideal: 1920 },
      height: { ideal: 1080 },
    },
  });
  if (requestToken !== state.cameraToken) {
    stream.getTracks().forEach((track) => track.stop());
    return;
  }
  state.stream = stream;
  video.srcObject = state.stream;
  video.hidden = false;
  cameraPlaceholder.hidden = true;
  video.classList.toggle("mirrored", $("#mirror-camera").checked);
  await video.play();
}

function wait(milliseconds) {
  return new Promise((resolve) => window.setTimeout(resolve, milliseconds));
}

function loadImage(dataUrl) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("Foto tidak bisa dibaca oleh browser."));
    image.src = dataUrl;
  });
}

async function captureCurrentFrame() {
  if (!video.videoWidth || !video.videoHeight) throw new Error("Kamera belum siap. Tunggu sebentar lalu coba lagi.");
  const captureCanvas = document.createElement("canvas");
  captureCanvas.width = video.videoWidth;
  captureCanvas.height = video.videoHeight;
  const context = captureCanvas.getContext("2d");
  if (!context) throw new Error("Canvas tidak bisa digunakan di browser ini.");
  if ($("#mirror-camera").checked) {
    context.translate(captureCanvas.width, 0);
    context.scale(-1, 1);
  }
  context.drawImage(video, 0, 0, captureCanvas.width, captureCanvas.height);
  const dataUrl = captureCanvas.toDataURL("image/jpeg", 0.96);
  return {
    image: await loadImage(dataUrl),
    dataUrl,
    rotation: 0,
    zoom: 1,
    cropX: 0,
    cropY: 0,
    brightness: 100,
    contrast: 100,
    saturation: 100,
    filter: "original",
  };
}

async function countdownAndCapture(index, total, token) {
  const seconds = Number($("#countdown-seconds").value);
  $("#camera-progress").textContent = state.retakeIndex === null
    ? `Foto ${index + 1} dari ${total} · siap-siap pose!`
    : `Ambil ulang foto ${index + 1} dari ${total}`;
  for (let remaining = seconds; remaining > 0; remaining -= 1) {
    cameraCountdown.textContent = String(remaining);
    await wait(1000);
    if (token !== state.captureToken) throw new DOMException("Capture dibatalkan.", "AbortError");
  }
  cameraCountdown.textContent = "♡";
  await wait(300);
  cameraCountdown.textContent = "";
  cameraFlash.classList.remove("flash-now");
  void cameraFlash.offsetWidth;
  cameraFlash.classList.add("flash-now");
  const photo = await captureCurrentFrame();
  await wait(180);
  return photo;
}

async function runCapture() {
  if (captureButton.disabled) return;
  const token = ++state.captureToken;
  captureButton.disabled = true;
  $("#switch-camera").disabled = true;
  $("#mirror-camera").disabled = true;
  $("#countdown-seconds").disabled = true;
  cameraStatus.textContent = "";
  captureButton.textContent = "Pose dulu ya…";
  try {
    if (!state.stream) await openCamera();
    if (token !== state.captureToken) return;
    const isRetake = state.retakeIndex !== null;
    const indexes = isRetake ? [state.retakeIndex] : Array.from({ length: currentCount() }, (_, index) => index);
    for (const index of indexes) {
      const photo = await countdownAndCapture(index, currentCount(), token);
      if (token !== state.captureToken) return;
      if (isRetake) state.photos[index] = photo;
      else state.photos.push(photo);
    }
    if (token !== state.captureToken) return;
    stopCamera();
    state.retakeIndex = null;
    renderReview();
    showStep(reviewStep);
  } catch (error) {
    if (token === state.captureToken) {
      if (error.name !== "AbortError") cameraStatus.textContent = error.message || "Kamera tidak bisa dimulai.";
      if (state.retakeIndex !== null) state.retakeIndex = null;
      else if (state.photos.length !== currentCount()) state.photos = [];
      stopCamera();
    }
  } finally {
    if (token === state.captureToken) {
      captureButton.disabled = false;
      captureButton.textContent = "Mulai foto ✨";
      $("#switch-camera").disabled = false;
      $("#mirror-camera").disabled = false;
      $("#countdown-seconds").disabled = false;
      cameraCountdown.textContent = "";
    }
  }
}

function renderPhotoPreview(photo, width = 190, height = 230) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  drawPhotoFrame(context, photo, { x: 0, y: 0, width, height }, state.template?.accent || "#edbcd3");
  return canvas;
}

function renderReview() {
  const container = $("#review-photos");
  container.replaceChildren();
  state.photos.forEach((photo, index) => {
    const card = document.createElement("article");
    card.className = `review-photo${index === state.selectedPhoto ? " selected" : ""}`;
    const preview = renderPhotoPreview(photo);
    preview.setAttribute("aria-label", `Preview foto ${index + 1}`);
    const title = document.createElement("strong");
    title.textContent = `Frame ${index + 1}`;
    card.append(preview, title);
    card.addEventListener("click", () => {
      state.selectedPhoto = index;
      renderReview();
    });
    container.append(card);
  });
  updateEditorControls();
}

function selectedPhoto() {
  return state.photos[state.selectedPhoto];
}

function updateEditorControls() {
  const photo = selectedPhoto();
  if (!photo) return;
  $("#selected-frame-label").textContent = `Edit frame ${state.selectedPhoto + 1}`;
  $("#photo-filter").value = photo.filter;
  $("#photo-zoom").value = photo.zoom;
  $("#zoom-value").value = `${Number(photo.zoom).toFixed(1)}×`;
  $("#photo-position-x").value = Math.round((photo.cropX || 0) * 100);
  $("#position-x-value").value = `${Math.round((photo.cropX || 0) * 100)}%`;
  $("#photo-position-y").value = Math.round((photo.cropY || 0) * 100);
  $("#position-y-value").value = `${Math.round((photo.cropY || 0) * 100)}%`;
  $("#photo-brightness").value = photo.brightness;
  $("#brightness-value").value = `${photo.brightness}%`;
  $("#photo-contrast").value = photo.contrast;
  $("#contrast-value").value = `${photo.contrast}%`;
  $("#photo-saturation").value = photo.saturation;
  $("#saturation-value").value = `${photo.saturation}%`;
}

function updateCurrentPhoto(property, value) {
  const photo = selectedPhoto();
  if (!photo) return;
  photo[property] = value;
  if (property === "zoom") $("#zoom-value").value = `${Number(value).toFixed(1)}×`;
  if (property === "cropX") $("#position-x-value").value = `${Math.round(value * 100)}%`;
  if (property === "cropY") $("#position-y-value").value = `${Math.round(value * 100)}%`;
  if (property === "brightness") $("#brightness-value").value = `${value}%`;
  if (property === "contrast") $("#contrast-value").value = `${value}%`;
  if (property === "saturation") $("#saturation-value").value = `${value}%`;
  renderReview();
}

function drawFinal() {
  if (!state.template) throw new Error("Pilih template yang aktif terlebih dahulu.");
  const customTemplate = {
    ...state.template,
    background: $("#custom-background").value || state.template.background,
  };
  const dimensions = renderPrintCanvas({
    canvas: resultCanvas,
    photos: state.photos,
    arrangement: currentArrangement(),
    columns: currentColumns(),
    template: customTemplate,
    orientation: $("#orientation").value,
    marginMm: $("#print-margin").value,
    customText: $("#custom-text").value,
    decoration: $("#decoration").value,
    customBackground: customTemplate.background,
  });
  $("#print-paper").classList.toggle("landscape", dimensions.width > dimensions.height);
  document.body.classList.toggle("print-landscape", dimensions.width > dimensions.height);
  return dimensions;
}

function filename(extension) {
  const date = new Date();
  const stamp = date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
  return `homebooth-snl-${stamp}.${extension}`;
}

function downloadCanvas(type, extension) {
  resultCanvas.toBlob((blob) => {
    if (!blob) {
      $("#publish-status").textContent = "File gagal dibuat. Coba browser lain atau ambil foto lagi.";
      return;
    }
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename(extension);
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, type, type === "image/jpeg" ? 0.98 : undefined);
}

function resetSession() {
  stopCamera();
  state.photos = [];
  state.selectedPhoto = 0;
  state.retakeIndex = null;
  $("#review-photos").replaceChildren();
  $("#qr-result").hidden = true;
  $("#qr-panel").hidden = true;
  $("#publish-password").value = "";
  showStep(setupStep);
}

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    const timeout = window.setTimeout(() => {
      script.remove();
      reject(new Error("Waktu memuat library habis."));
    }, 8000);
    script.onload = () => {
      window.clearTimeout(timeout);
      resolve();
    };
    script.onerror = () => {
      window.clearTimeout(timeout);
      script.remove();
      reject(new Error("CDN tidak bisa diakses."));
    };
    script.src = src;
    document.head.append(script);
  });
}

async function getSupabaseClient() {
  if (state.supabase) return state.supabase;
  const config = window.HOMEBOOTH_CONFIG;
  if (!config?.supabaseUrl || !config?.publishableKey) {
    throw new Error("Konfigurasi Supabase belum tersedia di config.js.");
  }
  let createClient = window.supabase?.createClient;
  if (!createClient) {
    for (const url of [
      "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2",
      "https://unpkg.com/@supabase/supabase-js@2/dist/umd/supabase.js",
    ]) {
      try {
        await loadScript(url);
        createClient = window.supabase?.createClient;
        if (createClient) break;
      } catch {
        continue;
      }
    }
  }
  if (!createClient) throw new Error("Library Supabase tidak bisa dimuat. Periksa koneksi internet.");
  state.supabase = createClient(config.supabaseUrl, config.publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  return state.supabase;
}

async function ensureQrLibrary() {
  if (window.QRCode?.toCanvas) return;
  for (const url of [
    "https://cdn.jsdelivr.net/npm/qrcode@1.5.4/build/qrcode.min.js",
    "https://unpkg.com/qrcode@1.5.4/build/qrcode.min.js",
  ]) {
    try {
      await loadScript(url);
      if (window.QRCode?.toCanvas) return;
    } catch {
      continue;
    }
  }
  throw new Error("Library QR tidak bisa dimuat. Coba lagi saat internet tersedia.");
}

async function publishForQr() {
  const status = $("#publish-status");
  const button = $("#publish-button");
  status.textContent = "";
  button.disabled = true;
  button.textContent = "Menyiapkan foto…";
  let uploadedPath = "";
  let uploadedClient = null;

  try {
    const client = await getSupabaseClient();
    uploadedClient = client;
    const { data: sessionData, error: sessionError } = await client.auth.getSession();
    if (sessionError) throw sessionError;
    if (!sessionData.session) {
      const password = $("#publish-password").value;
      if (!password) throw new Error("Masukkan password admin Supabase untuk mengunggah foto dan membuat QR.");
      const { error } = await client.auth.signInWithPassword({
        email: window.HOMEBOOTH_CONFIG.adminAuthEmail,
        password,
      });
      if (error) throw error;
      $("#publish-password").value = "";
    }

    const blob = await new Promise((resolve, reject) => {
      resultCanvas.toBlob((value) => value ? resolve(value) : reject(new Error("Hasil foto tidak bisa dibuat.")), "image/jpeg", 0.98);
    });
    uploadedPath = `photobooth/${crypto.randomUUID()}.jpg`;
    button.textContent = "Upload hasil…";
    const { error: uploadError } = await client.storage.from("foto").upload(uploadedPath, blob, {
      contentType: "image/jpeg",
      upsert: false,
    });
    if (uploadError) throw uploadError;

    const publicUrl = client.storage.from("foto").getPublicUrl(uploadedPath).data.publicUrl;
    if (!publicUrl.startsWith("https://")) throw new Error("Supabase tidak mengembalikan URL HTTPS yang valid.");
    $("#published-link").href = publicUrl;
    $("#published-link").textContent = "Buka foto online ↗";
    $("#qr-result").hidden = false;

    try {
      await ensureQrLibrary();
      await window.QRCode.toCanvas($("#qr-canvas"), publicUrl, {
        width: 240,
        margin: 2,
        color: { dark: "#3e2632", light: "#ffffff" },
      });
      status.textContent = "QR siap! Siapa pun yang memiliki link dapat melihat foto ini.";
    } catch (error) {
      status.textContent = `Foto sudah online, tetapi QR gagal dibuat: ${error.message} Link tetap bisa dibagikan.`;
    }
    $("#publish-password").value = "";
  } catch (error) {
    if (uploadedPath && uploadedClient) {
      const { error: cleanupError } = await uploadedClient.storage.from("foto").remove([uploadedPath]);
      if (cleanupError) {
        status.textContent = `${error.message || "Upload gagal."} File di Storage mungkin perlu dihapus manual.`;
      } else {
        status.textContent = error.message || "Upload untuk QR gagal.";
      }
    } else {
      status.textContent = error.message || "Upload untuk QR gagal.";
    }
  } finally {
    $("#publish-password").value = "";
    if (uploadedClient) {
      const { error: signOutError } = await uploadedClient.auth.signOut();
      if (signOutError) {
        status.textContent = `${status.textContent} Sesi admin belum bisa ditutup; reload halaman sebelum iPad dipakai customer.`;
      }
    }
    button.disabled = false;
    button.textContent = "Upload & buat QR";
  }
}

$("#start-button").addEventListener("click", () => showStep(setupStep));
$("#setup-back").addEventListener("click", () => showStep(welcomeStep));
$("#continue-camera").addEventListener("click", async () => {
  if (!state.layout || !state.template) {
    window.alert("Pilih layout dan template yang aktif dulu, ya.");
    return;
  }
  state.photos = [];
  state.retakeIndex = null;
  $("#review-photos").replaceChildren();
  cameraStatus.textContent = "";
  showStep(cameraStep);
  try {
    await openCamera();
  } catch (error) {
    cameraStatus.textContent = error.message || "Izin kamera belum diberikan.";
  }
});
$("#capture-button").addEventListener("click", runCapture);
$("#switch-camera").addEventListener("click", async () => {
  state.facingMode = state.facingMode === "user" ? "environment" : "user";
  try {
    await openCamera();
    video.classList.toggle("mirrored", $("#mirror-camera").checked);
    cameraStatus.textContent = state.facingMode === "user" ? "Kamera depan aktif." : "Kamera belakang aktif.";
  } catch (error) {
    cameraStatus.textContent = `Gagal mengganti kamera: ${error.message}`;
  }
});
$("#mirror-camera").addEventListener("change", (event) => {
  video.classList.toggle("mirrored", event.target.checked);
});
$("#camera-back").addEventListener("click", () => {
  state.captureToken += 1;
  state.cameraToken += 1;
  state.retakeIndex = null;
  captureButton.disabled = false;
  captureButton.textContent = "Mulai foto ✨";
  $("#switch-camera").disabled = false;
  $("#mirror-camera").disabled = false;
  $("#countdown-seconds").disabled = false;
  cameraCountdown.textContent = "";
  stopCamera();
  showStep(setupStep);
});
$("#review-back").addEventListener("click", () => {
  state.photos = [];
  state.retakeIndex = null;
  $("#review-photos").replaceChildren();
  showStep(cameraStep);
  openCamera().catch((error) => {
    cameraStatus.textContent = error.message || "Kamera tidak bisa dimulai.";
  });
});
$("#retake-photo").addEventListener("click", () => {
  state.retakeIndex = state.selectedPhoto;
  cameraStatus.textContent = "";
  showStep(cameraStep);
  openCamera().then(runCapture).catch((error) => {
    state.retakeIndex = null;
    cameraStatus.textContent = error.message || "Kamera tidak bisa dimulai.";
  });
});
$("#rotate-photo").addEventListener("click", () => {
  const photo = selectedPhoto();
  if (!photo) return;
  photo.rotation = (photo.rotation + 90) % 360;
  renderReview();
});
$("#photo-filter").addEventListener("change", (event) => updateCurrentPhoto("filter", event.target.value));
$("#photo-zoom").addEventListener("input", (event) => updateCurrentPhoto("zoom", Number(event.target.value)));
$("#photo-position-x").addEventListener("input", (event) => updateCurrentPhoto("cropX", Number(event.target.value) / 100));
$("#photo-position-y").addEventListener("input", (event) => updateCurrentPhoto("cropY", Number(event.target.value) / 100));
$("#photo-brightness").addEventListener("input", (event) => updateCurrentPhoto("brightness", Number(event.target.value)));
$("#photo-contrast").addEventListener("input", (event) => updateCurrentPhoto("contrast", Number(event.target.value)));
$("#photo-saturation").addEventListener("input", (event) => updateCurrentPhoto("saturation", Number(event.target.value)));
$("#make-final").addEventListener("click", () => {
  try {
    drawFinal();
    showStep(finalStep);
  } catch (error) {
    window.alert(error.message);
  }
});
$("#final-back").addEventListener("click", () => showStep(reviewStep));
$("#print-margin").addEventListener("input", (event) => {
  $("#margin-value").value = `${event.target.value} mm`;
  if (!finalStep.hidden) drawFinal();
});
$("#orientation").addEventListener("change", () => {
  if (!finalStep.hidden) drawFinal();
});
$("#borderless-print").addEventListener("change", (event) => {
  const margin = $("#print-margin");
  if (event.target.checked) {
    state.previousPrintMargin = margin.value;
    margin.value = "0";
    margin.disabled = true;
  } else {
    margin.disabled = false;
    margin.value = state.previousPrintMargin || "4";
  }
  $("#margin-value").value = `${margin.value} mm`;
  if (!finalStep.hidden) drawFinal();
});
$("#print-button").addEventListener("click", () => {
  try {
    drawFinal();
    window.print();
  } catch (error) {
    window.alert(error.message);
  }
});
$("#download-jpg").addEventListener("click", () => {
  drawFinal();
  downloadCanvas("image/jpeg", "jpg");
});
$("#download-png").addEventListener("click", () => {
  drawFinal();
  downloadCanvas("image/png", "png");
});
$("#qr-button").addEventListener("click", () => {
  $("#qr-panel").hidden = !$("#qr-panel").hidden;
});
$("#publish-button").addEventListener("click", publishForQr);
$("#new-session").addEventListener("click", resetSession);
$("#custom-count").addEventListener("change", renderLayoutOptions);
$("#custom-arrangement").addEventListener("change", () => {
  const columns = $("#custom-arrangement").value === "strip-v" ? 1 : 2;
  $("#custom-columns").value = String(columns);
});
$("#custom-background").addEventListener("input", () => {
  if (!finalStep.hidden) drawFinal();
});
$("#custom-text").addEventListener("input", () => {
  if (!finalStep.hidden) drawFinal();
});
$("#decoration").addEventListener("change", () => {
  if (!finalStep.hidden) drawFinal();
});

window.addEventListener("pagehide", () => {
  state.captureToken += 1;
  state.cameraToken += 1;
  stopCamera();
});

renderLayoutOptions();
renderTemplateOptions();
