```javascript
// ==========================================
// UNIPRO MEDIA
// ADMINISTRATION - SUPABASE
// ==========================================

const SUPABASE_URL = "https://wjxtkcvnubtewhxrwtsh.supabase.co";

const SUPABASE_KEY = "sb_publishable_aDP4tIbP9s4yVrvselssDA_EsBpDnzE";

// Initialisation Supabase
if (typeof supabase === "undefined") {
    alert("Erreur : Supabase n'est pas chargé.");
    throw new Error("Supabase non disponible");
}

const db = supabase.createClient(
    SUPABASE_URL,
    SUPABASE_KEY
);

let currentUser = null;


// ==========================================
// ELEMENTS HTML
// ==========================================

const loginPanel = document.getElementById("loginPanel");
const dashboard = document.getElementById("dashboard");

const loginForm = document.getElementById("loginForm");
const loginMessage = document.getElementById("loginMessage");

const logoutBtn = document.getElementById("logoutBtn");
const loginBtn = document.getElementById("loginBtn");

const articleForm = document.getElementById("articleForm");
const articlesList = document.getElementById("articlesList");
const formMessage = document.getElementById("formMessage");

const newArticleBtn = document.getElementById("newArticleBtn");
const refreshBtn = document.getElementById("refreshBtn");
const cancelEditBtn = document.getElementById("cancelEditBtn");


// ==========================================
// FONCTIONS UTILITAIRES
// ==========================================

function showMessage(element, message, success = false) {

    if (!element) return;

    element.textContent = message;

    element.style.display = "block";

    element.style.color = success ? "green" : "red";
}


function hideMessage(element) {

    if (!element) return;

    element.textContent = "";
}


function getValue(id) {

    const element = document.getElementById(id);

    return element ? element.value.trim() : "";
}


function escapeHTML(value) {

    return String(value ?? "").replace(/[&<>"']/g, character => {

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


function formatDate(date) {

    if (!date) return "Date non définie";

    return new Date(date).toLocaleString("fr-FR");
}


function toLocalDateTime(date) {

    if (!date) return "";

    const d = new Date(date);

    const offset = d.getTimezoneOffset();

    return new Date(d.getTime() - offset * 60000)
        .toISOString()
        .slice(0, 16);
}


// ==========================================
// AFFICHAGE DES INTERFACES
// ==========================================

function showLogin() {

    loginPanel.classList.remove("hidden");

    dashboard.classList.add("hidden");

    logoutBtn.classList.add("hidden");
}


function showDashboard() {

    loginPanel.classList.add("hidden");

    dashboard.classList.remove("hidden");

    logoutBtn.classList.remove("hidden");

    loadArticles();
}


// ==========================================
// CONNEXION ADMINISTRATEUR
// ==========================================

loginForm.addEventListener("submit", async function(event) {

    event.preventDefault();

    const email = getValue("email");

    const password = document.getElementById("password").value;

    if (!email || !password) {

        showMessage(
            loginMessage,
            "Veuillez remplir tous les champs."
        );

        return;
    }

    loginBtn.disabled = true;

    loginBtn.textContent = "Connexion en cours...";

    showMessage(
        loginMessage,
        "Vérification de vos informations...",
        true
    );

    try {

        const { data, error } = await db.auth.signInWithPassword({

            email: email,

            password: password

        });

        if (error) throw error;

        currentUser = data.user;

        showMessage(
            loginMessage,
            "Connexion réussie !",
            true
        );

        showDashboard();

    } catch(error) {

        console.error("Erreur de connexion :", error);

        showMessage(
            loginMessage,
            "Erreur de connexion : " + error.message
        );

    } finally {

        loginBtn.disabled = false;

        loginBtn.textContent = "Se connecter";
    }

});


// ==========================================
// DECONNEXION
// ==========================================

logoutBtn.addEventListener("click", async function() {

    try {

        const { error } = await db.auth.signOut();

        if (error) throw error;

        currentUser = null;

        showLogin();

    } catch(error) {

        console.error(error);

        alert("Erreur de déconnexion : " + error.message);
    }

});


// ==========================================
// VERIFICATION DE LA SESSION
// ==========================================

async function checkSession() {

    try {

        const { data, error } = await db.auth.getSession();

        if (error) throw error;

        if (data.session) {

            currentUser = data.session.user;

            showDashboard();

        } else {

            currentUser = null;

            showLogin();
        }

    } catch(error) {

        console.error("Erreur de session :", error);

        showLogin();
    }

}


// ==========================================
// RECUPERATION DES ARTICLES
// ==========================================

async function loadArticles() {

    if (!currentUser) return;

    articlesList.innerHTML = "<p>Chargement des articles...</p>";

    try {

        const { data, error } = await db

            .from("articles")

            .select("*")

            .order("published_at", {
                ascending: false,
                nullsFirst: false
            });

        if (error) throw error;

        articlesList.innerHTML = "";

        if (!data || data.length === 0) {

            articlesList.innerHTML =
                "<p>Aucun article disponible.</p>";

            return;
        }

        data.forEach(article => {

            const item = document.createElement("div");

            item.className = "article-item";

            const title = article.title_fr ||
                          article.title_ht ||
                          "Sans titre";

            item.innerHTML = `

                <h3>${escapeHTML(title)}</h3>

                <p>
                    Auteur :
                    ${escapeHTML(article.author_name || "Non renseigné")}
                </p>

                <p>
                    Date :
                    ${escapeHTML(formatDate(article.published_at))}
                </p>

                <p>
                    Statut :
                    ${escapeHTML(article.status || "draft")}
                </p>

                <button type="button" class="edit-article">
                    Modifier
                </button>

                <button type="button" class="delete-article">
                    Supprimer
                </button>

            `;

            item.querySelector(".edit-article")
                .addEventListener("click", function() {

                    editArticle(article);

                });

            item.querySelector(".delete-article")
                .addEventListener("click", function() {

                    deleteArticle(article.id);

                });

            articlesList.appendChild(item);

        });

    } catch(error) {

        console.error("Erreur de chargement :", error);

        articlesList.innerHTML =
            "<p>Erreur : " + escapeHTML(error.message) + "</p>";
    }

}


// ==========================================
// ENREGISTREMENT DES ARTICLES
// ==========================================

articleForm.addEventListener("submit", async function(event) {

    event.preventDefault();

    if (!currentUser) {

        showMessage(
            formMessage,
            "Vous devez être connecté."
        );

        return;
    }

    const articleId = getValue("articleId");

    const title_fr = getValue("title_fr");

    if (!title_fr) {

        showMessage(
            formMessage,
            "Le titre français est obligatoire."
        );

        return;
    }

    const dateValue = getValue("published_at");

    const article = {

        title_fr: title_fr,

        title_ht: getValue("title_ht"),

        category: getValue("category"),

        author_name: getValue("author_name"),

        published_at: dateValue
            ? new Date(dateValue).toISOString()
            : null,

        image_url: getValue("image_url"),

        excerpt: getValue("excerpt"),

        content_fr: getValue("content_fr"),

        content_ht: getValue("content_ht"),

        status: getValue("status") || "draft",

        featured: document.getElementById("featured").checked,

        author_id: currentUser.id,

        updated_at: new Date().toISOString()

    };

    showMessage(
        formMessage,
        "Enregistrement en cours...",
        true
    );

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
            formMessage,
            "Article enregistré avec succès !",
            true
        );

        articleForm.reset();

        document.getElementById("articleId").value = "";

        document.getElementById("formTitle").textContent =
            "Nouvel article";

        await loadArticles();

    } catch(error) {

        console.error("Erreur :", error);

        showMessage(
            formMessage,
            "Erreur d'enregistrement : " + error.message
        );

    }

});


// ==========================================
// MODIFIER UN ARTICLE
// ==========================================

function editArticle(article) {

    document.getElementById("articleId").value =
        article.id || "";

    document.getElementById("title_fr").value =
        article.title_fr || "";

    document.getElementById("title_ht").value =
        article.title_ht || "";

    document.getElementById("category").value =
        article.category || "";

    document.getElementById("author_name").value =
        article.author_name || "";

    document.getElementById("published_at").value =
        toLocalDateTime(article.published_at);

    document.getElementById("image_url").value =
        article.image_url || "";

    document.getElementById("excerpt").value =
        article.excerpt || "";

    document.getElementById("content_fr").value =
        article.content_fr || "";

    document.getElementById("content_ht").value =
        article.content_ht || "";

    document.getElementById("status").value =
        article.status || "draft";

    document.getElementById("featured").checked =
        Boolean(article.featured);

    document.getElementById("formTitle").textContent =
        "Modifier l'article";

    hideMessage(formMessage);

    window.scrollTo({

        top: 0,

        behavior: "smooth"

    });

}


// ==========================================
// NOUVEL ARTICLE
// ==========================================

newArticleBtn.addEventListener("click", function() {

    articleForm.reset();

    document.getElementById("articleId").value = "";

    document.getElementById("formTitle").textContent =
        "Nouvel article";

    hideMessage(formMessage);

    articleForm.scrollIntoView({

        behavior: "smooth",

        block: "start"

    });

});


// ==========================================
// ANNULER MODIFICATION
// ==========================================

cancelEditBtn.addEventListener("click", function() {

    articleForm.reset();

    document.getElementById("articleId").value = "";

    document.getElementById("formTitle").textContent =
        "Nouvel article";

    hideMessage(formMessage);

});


// ==========================================
// ACTUALISER LES ARTICLES
// ==========================================

refreshBtn.addEventListener("click", function() {

    loadArticles();

});


// ==========================================
// SUPPRIMER UN ARTICLE
// ==========================================

async function deleteArticle(id) {

    const confirmation = confirm(
        "Voulez-vous vraiment supprimer cet article ?"
    );

    if (!confirmation) return;

    try {

        const { error } = await db

            .from("articles")

            .delete()

            .eq("id", id);

        if (error) throw error;

        showMessage(
            formMessage,
            "Article supprimé avec succès.",
            true
        );

        await loadArticles();

    } catch(error) {

        console.error(error);

        showMessage(
            formMessage,
            "Erreur de suppression : " + error.message
        );

    }

}


// ==========================================
// INITIALISATION
// ==========================================

document.addEventListener("DOMContentLoaded", function() {

    checkSession();

});


// Gestion de la session Supabase

db.auth.onAuthStateChange(function(event, session) {

    if (event === "SIGNED_OUT") {

        currentUser = null;

        showLogin();

    }

});
```
