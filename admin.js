// UNIPRO MEDIA — configuration publique Supabase
const SUPABASE_URL = "https://wjxtkcvnubtewhxrwtsh.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_aDP4tIbP9s4yVrvselssDA_EsBpDnzE";

const { createClient } = supabase;
const db = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);

const $ = (id) => document.getElementById(id);
const loginPanel = $("loginPanel");
const dashboard = $("dashboard");
const logoutBtn = $("logoutBtn");
let currentUser = null;

function message(id, text, success=false) {
  const el = $(id); el.textContent = text;
  el.classList.toggle("success", success);
}
function showDashboard(user) {
  currentUser = user;
  loginPanel.classList.add("hidden");
  dashboard.classList.remove("hidden");
  logoutBtn.classList.remove("hidden");
  loadArticles();
}
function resetForm() {
  $("articleForm").reset();
  $("articleId").value = "";
  $("formTitle").textContent = "Nouvel article";
  $("status").value = "draft";
  message("formMessage", "");
}
function slugify(s) {
  return s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"")
    .replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"") + "-" + Date.now().toString().slice(-6);
}

$("loginForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  message("loginMessage", "Connexion…");
  const { data, error } = await db.auth.signInWithPassword({
    email: $("email").value.trim(), password: $("password").value
  });
  if (error) return message("loginMessage", "Connexion impossible : " + error.message);
  showDashboard(data.user);
});

logoutBtn.addEventListener("click", async () => {
  await db.auth.signOut();
  currentUser = null;
  dashboard.classList.add("hidden"); logoutBtn.classList.add("hidden");
  loginPanel.classList.remove("hidden"); $("loginForm").reset();
});

$("articleForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!currentUser) return;
  const id = $("articleId").value;
  const title = $("title_fr").value.trim();
  const payload = {
    title_fr: title,
    title_ht: $("title_ht").value.trim() || null,
    slug: id ? undefined : slugify(title),
    excerpt: $("excerpt").value.trim() || null,
    content_fr: $("content_fr").value || null,
    content_ht: $("content_ht").value || null,
    category: $("category").value.trim() || null,
    image_url: $("image_url").value.trim() || null,
    status: $("status").value,
    featured: $("featured").checked,
    author_id: currentUser.id,
    updated_at: new Date().toISOString()
  };
  if (id) delete payload.slug;
  message("formMessage", "Enregistrement…");
  let result;
  if (id) {
    result = await db.from("articles").update(payload).eq("id", id).eq("author_id", currentUser.id);
  } else {
    result = await db.from("articles").insert(payload);
  }
  if (result.error) return message("formMessage", "Erreur : " + result.error.message);
  message("formMessage", "Article enregistré.", true);
  resetForm(); loadArticles();
});

async function loadArticles() {
  $("articlesList").innerHTML = "<p class='muted'>Chargement…</p>";
  const { data, error } = await db.from("articles").select("*")
    .eq("author_id", currentUser.id).order("created_at", {ascending:false});
  if (error) {
    $("articlesList").textContent = "Impossible de charger les articles : " + error.message;
    return;
  }
  if (!data.length) {
    $("articlesList").innerHTML = "<p class='muted'>Aucun article pour le moment. Utilisez « Nouvel article » pour commencer.</p>";
    return;
  }
  $("articlesList").innerHTML = "";
  data.forEach(article => {
    const row = document.createElement("div"); row.className = "article";
    const info = document.createElement("div");
    const title = document.createElement("h3"); title.textContent = article.title_fr;
    const meta = document.createElement("small");
    meta.textContent = `${article.category || "Sans catégorie"} · ${article.status === "published" ? "Publié" : "Brouillon"}${article.featured ? " · À la une" : ""}`;
    info.append(title, meta);
    const actions = document.createElement("div"); actions.className = "article-actions";
    const edit = document.createElement("button"); edit.className = "button ghost"; edit.textContent = "Modifier";
    edit.addEventListener("click", () => editArticle(article));
    const del = document.createElement("button"); del.className = "button ghost"; del.textContent = "Supprimer";
    del.addEventListener("click", () => deleteArticle(article));
    actions.append(edit, del); row.append(info, actions); $("articlesList").append(row);
  });
}
function editArticle(a) {
  $("articleId").value = a.id;
  ["title_fr","title_ht","excerpt","content_fr","content_ht","category","image_url","status"].forEach(k => $(k).value = a[k] || "");
  $("featured").checked = !!a.featured;
  $("formTitle").textContent = "Modifier l’article";
  message("formMessage", "Modifiez les champs puis enregistrez.");
  window.scrollTo({top:0,behavior:"smooth"});
}
async function deleteArticle(a) {
  if (!confirm(`Supprimer « ${a.title_fr} » ? Cette action est définitive.`)) return;
  const { error } = await db.from("articles").delete().eq("id", a.id).eq("author_id", currentUser.id);
  if (error) alert("Suppression impossible : " + error.message);
  else loadArticles();
}
$("newArticleBtn").addEventListener("click", () => { resetForm(); window.scrollTo({top:0,behavior:"smooth"}); });
$("cancelEditBtn").addEventListener("click", resetForm);
$("refreshBtn").addEventListener("click", loadArticles);

(async () => {
  const { data: { session } } = await db.auth.getSession();
  if (session?.user) showDashboard(session.user);
})();
