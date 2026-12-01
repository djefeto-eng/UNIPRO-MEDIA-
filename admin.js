```javascript
// ============================================
// UNIPRO MEDIA — ESPACE ADMINISTRATEUR
// Connexion Supabase et gestion des articles
// ============================================

const SUPABASE_URL = "https://wjxtkcvnubtewhxrwtsh.supabase.co";

const SUPABASE_KEY = "sb_publishable_aDP4tIbP9s4yVrvselssDA_EsBpDnzE";

// Vérification de la bibliothèque Supabase
if (typeof supabase === "undefined") {
    alert("Erreur : la bibliothèque Supabase n'est pas chargée.");
    throw new Error("Supabase library not found");
}

const db = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

let currentUser = null;

// ============================================
// ÉLÉMENTS HTML
// ============================================

const loginForm = document.getElementById("loginForm");
const loginMessage = document.getElementById("loginMessage");
const logoutBtn = document.getElementById("logoutBtn");

const adminSection = document.getElementById("adminSection");
const loginSection = document.getElementById("loginSection");

const articleForm = document.getElementById("articleForm");
const articleList = document.getElementById("articleList");
const articleMessage = document.getElementById("articleMessage");

// ============================================
// AFFICHAGE DES MESSAGES
// ============================================

function showMessage(element, message, success = false) {
    if (!element) return;

    element.textContent = message;
    element.style.display = "block";
    element.style.color = success ? "green" : "red";
}

// ============================================
// AFFICHAGE DE L'INTERFACE
// ============================================

function showAdmin() {
    if (loginSection) loginSection.style.display = "none";
    if (adminSection) adminSection.style.display = "block";
    if (logoutBtn) logoutBtn.style.display = "inline-block";

    loadArticles();
}

function showLogin() {
    if (loginSection) loginSection.style.display = "block";
    if (adminSection) adminSection.style.display = "none";
    if (logoutBtn) logoutBtn.style.display = "none";
}

// ============================================
// CONNEXION ADMINISTRATEUR
// ============================================

if (loginForm) {
    loginForm.addEventListener("submit", async function (event) {
        event.preventDefault();

        const email = document.getElementById("email")?.value.trim();
        const password = document.getElementById("password")?.value;

        if (!email || !password) {
            showMessage(loginMessage, "Veuillez remplir tous les champs.");
            return;
        }

        showMessage(loginMessage, "Connexion en cours...", true);

        try {
            const { data, error } = await db.auth.signInWithPassword({
                email: email,
                password: password
            });

            if (error) throw error;

            currentUser = data.user;

            showMessage(loginMessage, "Connexion réussie !", true);
            showAdmin();

        } catch (error) {
            console.error("Erreur de connexion :", error);
            showMessage(loginMessage, "Échec de connexion : " + error.message);
        }
    });
}

// ============================================
// DÉCONNEXION
// ============================================

if (logoutBtn) {
    logoutBtn.addEventListener("click", async function () {
        try {
            const { error } = await db.auth.signOut();

            if (error) throw error;

            currentUser = null;
            showLogin();

        } catch (error) {
            console.error(error);
            alert("Erreur lors de la déconnexion : " + error.message);
        }
    });
}

// ============================================
// VÉRIFICATION DE LA SESSION
// ============================================

async function checkSession() {
    try {
        const { data, error } = await db.auth.getSession();

        if (error) throw error;

        if (data.session) {
            currentUser = data.session.user;
            showAdmin();
        } else {
            showLogin();
        }

    } catch (error) {
        console.error("Erreur de session :", error);
        showLogin();
    }
}

// ============================================
// RÉCUPÉRATION DES ARTICLES
// ============================================

async function loadArticles() {
    if (!articleList) return;

    articleList.innerHTML = "<p>Chargement des articles...</p>";

    try {
        const { data, error } = await db
            .from("articles")
            .select("*")
            .order("published_at", { ascending: false });

        if (error) throw error;

        articleList.innerHTML = "";

        if (!data || data.length === 0) {
            articleList.innerHTML = "<p>Aucun article disponible.</p>";
            return;
        }

        data.forEach(article => {
            const item = document.createElement("div");
            item.className = "article-item";

            const title = article.title_fr || article.title_ht || "Sans titre";
            const date = article.published_at
                ? new Date(article.published_at).toLocaleDateString("fr-FR")
                : "Date non définie";

            item.innerHTML = `
                <h3>${escapeHTML(title)}</h3>
                <p>Auteur : ${escapeHTML(article.author_name || "Non renseigné")}</p>
                <p>Date : ${escapeHTML(date)}</p>
                <p>Statut : ${escapeHTML(article.status || "draft")}</p>
                <button type="button" class="edit-article">Modifier</button>
                <button type="button" class="delete-article">Supprimer</button>
            `;

            item.querySelector(".edit-article").addEventListener("click", () => {
                editArticle(article);
            });

            item.querySelector(".delete-article").addEventListener("click", () => {
                deleteArticle(article.id);
            });

            articleList.appendChild(item);
        });

    } catch (error) {
        console.error("Erreur de chargement :", error);
        articleList.innerHTML =
            "<p>Impossible de charger les articles : " +
            escapeHTML(error.message) + "</p>";
    }
}

// ============================================
// PROTECTION DE L'AFFICHAGE HTML
// ============================================

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, function (character) {
        const replacements = {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        };

        return replacements[character];
    });
}

// ============================================
// ENREGISTREMENT D'UN ARTICLE
// ============================================

if (articleForm) {
    articleForm.addEventListener("submit", async function (event) {
        event.preventDefault();

        if (!currentUser) {
            showMessage(articleMessage, "Vous devez être connecté.");
            return;
        }

        const getValue = id =>
            document.getElementById(id)?.value.trim() || "";

        const articleId = getValue("articleId");

        const title_fr = getValue("title_fr");
        const title_ht = getValue("title_ht");

        if (!title_fr && !title_ht) {
            showMessage(articleMessage, "Veuillez saisir un titre.");
            return;
        }

        const article = {
            title_fr: title_fr,
            title_ht: title_ht,
            category: getValue("category"),
            author_name: getValue("author_name"),
            published_at: getValue("published_at"),
            image_url: getValue("image_url"),
            excerpt: getValue("excerpt"),
            content_fr: getValue("content_fr"),
            content_ht: getValue("content_ht"),
            status: getValue("status") || "draft",
            featured: document.getElementById("featured")?.checked || false,
            author_id: currentUser.id,
            updated_at: new Date().toISOString()
        };

        if (!article.published_at) {
            article.published_at = new Date().toISOString();
        }

        showMessage(articleMessage, "Enregistrement en cours...", true);

        try {
            let result;

            if (articleId) {
                result = await db
                    .from("articles")
                    .update(article)
                    .eq("id", articleId);
            } else {
                result = await db
                    .from("articles")
                    .insert([article]);
            }

            if (result.error) throw result.error;

            showMessage(
                articleMessage,
                "Article enregistré avec succès !",
                true
            );

            articleForm.reset();

            const idField = document.getElementById("articleId");
            if (idField) idField.value = "";

            loadArticles();

        } catch (error) {
            console.error("Erreur d'enregistrement :", error);

            showMessage(
                articleMessage,
                "Erreur : " + error.message
            );
        }
    });
}

// ============================================
// MODIFICATION D'UN ARTICLE
// ============================================

function editArticle(article) {
    const fields = [
        "articleId",
        "title_fr",
        "title_ht",
        "category",
        "author_name",
        "published_at",
        "image_url",
        "excerpt",
        "content_fr",
        "content_ht",
        "status"
    ];

    fields.forEach(id => {
        const element = document.getElementById(id);

        if (element) {
            const field = id === "articleId" ? "id" : id;
            element.value = article[field] ?? "";
        }
    });

    const featured = document.getElementById("featured");

    if (featured) {
        featured.checked = Boolean(article.featured);
    }

    window.scrollTo({
        top: 0,
        behavior: "smooth"
    });
}

// ============================================
// SUPPRESSION D'UN ARTICLE
// ============================================

async function deleteArticle(id) {
    if (!confirm("Voulez-vous vraiment supprimer cet article ?")) {
        return;
    }

    try {
        const { error } = await db
            .from("articles")
            .delete()
            .eq("id", id);

        if (error) throw error;

        showMessage(articleMessage, "Article supprimé avec succès.", true);

        loadArticles();

    } catch (error) {
        console.error("Erreur de suppression :", error);

        showMessage(
            articleMessage,
            "Impossible de supprimer l'article : " + error.message
        );
    }
}

// ============================================
// INITIALISATION
// ============================================

document.addEventListener("DOMContentLoaded", function () {
    checkSession();
});

db.auth.onAuthStateChange((event, session) => {
    currentUser = session?.user || null;

    if (event === "SIGNED_OUT") {
        showLogin();
    }
});
```
