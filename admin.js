// UNIPRO MEDIA — Administration Supabase
// Ne jamais mettre une clé secrète/service_role dans ce fichier.
const SUPABASE_URL = "https://wjxtkcvnubtewhxrwtsh.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_aDP4tIbP9s4yVrvselssDA_EsBpDnzE";

const $ = (id) => document.getElementById(id);
let db;
let currentUser = null;

function showMessage(id, text, success = false) {
  const el = $(id);
  if (!el) return;
  el.textContent = text;
  el.classList.toggle("success", success);
}

async function setLoggedIn(user) {
  currentUser = null;
  setLoggedOut();
  $("logoutBtn").classList.remove("hidden");
  showMessage("loginMessage", "Vérification des droits administrateur…");

  try {
    const { data: adminRecord, error } = await db
      .from("admin_users")
      .select("user_id")
      .eq("user_id", user.id)
      .maybeSingle();

    if (error) throw error;

    if (!adminRecord) {
      $("logoutBtn").classList.add("hidden");
      showMessage("loginMessage", "Accès refusé : ce compte n’est pas autorisé à administrer UNIPRO MEDIA.");
      return;
    }

    currentUser = user;
    $("loginPanel").classList.add("hidden");
    $("dashboard").classList.remove("hidden");
    $("logoutBtn").classList.remove("hidden");

    showMessage("loginMessage", "");

    await Promise.all([
      loadArticles(),
      loadAdvertisements(),
      loadVideos()
    ]);

  } catch (error) {
    currentUser = null;
    setLoggedOut();
    $("logoutBtn").classList.add("hidden");
    showMessage("loginMessage", "Impossible de vérifier les droits administrateur : " + (error.message || error));
    console.error(error);
  }
}

function setLoggedOut() {
  currentUser = null;
  $("dashboard").classList.add("hidden");
  $("logoutBtn").classList.add("hidden");
  $("loginPanel").classList.remove("hidden");
}

function slugify(value) {
  return value.toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "") + "-" + Date.now().toString().slice(-6);
}


// ======================================
// GESTION DES ARTICLES
// ======================================

function resetForm() {
  $("articleForm").reset();
  $("articleId").value = "";
  $("formTitle").textContent = "Nouvel article";
  $("status").value = "draft";
  showMessage("formMessage", "");
}

async function login(event) {
  event.preventDefault();

  const button = $("loginBtn");
  button.disabled = true;

  showMessage("loginMessage", "Connexion en cours…");

  try {
    const email = $("email").value.trim();
    const password = $("password").value;

    const captchaToken = $("loginForm")
      .querySelector('[name="cf-turnstile-response"]')?.value;

    if (!captchaToken) {
      showMessage("loginMessage", "Veuillez compléter la vérification Cloudflare avant de vous connecter.");
      return;
    }

    const { data, error } = await db.auth.signInWithPassword({
      email,
      password,
      options: { captchaToken }
    });

    if (error) {
      showMessage("loginMessage", "Connexion impossible : " + error.message);
      return;
    }

    if (!data.user) {
      showMessage("loginMessage", "Connexion non confirmée. Vérifiez votre compte Supabase.");
      return;
    }

    await setLoggedIn(data.user);

  } catch (error) {
    showMessage("loginMessage", "Erreur technique : " + (error?.message || "impossible de joindre Supabase."));
    console.error(error);

  } finally {
    button.disabled = false;
    if (window.turnstile) window.turnstile.reset();
  }
}

async function logout() {
  try {
    const { error } = await db.auth.signOut();

    if (error) throw error;

    setLoggedOut();
    $("loginForm").reset();

    showMessage("loginMessage", "Vous êtes déconnecté.", true);

  } catch (error) {
    alert("Déconnexion impossible : " + error.message);
  }
}

