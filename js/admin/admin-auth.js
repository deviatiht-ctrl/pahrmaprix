// ============================================================
// ADMIN AUTH GUARD — Bloke aksè non-admin
// ============================================================

async function checkAdminAuth() {
  const { data: { session } } = await _supabase.auth.getSession();

  if (!session) {
    window.location.href = '/login.html?redirect=' + encodeURIComponent(window.location.pathname);
    return null;
  }

  const { data: profile, error } = await _supabase
    .from('profiles')
    .select('is_admin, full_name')
    .eq('id', session.user.id)
    .single();

  if (error || !profile?.is_admin) {
    await _supabase.auth.signOut();
    window.location.href = '/index.html?access=denied';
    return null;
  }

  // Show admin name in sidebar
  const adminNameEl = document.getElementById('admin-name');
  if (adminNameEl) adminNameEl.textContent = profile.full_name;

  const adminAvatarEl = document.getElementById('admin-avatar');
  if (adminAvatarEl) adminAvatarEl.textContent = (profile.full_name || 'A').charAt(0).toUpperCase();

  return profile;
}

function initAdminSidebar() {
  // Mobile menu toggle
  const menuToggle = document.getElementById('admin-menu-toggle');
  const sidebar = document.querySelector('.admin-sidebar');
  const overlay = document.querySelector('.admin-sidebar-overlay');

  if (menuToggle && sidebar) {
    menuToggle.addEventListener('click', () => {
      sidebar.classList.toggle('open');
      if (overlay) overlay.classList.toggle('active');
    });
  }

  if (overlay) {
    overlay.addEventListener('click', () => {
      sidebar.classList.remove('open');
      overlay.classList.remove('active');
    });
  }

  // Highlight active link
  const currentPath = window.location.pathname;
  document.querySelectorAll('.sidebar-link').forEach(link => {
    const href = link.getAttribute('href');
    if (href && currentPath.endsWith(href.replace('/admin/', ''))) {
      link.classList.add('active');
    }
  });

  // Logout
  const logoutBtn = document.getElementById('admin-logout');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', async (e) => {
      e.preventDefault();
      await _supabase.auth.signOut();
      window.location.href = '/index.html';
    });
  }
}
