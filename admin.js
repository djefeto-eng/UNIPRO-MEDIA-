// UNIPRO MEDIA — Administration Supabase
// Ne jamais mettre une clé secrète/service_role dans ce fichier.

const SUPABASE_URL = "https://wjxtkcvnubtewhxrwtsh.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_aDP4tIbP9s4yVrvselssDA_EsBpDnzE";

const $ = (id) => document.getElementById(id);

let db;
let currentUser = null;
let editingAdImageUrl = null;
let editingEditorialPhotoUrl = null;


// ========================================
// MESSAGES
// ========================================

function showMessage(id, text, success = false) {
  const el = $(id);
  if (!el) return;

  el.textContent = text;
  el.classList.toggle("success", success);
}


// ========================================
// CONNEXION ADMINISTRATEUR
// ========================================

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

      showMessage(
        "loginMessage",
        "Accès refusé : ce compte n’est pas autorisé à administrer UNIPRO MEDIA."
      );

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
      loadComments(),
      loadEditorials()
    ]);

  } catch (error) {
    currentUser = null;
    setLoggedOut();

    $("logoutBtn").classList.add("hidden");

    showMessage(
      "loginMessage",
      "Impossible de vérifier les droits administrateur : " +
      (error.message || error)
    );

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
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "") +
    "-" +
    Date.now().toString().slice(-6);
}


// ========================================
// CONNEXION
// ========================================

async function login(event) {
  event.preventDefault();

  const button = $("loginBtn");
  button.disabled = true;

  showMessage("loginMessage", "Connexion en cours…");

  try {
    const email = $("email").value.trim();
    const password = $("password").value;

    const { data, error } = await db.auth.signInWithPassword({
      email,
      password
    });

    if (error) {
      showMessage("loginMessage", "Connexion impossible : " + error.message);
      return;
    }

    if (!data.user) {
      showMessage(
        "loginMessage",
        "Connexion non confirmée. Vérifiez votre compte Supabase."
      );
      return;
    }

    await setLoggedIn(data.user);

  } catch (error) {
    showMessage(
      "loginMessage",
      "Erreur technique : " +
      (error?.message || "impossible de joindre Supabase.")
    );

    console.error(error);

  } finally {
    button.disabled = false;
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


// ========================================
// GESTION DES ARTICLES
// ========================================

function resetForm() {
  $("articleForm").reset();

  $("articleId").value = "";
  $("formTitle").textContent = "Nouvel article";
  $("status").value = "draft";

  showMessage("formMessage", "");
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
      result = await db
        .from("articles")
        .update(payload)
        .eq("id", id)
        .eq("author_id", currentUser.id);
    } else {
      result = await db.from("articles").insert(payload);
    }

    if (result.error) throw result.error;

    showMessage("formMessage", "Article enregistré avec succès.", true);

    resetForm();
    await loadArticles();

  } catch (error) {
    showMessage("formMessage", "Erreur Supabase : " + error.message);
    console.error(error);
  }
}