async function saveArticle(event) {
  event.preventDefault();

  if (!currentUser) {
    showMessage("formMessage", "Reconnectez-vous pour enregistrer un article.");
    return;
  }

  const id = $("articleId").value;
  const title = $("title_fr").value.trim();
  const chosenDate = $("published_at").value;

  const payload = {
    title_fr: title,
    title_ht: $("title_ht").value.trim() || null,
    excerpt: $("excerpt").value.trim() || null,
    content_fr: $("content_fr").value.trim() || null,
    content_ht: $("content_ht").value.trim() || null,
    category: $("category").value.trim() || null,
    author_name: $("author_name").value.trim(),
    published_at: chosenDate
      ? new Date(chosenDate).toISOString()
      : new Date().toISOString(),
    image_url: $("image_url").value.trim() || null,
    status: $("status").value,
    featured: $("featured").checked,
    author_id: currentUser.id,
    updated_at: new Date().toISOString()
  };

  if (!id) payload.slug = slugify(title);

  showMessage("formMessage", "Enregistrement en cours…");

  try {
    let result;

    if (id) {
      result = await db.from("articles")
        .update(payload)
        .eq("id", id)
        .eq("author_id", currentUser.id);
    } else {
      result = await db.from("articles").insert(payload);
    }

    if (result.error) {
      showMessage("formMessage", "Erreur Supabase : " + result.error.message);
      console.error(result.error);
      return;
    }

    showMessage("formMessage", "Article enregistré avec succès.", true);

    resetForm();
    await loadArticles();

  } catch (error) {
    showMessage("formMessage", "Erreur technique : " + error.message);
    console.error(error);
  }
}

async function loadArticles() {
  if (!currentUser) return;

  $("articlesList").innerHTML = "<p class='muted'>Chargement…</p>";

  try {
    const { data, error } = await db.from("articles")
      .select("*")
      .eq("author_id", currentUser.id)
      .order("created_at", { ascending: false });

    if (error) throw error;

    if (!data || data.length === 0) {
      $("articlesList").innerHTML = "<p class='muted'>Aucun article pour le moment.</p>";
      return;
    }

    $("articlesList").innerHTML = "";

    data.forEach((article) => {
      const row = document.createElement("div");
      row.className = "article";

      const info = document.createElement("div");

      const title = document.createElement("h3");
      title.textContent = article.title_fr || "Article sans titre";

      const meta = document.createElement("small");

      const date = article.published_at
        ? new Date(article.published_at).toLocaleString("fr-FR")
        : "";

      meta.textContent =
        `${article.author_name || "Auteur non précisé"} · ${date} · ${article.category || "Sans catégorie"} · ${article.status === "published" ? "Publié" : "Brouillon"}`;

      info.append(title, meta);

      const actions = document.createElement("div");
      actions.className = "article-actions";

      const edit = document.createElement("button");
      edit.type = "button";
      edit.className = "button ghost";
      edit.textContent = "Modifier";
      edit.addEventListener("click", () => editArticle(article));

      const del = document.createElement("button");
      del.type = "button";
      del.className = "button ghost";
      del.textContent = "Supprimer";
      del.addEventListener("click", () => deleteArticle(article));

      actions.append(edit, del);
      row.append(info, actions);

      $("articlesList").append(row);
    });

  } catch (error) {
    $("articlesList").textContent =
      "Impossible de charger les articles : " + error.message;

    console.error(error);
  }
}

function editArticle(article) {
  $("articleId").value = article.id;

  [
    "title_fr",
    "title_ht",
    "excerpt",
    "content_fr",
    "content_ht",
    "category",
    "author_name",
    "image_url",
    "status"
  ].forEach((key) => {
    $(key).value = article[key] ?? "";
  });

  if (article.published_at) {
    const d = new Date(article.published_at);

    $("published_at").value =
      new Date(d.getTime() - d.getTimezoneOffset() * 60000)
        .toISOString().slice(0, 16);
  } else {
    $("published_at").value = "";
  }

  $("featured").checked = Boolean(article.featured);
  $("formTitle").textContent = "Modifier l’article";

  showMessage("formMessage", "Modifiez les champs puis enregistrez.");

  window.scrollTo({ top: 0, behavior: "smooth" });
}

async function deleteArticle(article) {
  if (!confirm(`Supprimer « ${article.title_fr} » ? Cette action est définitive.`)) {
    return;
  }

  const { error } = await db.from("articles")
    .delete()
    .eq("id", article.id)
    .eq("author_id", currentUser.id);

  if (error) {
    alert("Suppression impossible : " + error.message);
  } else {
    await loadArticles();
  }
}


// ======================================
// GESTION DES PUBLICITÉS
// ======================================

let editingAdImageUrl = null;

