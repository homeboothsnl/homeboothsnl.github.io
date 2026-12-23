const config = window.HOMEBOOTH_CONFIG;
const codeForm = document.querySelector("#code-form");
const codeInput = document.querySelector("#photo-code");
const lookupStatus = document.querySelector("#lookup-status");
const gallerySection = document.querySelector("#gallery-section");
const photoGrid = document.querySelector("#photo-grid");
const photoCount = document.querySelector("#photo-count");
const submitButton = codeForm.querySelector("button");
let supabase = null;

function readableError(error) {
  return error?.message || "Ada kendala. Coba lagi sebentar ya.";
}

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    const timeout = window.setTimeout(() => {
      script.remove();
      reject(new Error("Waktu memuat CDN habis."));
    }, 6000);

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

function withTimeout(promise, milliseconds) {
  return new Promise((resolve, reject) => {
    const timeout = window.setTimeout(() => reject(new Error("Waktu memuat CDN habis.")), milliseconds);
    promise.then(
      (value) => {
        window.clearTimeout(timeout);
        resolve(value);
      },
      (error) => {
        window.clearTimeout(timeout);
        reject(error);
      },
    );
  });
}

async function loadSupabaseClient() {
  if (window.supabase?.createClient) return window.supabase.createClient;

  const cdns = [
    async () => (await import("https://esm.sh/@supabase/supabase-js@2?bundle")).createClient,
    async () => {
      await loadScript("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2");
      return window.supabase?.createClient;
    },
    async () => {
      await loadScript("https://unpkg.com/@supabase/supabase-js@2/dist/umd/supabase.js");
      return window.supabase?.createClient;
    },
  ];
  let lastError;

  for (const loadCdn of cdns) {
    try {
      const createClient = await withTimeout(loadCdn(), 6000);
      if (typeof createClient === "function") return createClient;
      lastError = new Error("Library Supabase tidak ditemukan di CDN.");
    } catch (error) {
      lastError = error;
    }
  }

  throw new Error(`Tidak bisa memuat Supabase dari CDN. ${readableError(lastError)}`);
}

codeInput.addEventListener("input", () => {
  codeInput.value = codeInput.value.replace(/\D/g, "").slice(0, 4);
});

codeForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!codeForm.reportValidity()) return;
  if (!supabase) {
    lookupStatus.textContent = "Layanan foto belum siap. Muat ulang halaman dan coba lagi ya.";
    return;
  }

  lookupStatus.textContent = "";
  gallerySection.hidden = true;
  photoGrid.replaceChildren();
  submitButton.disabled = true;
  submitButton.textContent = "Sebentar ya…";

  try {
    const { data: paths, error } = await supabase.rpc("cek_kode", {
      p_kode: codeInput.value,
    });

    if (error) {
      if (error.message.includes("LIMIT")) {
        throw new Error("Terlalu banyak percobaan. Coba lagi beberapa saat ya.");
      }
      throw error;
    }
    if (!Array.isArray(paths)) {
      throw new Error("Respons galeri belum bisa dibaca. Coba lagi sebentar ya.");
    }
    if (paths.length === 0) {
      lookupStatus.textContent = "Kodenya belum cocok nih. Cek lagi 4 angkanya, ya.";
      return;
    }

    paths.forEach((path, index) => {
      if (typeof path !== "string" || !path) return;
      const imageUrl = supabase.storage.from("foto").getPublicUrl(path).data.publicUrl;
      const card = document.createElement("article");
      card.className = "photo-card";
      const image = document.createElement("img");
      image.src = imageUrl;
      image.alt = `Foto Homebooth ${index + 1}`;
      image.loading = "lazy";
      image.decoding = "async";

      const download = document.createElement("a");
      const filename = path.split("/").pop() || `homebooth-${index + 1}.jpg`;
      download.className = "button button-download";
      download.href = supabase.storage.from("foto").getPublicUrl(path, { download: filename }).data.publicUrl;
      download.download = filename;
      download.textContent = "Download foto ↓";
      download.setAttribute("aria-label", `Download foto ${index + 1}`);

      card.append(image, download);
      photoGrid.append(card);
    });

    if (photoGrid.childElementCount === 0) {
      lookupStatus.textContent = "Belum ada foto di galeri ini. Coba hubungi kru Homebooth, ya.";
      return;
    }
    photoCount.textContent = `${photoGrid.childElementCount} foto`;
    gallerySection.hidden = false;
    gallerySection.scrollIntoView({ behavior: "smooth", block: "start" });
  } catch (error) {
    lookupStatus.textContent = readableError(error);
  } finally {
    submitButton.disabled = false;
    submitButton.innerHTML = 'Lihat foto <span aria-hidden="true">→</span>';
  }
});

async function initialize() {
  if (!config) {
    lookupStatus.textContent = "Konfigurasi Supabase belum termuat. Muat ulang halaman, ya.";
    submitButton.disabled = true;
    return;
  }

  lookupStatus.textContent = "Memuat layanan foto…";
  submitButton.disabled = true;

  try {
    const createClient = await loadSupabaseClient();
    supabase = createClient(config.supabaseUrl, config.publishableKey);
    lookupStatus.textContent = "";
    submitButton.disabled = false;
  } catch (error) {
    lookupStatus.textContent = `Gagal memuat layanan foto: ${readableError(error)}`;
    submitButton.disabled = true;
  }
}

initialize();
