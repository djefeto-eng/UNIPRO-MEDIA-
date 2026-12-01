// ========================================
// UNIPRO MEDIA
// ADMINISTRATION COMPLETE
// ========================================

const SUPABASE_URL =
"https://wjxtkcvnubtewhxrwtsh.supabase.co";

const SUPABASE_KEY =
"sb_publishable_aDP4tIbP9s4yVrvselssDA_EsBpDnzE";

const db = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_KEY
);

const $ = id => document.getElementById(id);

let currentUser = null;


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
// DATE
// ========================================

function localDateTime(value) {

    const date = value ? new Date(value) : new Date();

    const local = new Date(
        date.getTime() - date.getTimezoneOffset() * 60000
    );

    return local.toISOString().slice(0, 16);
}


function slugify(value) {

    return value.toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "")
        + "-" + Date.now().toString().slice(-6);

}


// ========================================
// LOGIN
// ========================================

async function login(event) {

    event.preventDefault();

    const button = $("loginBtn");

    button.disabled = true;

    showMessage("loginMessage", "Connexion en cours...");

    try {

        const email = $("email").value.trim();

        const password = $("password").value;

        const { data, error } = await db.auth.signInWithPassword({
            email,
            password
        });

        if (error) {

            showMessage(
                "loginMessage",
                "Erreur de connexion : " + error.message
            );

            return;
        }

        if (!data.user) {

            showMessage(
                "loginMessage",
                "Utilisateur introuvable."
            );

            return;
        }

        showDashboard(data.user);

        showMessage("loginMessage", "");

    } catch (error) {

        showMessage(
            "loginMessage",
            "Erreur technique : " + error.message
        );

        console.error(error);

    } finally {

        button.disabled = false;

    }

}


// ========================================
// DASHBOARD
// ========================================

function showDashboard(user) {

    currentUser = user;

    $("loginPanel").classList.add("hidden");

    $("dashboard").classList.remove("hidden");

    $("logoutBtn").classList.remove("hidden");

    loadArticles();

}


// ========================================
// LOGOUT
// ========================================

async function logout() {

    const { error } = await db.auth.signOut();

    if (error) {

        alert(error.message);

        return;
    }

    currentUser = null;

    $("dashboard").classList.add("hidden");

    $("logoutBtn").classList.add("hidden");

    $("loginPanel").classList.remove("hidden");

    $("loginForm").reset();

}


// ========================================
// RESET FORM
// ========================================

function resetForm() {

    $("articleForm").reset();

    $("articleId").value = "";

    $("formTitle").textContent = "Nouvel article";

    $("status").value = "draft";

    $("published_at").value = localDateTime();

    showMessage("formMessage", "");

}


// ========================================
// SAVE ARTICLE
// ========================================

async function saveArticle(event) {

    event.preventDefault();

    if (!currentUser) {

        showMessage(
            "formMessage",
            "Vous devez être connecté."
        );

        return;
    }

    const id = $("articleId").value;

    const title = $("title_fr").value.trim();

    const author = $("author_name").value.trim();

    if (!title || !author) {

        showMessage(
            "formMessage",
            "Le titre et le nom de l'auteur sont obligatoires."
        );

        return;
    }

    const chosenDate = $("published_at").value;

    const payload = {

        title_fr: title,

        title_ht: $("title_ht").value.trim() || null,

        excerpt: $("excerpt").value.trim() || null,

        content_fr: $("content_fr").value.trim() || null,

        content_ht: $("content_ht").value.trim() || null,

        category: $("category").value.trim() || null,

        author_name: author,

        published_at: chosenDate
            ? new Date(chosenDate).toISOString()
            : new Date().toISOString(),

        image_url: $("image_url").value.trim() || null,

        status: $("status").value,

        featured: $("featured").checked,

        author_id: currentUser.id,

        updated_at: new Date().toISOString()

    };

    if (!id) {

        payload.slug = slugify(title);

    }

    showMessage(
        "formMessage",
        "Enregistrement en cours..."
    );

    try {

        let result;

        if (id) {

            result = await db
                .from("articles")
                .update(payload)
                .eq("id", id)
                .eq("author_id", currentUser.id);

        } else {

            result = await db
                .from("articles")
                .insert(payload);

        }

        if (result.error) {

            showMessage(
                "formMessage",
                "Erreur Supabase : " + result.error.message
            );

            console.error(result.error);

            return;
        }

        showMessage(
            "formMessage",
            "Article enregistré avec succès !",
            true
        );

        resetForm();

        await loadArticles();

    } catch (error) {

        showMessage(
            "formMessage",
            "Erreur technique : " + error.message
        );

        console.error(error);

    }

}


