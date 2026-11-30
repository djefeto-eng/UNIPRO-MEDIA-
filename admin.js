```javascript
// ==========================================
// UNIPRO MEDIA — ADMINISTRATION
// Connexion et gestion des articles avec Supabase
// ==========================================

const SUPABASE_URL = "https://wjxtkcvnubtewhxrwtsh.supabase.co";

const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_aDP4tIbP9s4yVrvselssDA_EsBpDnzE";

const { createClient } = supabase;
const db = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);

// Éléments HTML
const $ = (id) => document.getElementById(id);

const loginPanel = $("loginPanel");
const dashboard = $("dashboard");
const logoutBtn = $("logoutBtn");

let currentUser = null;


// ==========================================
// MESSAGES
// ==========================================

function message(id, text, success = false) {
    const el = $(id);

    el.textContent = text;
    el.classList.toggle("success", success);
}


// ==========================================
// DATE DU JOUR
// ==========================================

function todayLocal() {
    const now = new Date();

    const local = new Date(
        now.getTime() - now.getTimezoneOffset() * 60000
    );

    return local.toISOString().slice(0, 10);
}


// ==========================================
// TABLEAU DE BORD
// ==========================================

function showDashboard(user) {

    currentUser = user;

    loginPanel.classList.add("hidden");

    dashboard.classList.remove("hidden");

    logoutBtn.classList.remove("hidden");

    loadArticles();
}


// ==========================================
// RÉINITIALISER LE FORMULAIRE
// ==========================================

function resetForm() {

    $("articleForm").reset();

    $("articleId").value = "";

    $("formTitle").textContent = "Nouvel article";

    $("status").value = "draft";

    $("publication_date").value = todayLocal();

    message("formMessage", "");
}


// ==========================================
// CRÉER UN SLUG
// ==========================================

function slugify(s) {

    return s.toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "")
        + "-" + Date.now().toString().slice(-6);
}


// ==========================================
// CONNEXION ADMINISTRATEUR
// ==========================================

$("loginForm").addEventListener("submit", async (e) => {

    e.preventDefault();

    message("loginMessage", "Connexion en cours...");

    const { data, error } = await db.auth.signInWithPassword({

        email: $("email").value.trim(),

        password: $("password").value

    });

    if (error) {

        return message(
            "loginMessage",
            "Connexion impossible : " + error.message
        );

    }

    showDashboard(data.user);

});


// ==========================================
// DÉCONNEXION
// ==========================================

logoutBtn.addEventListener("click", async () => {

    await db.auth.signOut();

    currentUser = null;

    dashboard.classList.add("hidden");

    logoutBtn.classList.add("hidden");

    loginPanel.classList.remove("hidden");

    $("loginForm").reset();

});


// ==========================================
// ENREGISTRER UN ARTICLE
// ==========================================

$("articleForm").addEventListener("submit", async (e) => {

    e.preventDefault();

    if (!currentUser) return;

    const id = $("articleId").value;

    const title = $("title_fr").value.trim();

    const authorName = $("author_name").value.trim();

    const publicationDate = $("publication_date").value;


    // Vérification des champs obligatoires

    if (!title) {

        return message(
            "formMessage",
            "Veuillez saisir le titre de l'article."
        );

    }

    if (!authorName) {

        return message(
            "formMessage",
            "Veuillez saisir le nom de l'auteur."
        );

    }

    if (!publicationDate) {

        return message(
            "formMessage",
            "Veuillez choisir la date de publication."
        );

    }


    // Données de l'article

    const payload = {

        title_fr: title,

        title_ht: $("title_ht").value.trim() || null,

        excerpt: $("excerpt").value.trim() || null,

        content_fr: $("content_fr").value || null,

        content_ht: $("content_ht").value || null,

        category: $("category").value.trim() || null,

        image_url: $("image_url").value.trim() || null,

        author_name: authorName,

        publication_date: publicationDate,

        status: $("status").value,

        featured: $("featured").checked,

        author_id: currentUser.id,

        updated_at: new Date().toISOString()

    };


    // Création du slug uniquement pour un nouvel article

    if (!id) {

        payload.slug = slugify(title);

    }


    message("formMessage", "Enregistrement de l'article...");


    let result;


    // MODIFICATION

    if (id) {

        result = await db
            .from("articles")
            .update(payload)
            .eq("id", id)
            .eq("author_id", currentUser.id);

    }

    // NOUVEL ARTICLE

    else {

        result = await db
            .from("articles")
            .insert(payload);

    }


    // Gestion des