function resetAdForm() {
  $("adForm").reset();
  $("adId").value = "";
  editingAdImageUrl = null;
  $("adActive").checked = true;
  $("adPreview").textContent = "Aucune nouvelle image sélectionnée.";
  $("saveAdBtn").textContent = "Enregistrer la publicité";

  showMessage("adMessage", "");
}

$("adImage").addEventListener("change", () => {
  const file = $("adImage").files[0];
  const preview = $("adPreview");

  preview.innerHTML = "";

  if (!file) {
    preview.textContent = "Aucune nouvelle image sélectionnée.";
    return;
  }

  if (!file.type.startsWith("image/")) {
    preview.textContent = "Veuillez choisir un fichier image.";
    $("adImage").value = "";
    return;
  }

  if (file.size > 5 * 1024 * 1024) {
    preview.textContent = "L’image dépasse 5 Mo. Choisissez un fichier plus léger.";
    $("adImage").value = "";
    return;
  }

  const img = document.createElement("img");
  img.src = URL.createObjectURL(file);
  img.alt = "Aperçu de l’image";

  preview.append("Aperçu : ", img);
});

async function uploadAdImage(file) {
  const safeName = file.name.normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9._-]/g, "-");

  const path = `${Date.now()}-${crypto.randomUUID()}-${safeName}`;

  const { data, error } = await db.storage
    .from("advertisements")
    .upload(path, file, {
      cacheControl: "3600",
      upsert: false,
      contentType: file.type
    });

  if (error) throw error;

  return db.storage.from("advertisements")
    .getPublicUrl(data.path).data.publicUrl;
}

async function saveAdvertisement(event) {
  event.preventDefault();

  if (!currentUser) {
    return showMessage("adMessage", "Reconnectez-vous pour gérer les publicités.");
  }

  const file = $("adImage").files[0];

  if (file && (
    file.size > 5 * 1024 * 1024 ||
    !file.type.startsWith("image/")
  )) {
    return showMessage("adMessage", "Image invalide : choisissez une image de 5 Mo maximum.");
  }

  const button = $("saveAdBtn");
  button.disabled = true;

  showMessage("adMessage", "Enregistrement de la publicité…");

  try {
    let imageUrl = editingAdImageUrl;

    if (file) {
      imageUrl = await uploadAdImage(file);
    }

    const payload = {
      business_name: $("adBusiness").value.trim(),
      ad_text: $("adText").value.trim() || null,
      image_url: imageUrl || null,
      target_url: $("adUrl").value.trim() || null,
      is_active: $("adActive").checked
    };

    const id = $("adId").value;

    const result = id
      ? await db.from("advertisements").update(payload).eq("id", id)
      : await db.from("advertisements").insert(payload);

    if (result.error) throw result.error;

    showMessage("adMessage", "Publicité enregistrée avec succès.", true);

    resetAdForm();
    await loadAdvertisements();

  } catch (error) {
    console.error("Erreur publicité:", error);

    showMessage(
      "adMessage",
      "Impossible d’enregistrer : " + (error.message || error)
    );

  } finally {
    button.disabled = false;
  }
}