async function loadArticles() {
  if (!currentUser) return;

  $("articlesList").textContent = "Chargement…";

  try {
    const { data, error } = await db
      .from("articles")
      .select("*")
      .eq("author_id", currentUser.id)
      .order("created_at", { ascending: false });

    if (error) throw error;

    if (!data || data.length === 0) {
      $("articlesList").textContent = "Aucun article pour le moment.";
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

      // Correction : construction du texte sans template literals.
      meta.textContent =
        (article.author_name || "Auteur non précisé") +
        " · " + date + " · " +
        (article.category || "Sans catégorie") + " · " +
        (article.status === "published" ? "Publié" : "Brouillon");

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

    $("published_at").value = new Date(
      d.getTime() - d.getTimezoneOffset() * 60000
    ).toISOString().slice(0, 16);

  } else {
    $("published_at").value = "";
  }

  $("featured").checked = Boolean(article.featured);

  $("formTitle").textContent = "Modifier l’article";

  showMessage("formMessage", "Modifiez les champs puis enregistrez.");

  window.scrollTo({ top: 0, behavior: "smooth" });
}


async function deleteArticle(article) {
  if (!confirm("Supprimer « " + article.title_fr + " » ? Cette action est définitive.")) {
    return;
  }

  const { error } = await db
    .from("articles")
    .delete()
    .eq("id", article.id)
    .eq("author_id", currentUser.id);

  if (error) {
    alert("Suppression impossible : " + error.message);
  } else {
    await loadArticles();
  }
}


// ========================================
// GESTION DES ÉDITORIAUX
// ========================================

function resetEditorialForm() {
  $("editorialForm").reset();

  $("editorialId").value = "";
  $("editorialAuthorFunction").value = "Rédacteur en chef";
  $("editorialStatus").value = "draft";

  editingEditorialPhotoUrl = null;

  $("editorialFormTitle").textContent = "Nouvel éditorial";
  $("saveEditorialBtn").textContent = "Enregistrer l’éditorial";

  $("editorialPhotoPreview").textContent =
    "Aucune nouvelle photo sélectionnée.";

  showMessage("editorialMessage", "");
}


// Aperçu de la photo du rédacteur en chef

$("editorialAuthorPhoto").addEventListener("change", () => {
  const file = $("editorialAuthorPhoto").files[0];
  const preview = $("editorialPhotoPreview");

  preview.innerHTML = "";

  if (!file) {
    preview.textContent = editingEditorialPhotoUrl
      ? "La photo actuelle sera conservée."
      : "Aucune nouvelle photo sélectionnée.";

    return;
  }

  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    preview.textContent = "Format non accepté. Choisissez JPG, PNG ou WEBP.";
    $("editorialAuthorPhoto").value = "";
    return;
  }

  if (file.size > 5 * 1024 * 1024) {
    preview.textContent = "La photo dépasse 5 Mo.";
    $("editorialAuthorPhoto").value = "";
    return;
  }

  const img = document.createElement("img");

  img.src = URL.createObjectURL(file);
  img.alt = "Aperçu du portrait du rédacteur en chef";

  preview.append("Aperçu de la photo : ", img);
});


// Téléversement de la photo dans Supabase Storage

async function uploadEditorialPhoto(file) {
  const extension = file.name.split(".").pop().toLowerCase();

  const path =
    "portraits/" +
    Date.now() +
    "-" +
    crypto.randomUUID() +
    "." +
    extension;

  const { data, error } = await db.storage
    .from("editorial-images")
    .upload(path, file, {
      cacheControl: "3600",
      upsert: false,
      contentType: file.type
    });

  if (error) throw error;

  const { data: publicData } = db.storage
    .from("editorial-images")
    .getPublicUrl(data.path);

  return publicData.publicUrl;
}


// Enregistrement d’un éditorial

async function saveEditorial(event) {
  event.preventDefault();

  if (!currentUser) {
    showMessage(
      "editorialMessage",
      "Reconnectez-vous pour gérer les éditoriaux."
    );
    return;
  }

  const button = $("saveEditorialBtn");
  const file = $("editorialAuthorPhoto").files[0];

  if (
    file &&
    (
      !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
      file.size > 5 * 1024 * 1024
    )
  ) {
    showMessage(
      "editorialMessage",
      "Photo invalide. Choisissez JPG, PNG ou WEBP de 5 Mo maximum."
    );
    return;
  }

  button.disabled = true;

  showMessage("editorialMessage", "Enregistrement de l’éditorial…");

  try {
    let photoUrl = editingEditorialPhotoUrl;

    if (file) {
      photoUrl = await uploadEditorialPhoto(file);
    }

    const chosenDate = $("editorialPublishedAt").value;

    const payload = {
      title_fr: $("editorialTitleFr").value.trim(),
      title_ht: $("editorialTitleHt").value.trim(),
      content_fr: $("editorialContentFr").value.trim(),
      content_ht: $("editorialContentHt").value.trim(),

      author_name: $("editorialAuthorName").value.trim(),
      author_function: $("editorialAuthorFunction").value.trim(),

      author_photo_url: photoUrl || null,

      published_at: chosenDate
        ? new Date(chosenDate).toISOString()
        : new Date().toISOString(),

      status: $("editorialStatus").value
    };

    const id = $("editorialId").value;

    const result = id
      ? await db
          .from("editorials")
          .update(payload)
          .eq("id", id)
      : await db
          .from("editorials")
          .insert(payload);

    if (result.error) throw result.error;

    showMessage(
      "editorialMessage",
      "Éditorial enregistré avec succès.",
      true
    );

    resetEditorialForm();

    await loadEditorials();

  } catch (error) {
    console.error(error);

    showMessage(
      "editorialMessage",
      "Impossible d’enregistrer l’éditorial : " +
      (error.message || error)
    );

  } finally {
    button.disabled = false;
  }
}