// ========================================
// LOAD ARTICLES
// ========================================

async function loadArticles() {

    if (!currentUser) return;

    const container = $("articlesList");

    container.textContent = "Chargement des articles...";

    try {

        const { data, error } = await db
            .from("articles")
            .select("*")
            .eq("author_id", currentUser.id)
            .order("created_at", {
                ascending: false
            });

        if (error) throw error;

        container.innerHTML = "";

        if (!data || data.length === 0) {

            container.textContent = "Aucun article pour le moment.";

            return;
        }

        data.forEach(article => {

            const row = document.createElement("div");

            row.className = "article";

            const info = document.createElement("div");

            const title = document.createElement("h3");

            title.textContent = article.title_fr || "Sans titre";

            const meta = document.createElement("small");

            const date = article.published_at
                ? new Date(article.published_at).toLocaleString("fr-FR")
                : "";

            meta.textContent =
                `${article.author_name || "Auteur inconnu"} · ` +
                `${date} · ` +
                `${article.category || "Sans catégorie"} · ` +
                `${article.status === "published" ? "Publié" : "Brouillon"}`;

            info.append(title, meta);

            const actions = document.createElement("div");

            actions.className = "article-actions";

            const edit = document.createElement("button");

            edit.className = "button ghost";

            edit.textContent = "Modifier";

            edit.type = "button";

            edit.addEventListener("click", () => {

                editArticle(article);

            });

            const del = document.createElement("button");

            del.className = "button ghost";

            del.textContent = "Supprimer";

            del.type = "button";

            del.addEventListener("click", () => {

                deleteArticle(article);

            });

            actions.append(edit, del);

            row.append(info, actions);

            container.appendChild(row);

        });

    } catch (error) {

        container.textContent =
            "Erreur de chargement : " + error.message;

        console.error(error);

    }

}


// ========================================
// EDIT ARTICLE
// ========================================

function editArticle(article) {

    $("articleId").value = article.id;

    const fields = [
        "title_fr",
        "title_ht",
        "excerpt",
        "content_fr",
        "content_ht",
        "category",
        "author_name",
        "image_url",
        "status"
    ];

    fields.forEach(key => {

        $(key).value = article[key] ?? "";

    });

    $("published_at").value =
        article.published_at
        ? localDateTime(article.published_at)
        : "";

    $("featured").checked = Boolean(article.featured);

    $("formTitle").textContent = "Modifier l'article";

    showMessage(
        "formMessage",
        "Modifiez les informations puis enregistrez."
    );

    window.scrollTo({
        top: 0,
        behavior: "smooth"
    });

}


// ========================================
// DELETE ARTICLE
// ========================================

async function deleteArticle(article) {

    const confirmDelete = confirm(
        `Voulez-vous supprimer "${article.title_fr}" ?`
    );

    if (!confirmDelete) return;

    try {

        const { error } = await db
            .from("articles")
            .delete()
            .eq("id", article.id)
            .eq("author_id", currentUser.id);

        if (error) throw error;

        alert("Article supprimé avec succès.");

        await loadArticles();

    } catch (error) {

        alert(
            "Erreur de suppression : " + error.message
        );

    }

}


// ========================================
// INITIALISATION
// ========================================

document.addEventListener("DOMContentLoaded", async () => {

    $("loginForm").addEventListener("submit", login);

    $("logoutBtn").addEventListener("click", logout);

    $("articleForm").addEventListener("submit", saveArticle);

    $("newArticleBtn").addEventListener("click", () => {

        resetForm();

        window.scrollTo({
            top: 0,
            behavior: "smooth"
        });

    });

    $("cancelEditBtn").addEventListener("click", resetForm);

    $("refreshBtn").addEventListener("click", loadArticles);

    $("published_at").value = localDateTime();

    try {

        const { data, error } = await db.auth.getSession();

        if (error) throw error;

        if (data.session?.user) {

            showDashboard(data.session.user);

        }

    } catch (error) {

        showMessage(
            "loginMessage",
            "Impossible de vérifier la session : " + error.message
        );

        console.error(error);

    }

});
