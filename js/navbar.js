// ============================================================
// NAVBAR — Desktop + Mobile, Badge panye, Bouton admin
// ============================================================

document.addEventListener('DOMContentLoaded', async () => {
  initNavbar();
  updateCartBadge();
  await updateAuthUI();
});

function initNavbar() {
  // Highlight active link
  const currentPath = window.location.pathname;
  document.querySelectorAll('.navbar-links a, .mobile-nav-item').forEach(link => {
    const href = link.getAttribute('href');
    if (href && (currentPath === href || currentPath.endsWith(href))) {
      link.classList.add('active');
    }
  });

  // User dropdown toggle
  const userDropdown = document.querySelector('.user-dropdown');
  const userBtn = document.querySelector('.user-dropdown-btn');
  if (userDropdown && userBtn) {
    userBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      userDropdown.classList.toggle('active');
    });

    document.addEventListener('click', (e) => {
      if (!userDropdown.contains(e.target)) {
        userDropdown.classList.remove('active');
      }
    });
  }

  // Mobile body class
  const MOBILE_BP = 768;
  const updateMobileClass = () => {
    if (window.innerWidth <= MOBILE_BP) {
      document.body.classList.add('has-mobile-nav');
    } else {
      document.body.classList.remove('has-mobile-nav');
    }
  };
  updateMobileClass();
  window.addEventListener('resize', updateMobileClass);

  // Scroll-based navbar shrink (desktop) + hide/show (mobile)
  const navbar = document.querySelector('.navbar');
  if (navbar) {
    let lastScrollY = window.scrollY;
    let ticking = false;

    const onScroll = () => {
      if (!ticking) {
        requestAnimationFrame(() => {
          const currentY = window.scrollY;
          const isMobile = window.innerWidth <= MOBILE_BP;

          if (isMobile) {
            // On mobile: hide top navbar when scrolling down > 60px, show on scroll up
            if (currentY > lastScrollY && currentY > 60) {
              navbar.classList.add('navbar-hidden');
            } else {
              navbar.classList.remove('navbar-hidden');
            }
          } else {
            navbar.classList.remove('navbar-hidden');
          }

          // Scrolled state for shadow/bg
          if (currentY > 10) {
            navbar.classList.add('scrolled');
          } else {
            navbar.classList.remove('scrolled');
          }

          lastScrollY = currentY;
          ticking = false;
        });
        ticking = true;
      }
    };

    window.addEventListener('scroll', onScroll, { passive: true });
  }

  // Logout buttons
  document.querySelectorAll('.logout-btn').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      e.preventDefault();
      try {
        await logoutUser();
      } catch (err) {
        showToast('Erreur de déconnexion', 'error');
      }
    });
  });
}

async function updateAuthUI() {
  const session = await getSession();
  const isLoggedIn = !!session;

  // Desktop nav elements
  const loginBtn = document.getElementById('nav-login-btn');
  const userDropdown = document.querySelector('.user-dropdown');
  const adminBtn = document.getElementById('nav-admin-btn');
  const userName = document.getElementById('nav-user-name');
  const userEmail = document.getElementById('nav-user-email');

  // Mobile nav elements
  const mobileProfilLink = document.querySelector('.mobile-nav-item[href="profil.html"]');
  const mobileLoginLink = document.querySelector('.mobile-nav-item[href="login.html"]');

  if (isLoggedIn) {
    // Show user dropdown, hide login button
    if (loginBtn) loginBtn.style.display = 'none';
    if (userDropdown) userDropdown.style.display = 'block';
    if (mobileLoginLink) mobileLoginLink.style.display = 'none';
    if (mobileProfilLink) mobileProfilLink.style.display = 'flex';

    // Get profile info
    const profile = await getCurrentProfile();
    if (profile) {
      if (userName) userName.textContent = profile.full_name || 'Utilisateur';
      if (userEmail) userEmail.textContent = session.user.email;

      // Admin button
      if (profile.is_admin && adminBtn) {
        adminBtn.style.display = 'inline-flex';
      }
    }
  } else {
    // Show login button, hide user dropdown
    if (loginBtn) loginBtn.style.display = 'inline-flex';
    if (userDropdown) userDropdown.style.display = 'none';
    if (adminBtn) adminBtn.style.display = 'none';
    if (mobileProfilLink) mobileProfilLink.style.display = 'none';
    if (mobileLoginLink) mobileLoginLink.style.display = 'flex';
  }
}

// Listen for cart updates
window.addEventListener('cart-updated', () => {
  updateCartBadge();
});