async function loadAdvertisements() {
  const list = $("adsList");

  if (!list || !currentUser) return;

  list.textContent = "Chargement des publicités…";

  try {
    const { data, error } = await db.from("advertisements")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) throw error;

    list.innerHTML = "";

    if (!data || !data.length) {
      list.innerHTML = '<p class="muted">Aucune publicité enregistrée.</p>';
      return;
    }

    data.forEach(ad => {
      const row = document.createElement("div");
      row.className = "ad-row";

      const info = document.createElement("div");
      info.className = "ad-row-info";

      if (ad.image_url) {
        const img = document.createElement("img");
        img.src = ad.image_url;
        img.alt = "Image publicitaire";
        info.appendChild(img);
      }

      const details = document.createElement("div");

      const name = document.createElement("strong");
      name.textContent = ad.business_name;

      const meta = document.createElement("small");
      meta.textContent =
        `${ad.is_active ? "Active" : "Désactivée"} · ${ad.ad_text || "Sans texte"}`;

      details.append(name, meta);
      info.appendChild(details);

      const actions = document.createElement("div");
      actions.className = "article-actions";

      const edit = document.createElement("button");
      edit.type = "button";
      edit.className = "button ghost";
      edit.textContent = "Modifier";

      edit.addEventListener("click", () => {
        $("adId").value = ad.id;
        $("adBusiness").value = ad.business_name || "";
        $("adText").value = ad.ad_text || "";
        $("adUrl").value = ad.target_url || "";

        $("adActive").checked = Boolean(ad.is_active);
        editingAdImageUrl = ad.image_url || null;

        $("adImage").value = "";
        $("adPreview").innerHTML = "";

        if (ad.image_url) {
          const img = document.createElement("img");
          img.src = ad.image_url;
          img.alt = "Image actuelle";
          $("adPreview").append("Image actuelle : ", img);
        } else {
          $("adPreview").textContent = "Aucune image associée.";
        }

        $("saveAdBtn").textContent = "Mettre à jour la publicité";

        showMessage("adMessage", "Modifiez les informations puis enregistrez.");

        $("adsPanel").scrollIntoView({ behavior: "smooth" });
      });

      const toggle = document.createElement("button");
      toggle.type = "button";
      toggle.className = "button ghost";
      toggle.textContent = ad.is_active ? "Désactiver" : "Activer";

      toggle.addEventListener("click", async () => {
        const { error } = await db.from("advertisements")
          .update({ is_active: !ad.is_active })
          .eq("id", ad.id);

        if (error) {
          alert("Modification impossible : " + error.message);
        } else {
          loadAdvertisements();
        }
      });

      const del = document.createElement("button");
      del.type = "button";
      del.className = "button ghost";
      del.textContent = "Supprimer";

      del.addEventListener("click", async () => {
        if (!confirm(`Supprimer la publicité « ${ad.business_name} » ?`)) {
          return;
        }

        const { error } = await db.from("advertisements")
          .delete()
          .eq("id", ad.id);

        if (error) {
          alert("Suppression impossible : " + error.message);
        } else {
          loadAdvertisements();
        }
      });

      actions.append(edit, toggle, del);
      row.append(info, actions);
      list.appendChild(row);
    });

  } catch (error) {
    list.textContent =
      "Impossible de charger les publicités : " + error.message;

    console.error(error);
  }
}


// ======================================
// GESTION DES VIDÉOS — UNIPRO TV
// ======================================

const MAX_VIDEO_SIZE = 50 * 1024 * 1024;
let editingVideoStoragePath = null;

function resetVideoForm() {
  const form = $("videoForm");

  if (!form) return;

  form.reset();

  $("videoId").value = "";
  $("videoStoragePath").value = "";
  $("videoStatus").value = "draft";
  $("videoType").value = "upload";

  editingVideoStoragePath = null;

  $("videoPreview").textContent = "Aucun fichier sélectionné.";
  $("saveVideoBtn").textContent = "Enregistrer la vidéo";

  toggleVideoType();

  showMessage("videoMessage", "");
}

function toggleVideoType() {
  if (!$("videoType")) return;

  const isYoutube = $("videoType").value === "youtube";

  $("videoUploadGroup").hidden = isYoutube;
  $("videoYoutubeGroup").hidden = !isYoutube;
}

function getYouTubeId(value) {
  try {
    const url = new URL(value);

    if (url.hostname.includes("youtu.be")) {
      return url.pathname.split("/").filter(Boolean)[0] || null;
    }

    if (url.hostname.includes("youtube.com")) {
      if (url.pathname === "/watch") {
        return url.searchParams.get("v");
      }

      const parts = url.pathname.split("/").filter(Boolean);

      if (["embed", "shorts", "live"].includes(parts[0])) {
        return parts[1] || null;
      }
    }

  } catch (_) {}

  return null;
}

async function uploadVideoFile(file) {
  const safeName = file.name.normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9._-]/g, "-");

  const path = `${Date.now()}-${crypto.randomUUID()}-${safeName}`;

  const { data, error } = await db.storage
    .from("videos")
    .upload(path, file, {
      cacheControl: "3600",
      upsert: false,
      contentType: file.type || "video/mp4"
    });

  if (error) throw error;

  const { data: publicData } = db.storage
    .from("videos")
    .getPublicUrl(data.path);

  return {
    path: data.path,
    url: publicData.publicUrl
  };
}

