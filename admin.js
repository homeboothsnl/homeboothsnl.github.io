const config = window.HOMEBOOTH_CONFIG;
const loginForm = document.querySelector("#login-form");
const usernameInput = document.querySelector("#username");
const passwordInput = document.querySelector("#password");
const loginButton = document.querySelector("#login-button");
const uploadPanel = document.querySelector("#upload-panel");
const uploadForm = document.querySelector("#upload-form");
const adminStatus = document.querySelector("#admin-status");
const codeResult = document.querySelector("#code-result");
const createdCode = document.querySelector("#created-code");
const logoutButton = document.querySelector("#logout-button");
const uploadedSessions = document.querySelector("#uploaded-sessions");
const sessionsStatus = document.querySelector("#sessions-status");
const refreshSessionsButton = document.querySelector("#refresh-sessions");
const uploadButton = uploadForm.querySelector("button");
let supabase = null;

function showSession(session) {
  loginForm.hidden = Boolean(session);
  uploadPanel.hidden = !session;
  if (!session) codeResult.hidden = true;
  else loadUploadedSessions();
}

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

async function login() {
  adminStatus.textContent = "";
  if (!usernameInput.value.trim() || !passwordInput.value) {
    adminStatus.textContent = "Isi username dan password dulu, ya.";
    return;
  }
  if (!supabase) {
    adminStatus.textContent = "Layanan login belum siap. Muat ulang halaman dan coba lagi.";
    return;
  }

  loginButton.disabled = true;
  loginButton.textContent = "Sedang masuk…";
  adminStatus.textContent = "Sedang memeriksa username dan password…";
  const username = usernameInput.value.trim();

  if (username.toLowerCase() !== config.adminUsername.toLowerCase()) {
    adminStatus.textContent = "Username admin tidak cocok.";
    loginButton.disabled = false;
    loginButton.textContent = "Masuk";
    return;
  }

  try {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: config.adminAuthEmail,
      password: passwordInput.value,
    });
    if (error) throw error;
    if (!data.session) throw new Error("Login berhasil, tetapi sesi belum terbentuk. Coba muat ulang halaman.");
    usernameInput.value = "";
    passwordInput.value = "";
    showSession(data.session);
    adminStatus.textContent = "Berhasil masuk. Pilih foto yang mau diupload di bawah.";
    uploadPanel.scrollIntoView({ behavior: "smooth", block: "center" });
  } catch (error) {
    adminStatus.textContent = `Gagal masuk: ${readableError(error)}`;
  } finally {
    loginButton.disabled = false;
    loginButton.textContent = "Masuk";
  }
}

loginButton.addEventListener("click", login);
[usernameInput, passwordInput].forEach((input) => {
  input.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      loginButton.click();
    }
  });
});

logoutButton.addEventListener("click", async () => {
  adminStatus.textContent = "";
  const { error } = await supabase.auth.signOut();
  if (error) adminStatus.textContent = `Gagal keluar: ${readableError(error)}`;
});