// Chargement de la liste des éditoriaux

async function loadEditorials() {
  const list = $("editorialsList");

  if (!list || !currentUser) return;

  list.textContent = "Chargement des éditoriaux…";

  try {
    const { data, error } = await db
      .from("editorials")
      .select("*")
      .order("published_at", { ascending: false });

    if (error) throw error;

    if (!data || data.length === 0) {
      list.innerHTML =
        '<p class="muted">Aucun éditorial enregistré pour le moment.</p>';
      return;
    }

    list.innerHTML = "";

    data.forEach((editorial) => {
      const row = document.createElement("div");
      row.className = "editorial-row";

      if (editorial.author_photo_url) {
        const photo = document.createElement("img");

        photo.src = editorial.author_photo_url;
        photo.alt = "Portrait du rédacteur en chef";
        photo.className = "editorial-photo-small";

        row.appendChild(photo);
      }

      const info = document.createElement("div");
      info.className = "editorial-row-info";

      const title = document.createElement("h3");
      title.textContent =
        editorial.title_fr || "Éditorial sans titre";

      const meta = document.createElement("small");

      const date = editorial.published_at
        ? new Date(editorial.published_at).toLocaleDateString("fr-FR")
        : "Date inconnue";

      const status =
        editorial.status === "published"
          ? "Publié"
          : "Brouillon";

      meta.textContent =
        (editorial.author_name || "Auteur non précisé") +
        " · " + (editorial.author_function || "") +
        " · " + date + " · " + status;

      const creoleTitle = document.createElement("p");
      creoleTitle.className = "muted";
      creoleTitle.textContent =
        editorial.title_ht || "Titre créole non renseigné";

      info.append(title, meta, creoleTitle);

      const actions = document.createElement("div");
      actions.className = "editorial-row-actions";

      const edit = document.createElement("button");
      edit.type = "button";
      edit.className = "button ghost";
      edit.textContent = "Modifier";

      edit.addEventListener("click", () => {
        editEditorial(editorial);
      });

      const del = document.createElement("button");
      del.type = "button";
      del.className = "button ghost";
      del.textContent = "Supprimer";

      del.addEventListener("click", () => {
        deleteEditorial(editorial);
      });

      actions.append(edit, del);

      row.append(info, actions);
      list.appendChild(row);
    });

  } catch (error) {
    list.textContent =
      "Impossible de charger les éditoriaux : " + error.message;

    console.error(error);
  }
}


// Modification d’un éditorial

function editEditorial(editorial) {
  $("editorialId").value = editorial.id;

  $("editorialAuthorName").value = editorial.author_name || "";
  $("editorialAuthorFunction").value =
    editorial.author_function || "Rédacteur en chef";

  $("editorialTitleFr").value = editorial.title_fr || "";
  $("editorialTitleHt").value = editorial.title_ht || "";

  $("editorialContentFr").value = editorial.content_fr || "";
  $("editorialContentHt").value = editorial.content_ht || "";

  $("editorialStatus").value = editorial.status || "draft";

  if (editorial.published_at) {
    const d = new Date(editorial.published_at);

    $("editorialPublishedAt").value = new Date(
      d.getTime() - d.getTimezoneOffset() * 60000
    ).toISOString().slice(0, 16);
  } else {
    $("editorialPublishedAt").value = "";
  }

  editingEditorialPhotoUrl = editorial.author_photo_url || null;

  $("editorialAuthorPhoto").value = "";

  const preview = $("editorialPhotoPreview");
  preview.innerHTML = "";

  if (editingEditorialPhotoUrl) {
    const img = document.createElement("img");

    img.src = editingEditorialPhotoUrl;
    img.alt = "Portrait actuel du rédacteur en chef";

    preview.append("Photo actuelle : ", img);
  } else {
    preview.textContent = "Aucune photo associée.";
  }

  $("editorialFormTitle").textContent = "Modifier l’éditorial";
  $("saveEditorialBtn").textContent = "Mettre à jour l’éditorial";

  showMessage(
    "editorialMessage",
    "Modifiez les informations puis enregistrez."
  );

  $("editorialsPanel").scrollIntoView({ behavior: "smooth" });
}


// Suppression d’un éditorial

