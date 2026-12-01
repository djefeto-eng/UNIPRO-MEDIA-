// ==========================================
// UNIPRO MEDIA — ADMINISTRATION
// Articles et modération des commentaires
// ==========================================

const SUPABASE_URL = "https://wjxtkcvnubtewhxrwtsh.supabase.co";

const SUPABASE_PUBLISHABLE_KEY =
"sb_publishable_aDP4tIbP9s4yVrvselssDA_EsBpDnzE";

const { createClient } = supabase;

const db = createClient(
  SUPABASE_URL,
  SUPABASE_PUBLISHABLE_KEY
);

let currentUser = null;

// ==========================================
// OUTILS
// ==========================================

function showMessage(id, message, success = false) {
  const element = document.getElementById(id);

  if (!element) return;

  element.textContent = message;
  element.className = success ? "message success" : "message";
}

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

function localDateTime(date = new Date()) {
  const offset = date.getTimezoneOffset();
  const local = new Date(date.getTime() - offset * 60000);

  return local.toISOString().slice(0, 16);
}

function slugify(text) {
  return text
    .toString()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

// ==========================================
// VERIFICATION ADMINISTRATEUR
// ==========================================

async function isAdmin(user) {
  const { data, error } = await db
    .from("admin_users")
    .select("user_id")
    .eq("user_id", user.id)
    .maybeSingle();

  if (error) {
    console.error("Erreur vérification admin:", error);
    return false;
  }

  return !!data;
}

// ==========================================
// CONNEXION
// ==========================================

async function login(event) {
  event.preventDefault();

  const button = document.getElementById("loginBtn");

  const email = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value;

  button.disabled = true;
  button.textContent = "Connexion...";

  showMessage("loginMessage", "");

  const { data, error } = await db.auth.signInWithPassword({
    email,
    password
  });

  button.disabled = false;
  button.textContent = "Se connecter";

  if (error) {
    showMessage("loginMessage", "Erreur : " + error.message);
    return;
  }

  const authorized = await isAdmin(data.user);

  if (!authorized) {
    await db.auth.signOut();

    showMessage(
      "loginMessage",
      "Accès refusé : ce compte n'est pas administrateur."
    );

    return;
  }

  await showDashboard(data.user);
}

// ==========================================
// AFFICHAGE TABLEAU DE BORD
// ==========================================

async function showDashboard(user) {
  currentUser = user;

  document.getElementById("loginPanel").classList.add("hidden");
  document.getElementById("dashboard").classList.remove("hidden");
  document.getElementById("logoutBtn").classList.remove("hidden");

  await loadArticles();
  await loadComments();
}

// ==========================================
// DECONNEXION
// ==========================================

async function logout() {
  await db.auth.signOut();

  currentUser = null;

  document.getElementById("dashboard").classList.add("hidden");
  document.getElementById("logoutBtn").classList.add("hidden");
  document.getElementById("loginPanel").classList.remove("hidden");
}

// ==========================================
// FORMULAIRE ARTICLE
// ==========================================

function resetForm() {
  document.getElementById("articleForm").reset();

  document.getElementById("articleId").value = "";

  document.getElementById("formTitle").textContent =
    "Nouvel article";

  document.getElementById("status").value = "draft";

  document.getElementById("published_at").value =
    localDateTime();

  showMessage("formMessage", "");
}

// ==========================================
// ENREGISTRER UN ARTICLE
// ==========================================

async function saveArticle(event) {
  event.preventDefault();

  if (!currentUser) return;

  const button = document.querySelector(
    '#articleForm button[type="submit"]'
  );

  button.disabled = true;
  button.textContent = "Enregistrement...";

  const articleId = document.getElementById("articleId").value;

  const title = document.getElementById("title_fr").value.trim();

  const payload = {
    title_fr: title,
    title_ht: document.getElementById("title_ht").value.trim(),
    excerpt: document.getElementById("excerpt").value.trim(),
    content_fr: document.getElementById("content_fr").value,
    content_ht: document.getElementById("content_ht").value,
    category: document.getElementById("category").value.trim(),
    author_name: document.getElementById("author_name").value.trim(),
    published_at:
      document.getElementById("published_at").value
        ? new Date(
            document.getElementById("published_at").value
          ).toISOString()
        : new Date().toISOString(),
    image_url: document.getElementById("image_url").value.trim(),
    status: document.getElementById("status").value,
    featured: document.getElementById("featured").checked,
    author_id: currentUser.id,
    updated_at: new Date().toISOString()
  };

  if (!articleId) {
    payload.slug = slugify(title) + "-" + Date.now();
  }

  let result;

  if (articleId) {
    result = await db
      .from("articles")
      .update(payload)
      .eq("id", articleId)
      .eq("author_id", currentUser.id);
  } else {
    result = await db
      .from("articles")
      .insert([payload]);
  }

  button.disabled = false;
  button.textContent = "Enregistrer l'article";

  if (result.error) {
    console.error(result.error);

    showMessage(
      "formMessage",
      "Erreur : " + result.error.message
    );

    return;
  }

  showMessage(
    "formMessage",
    "Article enregistré avec succès !",
    true
  );

  resetForm();
  await loadArticles();
}

// ==========================================
// CHARGER LES ARTICLES
// ==========================================

async function loadArticles() {
  const container = document.getElementById("articlesList");

  container.innerHTML = "Chargement...";

  if (!currentUser) return;

  const { data, error } = await db
    .from("articles")
    .select("*")
    .eq("author_id", currentUser.id)
    .order("created_at", { ascending: false });

  if (error) {
    container.textContent = "Erreur : " + error.message;
    return;
  }

  if (!data || data.length === 0) {
    container.textContent = "Aucun article pour le moment.";
    return;
  }

  container.innerHTML = data.map(article => `
    <div class="article">

      <div>
        <h3>${escapeHTML(article.title_fr)}</h3>

        <small>
          Auteur : ${escapeHTML(article.author_name)}
          · Statut : ${escapeHTML(article.status)}
        </small>
      </div>

      <div class="article-actions">

        <button
          class="button ghost"
          onclick="editArticle('${article.id}')">
          Modifier
        </button>

        <button
          class="button"
          onclick="deleteArticle('${article.id}')">
          Supprimer
        </button>

      </div>

    </div>
  `).join("");
}

// ==========================================
// MODIFIER UN ARTICLE
// ==========================================

async function editArticle(id) {
  const { data, error } = await db
    .from("articles")
    .select("*")
    .eq("id", id)
    .eq("author_id", currentUser.id)
    .single();

  if (error) {
    alert("Impossible de charger cet article : " + error.message);
    return;
  }

  document.getElementById("articleId").value = data.id;
  document.getElementById("title_fr").value = data.title_fr || "";
  document.getElementById("title_ht").value = data.title_ht || "";
  document.getElementById("excerpt").value = data.excerpt || "";
  document.getElementById("content_fr").value = data.content_fr || "";
  document.getElementById("content_ht").value = data.content_ht || "";
  document.getElementById("category").value = data.category || "";
  document.getElementById("author_name").value = data.author_name || "";
  document.getElementById("image_url").value = data.image_url || "";
  document.getElementById("status").value = data.status || "draft";
  document.getElementById("featured").checked = !!data.featured;

  document.getElementById("published_at").value =
    data.published_at
      ? localDateTime(new Date(data.published_at))
      : "";

  document.getElementById("formTitle").textContent =
    "Modifier l'article";

  window.scrollTo({
    top: 0,
    behavior: "smooth"
  });
}

// ==========================================
// SUPPRIMER UN ARTICLE
// ==========================================

async function deleteArticle(id) {
  if (!confirm("Voulez-vous vraiment supprimer cet article ?")) {
    return;
  }

  const { error } = await db
    .from("articles")
    .delete()
    .eq("id", id)
    .eq("author_id", currentUser.id);

  if (error) {
    alert("Erreur : " + error.message);
    return;
  }

  alert("Article supprimé.");

  await loadArticles();
}

// ==========================================
// COMMENTAIRES — CHARGEMENT
// ==========================================

async function loadComments() {
  const container = document.getElementById("commentsList");

  container.innerHTML = "Chargement des commentaires...";

  if (!currentUser) return;

  const filter = document.getElementById("commentFilter").value;

  let query = db
    .from("comments")
    .select("*")
    .order("created_at", { ascending: false });

  if (filter !== "all") {
    query = query.eq("status", filter);
  }

  const { data, error } = await query;

  if (error) {
    console.error(error);

    container.textContent =
      "Erreur de chargement : " + error.message;

    return;
  }

  if (!data || data.length === 0) {
    container.textContent = "Aucun commentaire dans cette catégorie.";
    return;
  }

  container.innerHTML = data.map(comment => `

    <div class="comment-item">

      <h3>${escapeHTML(comment.author_name)}</h3>

      <small>
        Date : ${new Date(comment.created_at).toLocaleString("fr-FR")}
        · Article : ${escapeHTML(comment.article_id)}
      </small>

      <p>${escapeHTML(comment.content)}</p>

      <strong>
        Statut : ${escapeHTML(comment.status)}
      </strong>

      <div class="comment-actions">

        ${comment.status !== "approved" ? `
          <button
            class="button approve-button"
            onclick="updateCommentStatus('${comment.id}', 'approved')">
            Approuver
          </button>
        ` : ""}

        ${comment.status !== "rejected" ? `
          <button
            class="button reject-button"
            onclick="updateCommentStatus('${comment.id}', 'rejected')">
            Rejeter
          </button>
        ` : ""}

      </div>

    </div>

  `).join("");
}

// ==========================================
// COMMENTAIRES — APPROUVER / REJETER
// ==========================================

async function updateCommentStatus(id, status) {
  if (!["approved", "rejected"].includes(status)) return;

  const confirmation = confirm(
    status === "approved"
      ? "Voulez-vous approuver ce commentaire ?"
      : "Voulez-vous rejeter ce commentaire ?"
  );

  if (!confirmation) return;

  const { error } = await db
    .from("comments")
    .update({ status })
    .eq("id", id);

  if (error) {
    alert("Erreur : " + error.message);
    return;
  }

  alert(
    status === "approved"
      ? "Commentaire approuvé."
      : "Commentaire rejeté."
  );

  await loadComments();
}

// ==========================================
// INITIALISATION
// ==========================================

document.addEventListener("DOMContentLoaded", async () => {

  document
    .getElementById("loginForm")
    .addEventListener("submit", login);

  document
    .getElementById("logoutBtn")
    .addEventListener("click", logout);

  document
    .getElementById("articleForm")
    .addEventListener("submit", saveArticle);

  document
    .getElementById("newArticleBtn")
    .addEventListener("click", resetForm);

  document
    .getElementById("cancelEditBtn")
    .addEventListener("click", resetForm);

  document
    .getElementById("refreshBtn")
    .addEventListener("click", loadArticles);

  document
    .getElementById("refreshCommentsBtn")
    .addEventListener("click", loadComments);

  document
    .getElementById("commentFilter")
    .addEventListener("change", loadComments);

  document.getElementById("published_at").value =
    localDateTime();

  const { data, error } = await db.auth.getSession();

  if (error) {
    console.error(error);
    return;
  }

  if (data.session) {
    const authorized = await isAdmin(data.session.user);

    if (authorized) {
      await showDashboard(data.session.user);
    } else {
      await db.auth.signOut();
    }
  }

});