async function saveVideo(event) {
  event.preventDefault();

  if (!currentUser) {
    return showMessage("videoMessage", "Reconnectez-vous pour gérer les vidéos.");
  }

  const button = $("saveVideoBtn");
  const id = $("videoId").value;
  const type = $("videoType").value;
  const file = $("videoFile").files[0];
  const youtubeUrl = $("videoYoutubeUrl").value.trim();

  button.disabled = true;

  showMessage("videoMessage", "Enregistrement de la vidéo en cours…");

  try {
    let videoUrl = "";
    let storagePath = editingVideoStoragePath ||
      $("videoStoragePath").value || null;

    let thumbnailUrl = $("videoThumbnail").value.trim() || null;

    if (type === "youtube") {
      const youtubeId = getYouTubeId(youtubeUrl);

      if (!youtubeId) {
        throw new Error("Veuillez saisir une adresse YouTube valide.");
      }

      videoUrl = `https://www.youtube.com/watch?v=${youtubeId}`;

      if (!thumbnailUrl) {
        thumbnailUrl = `https://img.youtube.com/vi/${youtubeId}/hqdefault.jpg`;
      }

      storagePath = null;

    } else {
      if (file) {
        if (!file.type.startsWith("video/")) {
          throw new Error("Choisissez un fichier vidéo valide.");
        }

        if (file.size > MAX_VIDEO_SIZE) {
          throw new Error("La vidéo dépasse la limite de 50 Mo.");
        }

        const uploaded = await uploadVideoFile(file);

        videoUrl = uploaded.url;
        storagePath = uploaded.path;

      } else if (id && editingVideoStoragePath) {
        videoUrl = $("videoForm").dataset.currentVideoUrl || "";

      } else {
        throw new Error("Veuillez choisir un fichier vidéo à téléverser.");
      }

      if (!videoUrl) {
        throw new Error("Le fichier vidéo est introuvable. Sélectionnez-le à nouveau.");
      }
    }

    const payload = {
      title: $("videoTitle").value.trim(),
      description: $("videoDescription").value.trim() || null,
      author_name: $("videoAuthor").value.trim() || null,
      video_type: type,
      video_url: videoUrl,
      thumbnail_url: thumbnailUrl,
      storage_path: storagePath,
      status: $("videoStatus").value,
      published_at: new Date().toISOString()
    };

    const result = id
      ? await db.from("videos").update(payload).eq("id", id)
      : await db.from("videos").insert(payload);

    if (result.error) throw result.error;

    const oldPath = editingVideoStoragePath;

    if (oldPath && type === "upload" && file && oldPath !== storagePath) {
      const { error: removeError } = await db.storage
        .from("videos")
        .remove([oldPath]);

      if (removeError) {
        console.warn("Ancien fichier non supprimé:", removeError.message);
      }
    }

    showMessage("videoMessage", "Vidéo enregistrée avec succès.", true);

    resetVideoForm();

    await loadVideos();

  } catch (error) {
    console.error("Erreur enregistrement vidéo:", error);

    showMessage(
      "videoMessage",
      "Impossible d’enregistrer la vidéo : " + (error.message || error)
    );

  } finally {
    button.disabled = false;
  }
}

async function loadVideos() {
  const list = $("videosList");

  if (!list || !currentUser) return;

  list.textContent = "Chargement des vidéos…";

  try {
    const { data, error } = await db.from("videos")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) throw error;

    list.innerHTML = "";

    if (!data || !data.length) {
      list.innerHTML = '<p class="muted">Aucune vidéo enregistrée.</p>';
      return;
    }

    data.forEach((video) => {
      const row = document.createElement("div");
      row.className = "article";

      const info = document.createElement("div");

      const title = document.createElement("h3");
      title.textContent = video.title || "Vidéo sans titre";

      const meta = document.createElement("small");

      meta.textContent =
        `${video.video_type === "youtube" ? "YouTube" : "Fichier vidéo"} · ${video.status === "published" ? "Publié" : "Brouillon"} · ${video.author_name || "Auteur non précisé"}`;

      info.append(title, meta);

      const actions = document.createElement("div");
      actions.className = "article-actions";

      const edit = document.createElement("button");
      edit.type = "button";
      edit.className = "button ghost";
      edit.textContent = "Modifier";
      edit.addEventListener("click", () => editVideo(video));

      const del = document.createElement("button");
      del.type = "button";
      del.className = "button ghost";
      del.textContent = "Supprimer";
      del.addEventListener("click", () => deleteVideo(video));

      actions.append(edit, del);

      row.append(info, actions);

      list.append(row);
    });

  } catch (error) {
    list.textContent =
      "Impossible de charger les vidéos : " + error.message;

    console.error("Erreur chargement vidéos:", error);
  }
}