async function deleteEditorial(editorial) {
  if (!currentUser) return;

  if (!confirm(
    "Supprimer définitivement l’éditorial « " +
    editorial.title_fr +
    " » ?"
  )) {
    return;
  }

  try {
    const { error } = await db
      .from("editorials")
      .delete()
      .eq("id", editorial.id);

    if (error) throw error;

    await loadEditorials();

  } catch (error) {
    alert("Suppression impossible : " + error.message);
    console.error(error);
  }
}


// ========================================
// MODÉRATION DES COMMENTAIRES
// ========================================

async function loadComments() {
  const list = $("commentsList");

  if (!list || !currentUser) return;

  list.textContent = "Chargement des commentaires…";

  try {
    const filter = $("commentFilter")?.value || "all";

    let query = db
      .from("comments")
      .select("*")
      .order("created_at", { ascending: false });

    if (filter !== "all") {
      query = query.eq("status", filter);
    }

    const { data: comments, error } = await query;

    if (error) throw error;

    if (!comments || comments.length === 0) {
      list.innerHTML =
        '<p class="muted">Aucun commentaire dans cette catégorie.</p>';
      return;
    }

    const articleIds = [
      ...new Set(comments.map(c => c.article_id).filter(Boolean))
    ];

    let articleTitles = {};

    if (articleIds.length) {
      const { data: articles, error: articlesError } = await db
        .from("articles")
        .select("id,title_fr")
        .in("id", articleIds);

      if (articlesError) throw articlesError;

      (articles || []).forEach(a => {
        articleTitles[String(a.id)] = a.title_fr || "Article";
      });
    }

    list.innerHTML = "";

    comments.forEach(comment => {
      const row = document.createElement("article");
      row.className = "article";

      const info = document.createElement("div");

      const author = document.createElement("h3");
      author.textContent = comment.author_name || "Lecteur";

      const meta = document.createElement("small");

      const date = comment.created_at
        ? new Date(comment.created_at).toLocaleString("fr-FR")
        : "Date inconnue";

      const status = comment.status || "pending";

      const statusLabel =
        status === "approved"
          ? "Approuvé"
          : status === "rejected"
          ? "Rejeté"
          : "En attente";

      meta.textContent =
        (articleTitles[String(comment.article_id)] || "Article associé") +
        " · " + date + " · " + statusLabel;

      const body = document.createElement("p");
      body.style.whiteSpace = "pre-wrap";
      body.textContent = comment.content || "(Commentaire vide)";

      info.append(author, meta, body);

      const actions = document.createElement("div");
      actions.className = "article-actions";

      if (status !== "approved") {
        const approve = document.createElement("button");

        approve.type = "button";
        approve.className = "button ghost";
        approve.textContent = "Approuver";

        approve.addEventListener("click", () => {
          updateCommentStatus(comment.id, "approved");
        });

        actions.appendChild(approve);
      }

      if (status !== "rejected") {
        const reject = document.createElement("button");

        reject.type = "button";
        reject.className = "button ghost";
        reject.textContent = "Rejeter";

        reject.addEventListener("click", () => {
          updateCommentStatus(comment.id, "rejected");
        });

        actions.appendChild(reject);
      }

      const del = document.createElement("button");

      del.type = "button";
      del.className = "button ghost";
      del.textContent = "Supprimer";

      del.addEventListener("click", () => {
        deleteComment(comment.id);
      });

      actions.appendChild(del);

      row.append(info, actions);
      list.appendChild(row);
    });

  } catch (error) {
    list.textContent =
      "Impossible de charger les commentaires : " +
      (error.message || error);

    console.error(error);
  }
}


async function updateCommentStatus(commentId, status) {
  if (!currentUser || !["approved", "rejected"].includes(status)) return;

  const label = status === "approved" ? "approuver" : "rejeter";

  if (!confirm("Voulez-vous " + label + " ce commentaire ?")) return;

  try {
    const { error } = await db
      .from("comments")
      .update({ status })
      .eq("id", commentId);

    if (error) throw error;

    await loadComments();

  } catch (error) {
    alert("Modification du commentaire impossible : " + error.message);
    console.error(error);
  }
}


async function deleteComment(commentId) {
  if (!currentUser) return;

  if (!confirm("Supprimer définitivement ce commentaire ?")) return;

  try {
    const { error } = await db
      .from("comments")
      .delete()
      .eq("id", commentId);

    if (error) throw error;

    await loadComments();

  } catch (error) {
    alert("Suppression du commentaire impossible : " + error.message);
    console.error(error);
  }
}