function formatCreatedAt(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Tanggal tidak tersedia";
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function renderUploadedSessions(sessions) {
  uploadedSessions.replaceChildren();

  sessions.forEach((session) => {
    const card = document.createElement("article");
    card.className = "uploaded-session";

    const header = document.createElement("div");
    header.className = "uploaded-session-header";
    const code = document.createElement("strong");
    code.className = "uploaded-code";
    code.textContent = session.kode;
    header.append(code);

    const metadata = document.createElement("p");
    metadata.className = "uploaded-meta";
    const files = Array.isArray(session.files) ? session.files : [];
    metadata.textContent = `${files.length} foto · ${formatCreatedAt(session.dibuat)}`;
    const addPhotoButton = document.createElement("button");
    addPhotoButton.className = "button button-soft session-add-button";
    addPhotoButton.type = "button";
    addPhotoButton.textContent = "Tambah foto";

    const fileInput = document.createElement("input");
    fileInput.className = "session-file-input";
    fileInput.type = "file";
    fileInput.accept = "image/*";
    fileInput.multiple = true;
    fileInput.tabIndex = -1;
    fileInput.setAttribute("aria-label", `Pilih foto tambahan untuk kode ${session.kode}`);

    const sessionStatus = document.createElement("p");
    sessionStatus.className = "uploaded-meta session-status";
    sessionStatus.setAttribute("role", "status");
    sessionStatus.setAttribute("aria-live", "polite");

    addPhotoButton.addEventListener("click", () => fileInput.click());
    fileInput.addEventListener("change", async () => {
      const selectedFiles = Array.from(fileInput.files || []);
      if (selectedFiles.length === 0) return;
      await appendPhotosToSession(session.kode, selectedFiles, addPhotoButton, sessionStatus);
      fileInput.value = "";
    });

    card.append(header, metadata, addPhotoButton, fileInput, sessionStatus);

    const photos = document.createElement("div");
    photos.className = "session-photos";
    files.forEach((path, index) => {
      if (typeof path !== "string" || !path) return;
      const image = document.createElement("img");
      image.className = "session-photo";
      image.src = supabase.storage.from("foto").getPublicUrl(path).data.publicUrl;
      image.alt = `Foto ${index + 1} untuk kode ${session.kode}`;
      image.loading = "lazy";
      image.decoding = "async";
      photos.append(image);
    });
    if (photos.childElementCount > 0) card.append(photos);
    uploadedSessions.append(card);
  });
}

async function appendPhotosToSession(code, files, button, status) {
  if (files.some((file) => !file.type.startsWith("image/"))) {
    status.textContent = "Semua file harus berupa gambar.";
    return;
  }

  const uploadedPaths = [];
  button.disabled = true;
  button.textContent = "Sedang upload…";
  status.textContent = "";

  try {
    for (const file of files) {
      const path = `${crypto.randomUUID()}.${fileExtension(file)}`;
      const { error } = await supabase.storage.from("foto").upload(path, file, {
        contentType: file.type,
        upsert: false,
      });
      if (error) throw error;
      uploadedPaths.push(path);
    }

    const { data: currentSession, error: readError } = await supabase
      .from("sesi")
      .select("files")
      .eq("kode", code)
      .maybeSingle();
    if (readError) throw readError;
    if (!currentSession) throw new Error("Kode galeri tidak ditemukan. Muat ulang daftar lalu coba lagi.");

    const existingPaths = Array.isArray(currentSession.files) ? currentSession.files : [];
    const { data: updatedSession, error: updateError } = await supabase
      .from("sesi")
      .update({ files: [...existingPaths, ...uploadedPaths] })
      .eq("kode", code)
      .select("kode")
      .maybeSingle();
    if (updateError) throw updateError;
    if (!updatedSession) {
      throw new Error("Data galeri tidak berubah. Pastikan izin update admin sudah diaktifkan.");
    }

    await loadUploadedSessions();
    sessionsStatus.textContent = `${files.length} foto berhasil ditambahkan ke kode ${code}.`;
  } catch (error) {
    try {
      await removeUploadedFiles(uploadedPaths);
    } catch (cleanupError) {
      status.textContent = `${readableError(error)} ${readableError(cleanupError)}`;
      return;
    }
    status.textContent = `Foto gagal ditambahkan: ${readableError(error)}`;
  } finally {
    button.disabled = false;
    button.textContent = "Tambah foto";
  }
}

async function loadUploadedSessions() {
  if (!supabase) return;
  refreshSessionsButton.disabled = true;
  sessionsStatus.textContent = "Memuat daftar upload…";

  try {
    const { data, error } = await supabase
      .from("sesi")
      .select("kode, files, dibuat")
      .order("dibuat", { ascending: false });
    if (error) throw error;
    if (!Array.isArray(data)) throw new Error("Respons daftar upload belum bisa dibaca.");

    renderUploadedSessions(data);
    sessionsStatus.textContent = data.length
      ? `${data.length} galeri tersimpan.`
      : "Belum ada galeri yang diupload.";
  } catch (error) {
    sessionsStatus.textContent = `Daftar upload gagal dimuat: ${readableError(error)}`;
  } finally {
    refreshSessionsButton.disabled = false;
  }
}

refreshSessionsButton.addEventListener("click", loadUploadedSessions);

function makeCode() {
  return String(Math.floor(Math.random() * 10000)).padStart(4, "0");
}

function fileExtension(file) {
  const extension = file.name.split(".").pop()?.toLowerCase() || "jpg";
  return /^[a-z0-9]{1,8}$/.test(extension) ? extension : "jpg";
}

async function removeUploadedFiles(paths) {
  if (paths.length === 0) return;
  const { error } = await supabase.storage.from("foto").remove(paths);
  if (error) throw new Error(`Data gagal disimpan dan foto juga gagal dibersihkan: ${readableError(error)}`);
}

uploadForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  adminStatus.textContent = "";
  codeResult.hidden = true;
  const files = Array.from(document.querySelector("#photo-files").files || []);
  if (files.length === 0) {
    adminStatus.textContent = "Pilih minimal satu foto dulu, ya.";
    return;
  }
  if (files.some((file) => !file.type.startsWith("image/"))) {
    adminStatus.textContent = "Semua file harus berupa gambar.";
    return;
  }

  uploadButton.disabled = true;
  uploadButton.textContent = "Sedang upload…";
  const uploadedPaths = [];

  try {
    for (const file of files) {
      const path = `${crypto.randomUUID()}.${fileExtension(file)}`;
      const { error } = await supabase.storage.from("foto").upload(path, file, {
        contentType: file.type,
        upsert: false,
      });
      if (error) throw error;
      uploadedPaths.push(path);
    }

    let savedCode = "";
    for (let attempt = 0; attempt < 1000; attempt += 1) {
      const candidate = makeCode();
      const { error } = await supabase.from("sesi").insert({
        kode: candidate,
        files: uploadedPaths,
      });

      if (!error) {
        savedCode = candidate;
        break;
      }
      if (error.code !== "23505") throw error;
    }

    if (!savedCode) throw new Error("Belum berhasil membuat kode unik. Coba upload lagi ya.");
    createdCode.textContent = savedCode;
    codeResult.hidden = false;
    uploadForm.reset();
    await loadUploadedSessions();
    adminStatus.textContent = "Berhasil! Kode galeri siap dibagikan.";
  } catch (error) {
    try {
      await removeUploadedFiles(uploadedPaths);
    } catch (cleanupError) {
      adminStatus.textContent = `${readableError(error)} ${readableError(cleanupError)}`;
      return;
    }
    adminStatus.textContent = `Upload belum berhasil: ${readableError(error)}`;
  } finally {
    uploadButton.disabled = false;
    uploadButton.textContent = "Upload & buat kode";
  }
});

async function initialize() {
  if (!config) {
    adminStatus.textContent = "Konfigurasi Supabase belum termuat. Muat ulang halaman atau hubungi admin situs.";
    return;
  }

  try {
    const createClient = await loadSupabaseClient();
    supabase = createClient(config.supabaseUrl, config.publishableKey);
    supabase.auth.onAuthStateChange((_event, session) => showSession(session));
    const { data, error } = await supabase.auth.getSession();
    if (error) throw error;
    showSession(data.session);
    adminStatus.textContent = "";
    loginButton.disabled = false;
  } catch (error) {
    adminStatus.textContent = `Gagal memuat layanan login: ${readableError(error)}`;
    loginButton.disabled = true;
  }
}

initialize();