function editVideo(video) {
  $("videoId").value = video.id;

  $("videoTitle").value = video.title || "";
  $("videoAuthor").value = video.author_name || "";
  $("videoType").value = video.video_type || "upload";
  $("videoStatus").value = video.status || "draft";
  $("videoDescription").value = video.description || "";
  $("videoThumbnail").value = video.thumbnail_url || "";

  $("videoYoutubeUrl").value =
    video.video_type === "youtube" ? video.video_url : "";

  $("videoFile").value = "";

  editingVideoStoragePath = video.storage_path || null;
  $("videoStoragePath").value = video.storage_path || "";

  $("videoForm").dataset.currentVideoUrl = video.video_url || "";

  $("videoPreview").textContent =
    video.video_type === "youtube"
      ? "Vidéo YouTube actuelle."
      : "Fichier vidéo actuel conservé si aucun nouveau fichier n’est choisi.";

  $("saveVideoBtn").textContent = "Mettre à jour la vidéo";

  toggleVideoType();

  showMessage("videoMessage", "Modifiez les informations puis enregistrez.");

  $("videosPanel").scrollIntoView({ behavior: "smooth" });
}

async function deleteVideo(video) {
  if (!confirm(`Supprimer la vidéo « ${video.title} » ? Cette action est définitive.`)) {
    return;
  }

  try {
    const { error } = await db.from("videos")
      .delete()
      .eq("id", video.id);

    if (error) throw error;

    if (video.storage_path) {
      const { error: storageError } = await db.storage
        .from("videos")
        .remove([video.storage_path]);

      if (storageError) {
        console.warn("Fichier Storage non supprimé:", storageError.message);
      }
    }

    await loadVideos();

  } catch (error) {
    alert("Suppression impossible : " + error.message);
  }
}


// ======================================
// INITIALISATION
// ======================================

document.addEventListener("DOMContentLoaded", async () => {

  if (!window.supabase || !window.supabase.createClient) {
    showMessage(
      "loginMessage",
      "La bibliothèque Supabase ne s’est pas chargée. Vérifiez votre connexion Internet puis rechargez la page."
    );
    return;
  }

  db = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_PUBLISHABLE_KEY
  );

  $("loginForm").addEventListener("submit", login);
  $("logoutBtn").addEventListener("click", logout);

  $("articleForm").addEventListener("submit", saveArticle);

  $("newArticleBtn").addEventListener("click", () => {
    resetForm();
    window.scrollTo({ top: 0, behavior: "smooth" });
  });

  $("cancelEditBtn").addEventListener("click", resetForm);
  $("refreshBtn").addEventListener("click", loadArticles);

  $("adForm").addEventListener("submit", saveAdvertisement);
  $("cancelAdBtn").addEventListener("click", resetAdForm);
  $("refreshAdsBtn").addEventListener("click", loadAdvertisements);

  // Événements des vidéos
  $("videoForm").addEventListener("submit", saveVideo);
  $("videoType").addEventListener("change", toggleVideoType);
  $("cancelVideoBtn").addEventListener("click", resetVideoForm);
  $("refreshVideosBtn").addEventListener("click", loadVideos);

  $("videoFile").addEventListener("change", () => {
    const file = $("videoFile").files[0];

    if (!file) {
      $("videoPreview").textContent = "Aucun fichier sélectionné.";
      return;
    }

    if (file.size > MAX_VIDEO_SIZE) {
      showMessage("videoMessage", "La vidéo dépasse la limite de 50 Mo.");
      $("videoFile").value = "";
      return;
    }

    $("videoPreview").textContent =
      `Fichier sélectionné : ${file.name} (${(file.size / 1024 / 1024).toFixed(1)} Mo)`;

    showMessage("videoMessage", "");
  });

  toggleVideoType();

  try {
    const { data, error } = await db.auth.getSession();

    if (error) throw error;

    if (data.session?.user) {
      await setLoggedIn(data.session.user);
    }

  } catch (error) {
    showMessage("loginMessage", "Impossible de vérifier la session : " + error.message);
    console.error(error);
  }
});
