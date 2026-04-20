// ============================================================
// AUTH — Login, Register, Logout, Session, Admin Check
// ============================================================

async function getSession() {
  const { data: { session }, error } = await _supabase.auth.getSession();
  return session;
}

async function getCurrentUser() {
  const session = await getSession();
  if (!session) return null;
  return session.user;
}

async function getCurrentProfile() {
  const user = await getCurrentUser();
  if (!user) return null;
  const { data, error } = await _supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .single();
  return data;
}

async function isAdmin() {
  const profile = await getCurrentProfile();
  return profile?.is_admin === true;
}

async function loginUser(email, password) {
  const { data, error } = await _supabase.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return data;
}

async function registerUser(email, password, fullName, phone) {
  const { data, error } = await _supabase.auth.signUp({
    email,
    password,
    options: {
      data: {
        full_name: fullName,
        phone: phone
      }
    }
  });
  if (error) throw error;
  return data;
}

async function logoutUser() {
  const { error } = await _supabase.auth.signOut();
  if (error) throw error;
  window.location.href = '/index.html';
}

async function updateUserProfile(profileData) {
  const user = await getCurrentUser();
  if (!user) throw new Error('Non connecté');

  const { data, error } = await _supabase
    .from('profiles')
    .update(profileData)
    .eq('id', user.id)
    .select()
    .single();

  if (error) throw error;
  return data;
}

function requireAuth(redirectUrl) {
  return async function () {
    const session = await getSession();
    if (!session) {
      const redirect = redirectUrl || window.location.pathname;
      window.location.href = '/login.html?redirect=' + encodeURIComponent(redirect);
      return false;
    }
    return true;
  };
}

// Initialize login form
function initLoginForm() {
  const form = document.getElementById('login-form');
  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = form.querySelector('button[type="submit"]');
    const email = document.getElementById('login-email').value.trim();
    const password = document.getElementById('login-password').value;

    if (!email || !password) {
      showToast('Veuillez remplir tous les champs', 'warning');
      return;
    }

    btn.disabled = true;
    btn.textContent = 'Connexion...';

    try {
      await loginUser(email, password);
      showToast('Connexion réussie !', 'success');

      const params = new URLSearchParams(window.location.search);
      const redirect = params.get('redirect') || '/index.html';
      setTimeout(() => { window.location.href = redirect; }, 800);
    } catch (err) {
      console.error('Login error:', err);
      showToast(err.message === 'Invalid login credentials'
        ? 'Email ou mot de passe incorrect'
        : 'Erreur de connexion', 'error');
    } finally {
      btn.disabled = false;
      btn.textContent = 'Se connecter';
    }
  });
}

// Initialize register form
function initRegisterForm() {
  const form = document.getElementById('register-form');
  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = form.querySelector('button[type="submit"]');
    const fullName = document.getElementById('reg-name').value.trim();
    const email = document.getElementById('reg-email').value.trim();
    const phone = document.getElementById('reg-phone').value.trim();
    const password = document.getElementById('reg-password').value;
    const confirmPassword = document.getElementById('reg-confirm-password').value;

    if (!fullName || !email || !password) {
      showToast('Veuillez remplir tous les champs obligatoires', 'warning');
      return;
    }

    if (password.length < 6) {
      showToast('Le mot de passe doit contenir au moins 6 caractères', 'warning');
      return;
    }

    if (password !== confirmPassword) {
      showToast('Les mots de passe ne correspondent pas', 'error');
      return;
    }

    btn.disabled = true;
    btn.textContent = 'Inscription...';

    try {
      await registerUser(email, password, fullName, phone);
      showToast('Inscription réussie ! Vérifiez votre email.', 'success');
      setTimeout(() => { window.location.href = '/login.html'; }, 2000);
    } catch (err) {
      console.error('Register error:', err);
      if (err.message.includes('already registered')) {
        showToast('Cet email est déjà utilisé', 'error');
      } else {
        showToast('Erreur lors de l\'inscription: ' + err.message, 'error');
      }
    } finally {
      btn.disabled = false;
      btn.textContent = 'S\'inscrire';
    }
  });
}

// Toggle password visibility
function initPasswordToggle() {
  document.querySelectorAll('.toggle-password').forEach(btn => {
    btn.addEventListener('click', () => {
      const input = btn.previousElementSibling || btn.parentElement.querySelector('input');
      if (input) {
        const isPassword = input.type === 'password';
        input.type = isPassword ? 'text' : 'password';
        btn.textContent = isPassword ? '🙈' : '👁';
      }
    });
  });
}

// Auth state change listener
_supabase.auth.onAuthStateChange((event, session) => {
  if (event === 'SIGNED_OUT') {
    clearCart();
  }
});