// ========================================
// GESTION DES PUBLICITÉS
// ========================================

function resetAdForm() {
  $("adForm").reset();

  $("adId").value = "";
  editingAdImageUrl = null;

  $("adActive").checked = true;

  $("adPreview").textContent =
    "Aucune nouvelle image sélectionnée.";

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
    preview.textContent =
      "L’image dépasse 5 Mo. Choisissez un fichier plus léger.";

    $("adImage").value = "";
    return;
  }

  const img = document.createElement("img");

  img.src = URL.createObjectURL(file);
  img.alt = "Aperçu de l’image";

  preview.append("Aperçu : ", img);
});


async function uploadAdImage(file) {
  const safeName = file.name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9._-]/g, "-");

  const path =
    Date.now() +
    "-" +
    crypto.randomUUID() +
    "-" +
    safeName;

  const { data, error } = await db.storage
    .from("advertisements")
    .upload(path, file, {
      cacheControl: "3600",
      upsert: false,
      contentType: file.type
    });

  if (error) throw error;

  return db.storage
    .from("advertisements")
    .getPublicUrl(data.path).data.publicUrl;
}


async function saveAdvertisement(event) {
  event.preventDefault();

  if (!currentUser) {
    return showMessage(
      "adMessage",
      "Reconnectez-vous pour gérer les publicités."
    );
  }

  const file = $("adImage").files[0];

  if (
    file &&
    (file.size > 5 * 1024 * 1024 || !file.type.startsWith("image/"))
  ) {
    return showMessage(
      "adMessage",
      "Image invalide : choisissez une image de 5 Mo maximum."
    );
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
    console.error(error);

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
    const { data, error } = await db
      .from("advertisements")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) throw error;

    list.innerHTML = "";

    if (!data || !data.length) {
      list.innerHTML =
        '<p class="muted">Aucune publicité enregistrée.</p>';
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
        (ad.is_active ? "Active" : "Désactivée") +
        " · " + (ad.ad_text || "Sans texte");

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

        showMessage(
          "adMessage",
          "Modifiez les informations puis enregistrez."
        );

        $("adsPanel").scrollIntoView({ behavior: "smooth" });
      });

      const toggle = document.createElement("button");

      toggle.type = "button";
      toggle.className = "button ghost";
      toggle.textContent = ad.is_active ? "Désactiver" : "Activer";

      toggle.addEventListener("click", async () => {
        const { error } = await db
          .from("advertisements")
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
        if (!confirm("Supprimer la publicité « " + ad.business_name + " » ?")) {
          return;
        }

        const { error } = await db
          .from("advertisements")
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


// ========================================
// INITIALISATION
// ========================================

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

  // Connexion
  $("loginForm").addEventListener("submit", login);
  $("logoutBtn").addEventListener("click", logout);

  // Articles
  $("articleForm").addEventListener("submit", saveArticle);

  $("newArticleBtn").addEventListener("click", () => {
    resetForm();
    window.scrollTo({ top: 0, behavior: "smooth" });
  });

  $("cancelEditBtn").addEventListener("click", resetForm);
  $("refreshBtn").addEventListener("click", loadArticles);

  // Éditoriaux
  $("editorialForm").addEventListener("submit", saveEditorial);

  $("cancelEditorialBtn").addEventListener(
    "click",
    resetEditorialForm
  );

  $("refreshEditorialsBtn").addEventListener(
    "click",
    loadEditorials
  );

  // Publicités
  $("adForm").addEventListener("submit", saveAdvertisement);
  $("cancelAdBtn").addEventListener("click", resetAdForm);
  $("refreshAdsBtn").addEventListener("click", loadAdvertisements);

  // Commentaires
  if ($("refreshCommentsBtn")) {
    $("refreshCommentsBtn").addEventListener("click", loadComments);
  }

  if ($("commentFilter")) {
    $("commentFilter").addEventListener("change", loadComments);
  }

  try {
    const { data, error } = await db.auth.getSession();

    if (error) throw error;

    if (data.session?.user) {
      await setLoggedIn(data.session.user);
    }

  } catch (error) {
    showMessage(
      "loginMessage",
      "Impossible de vérifier la session : " + error.message
    );

    console.error(error);
  }

});
