```javascript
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
    showMessage
