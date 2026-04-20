// ============================================================
// PROFIL PAGE — Pwofil + istwa lòd
// ============================================================

document.addEventListener('DOMContentLoaded', async () => {
  const auth = await requireAuth('/profil.html')();
  if (!auth) return;

  await loadProfile();
  await loadOrderHistory();
  initProfileForm();
  initProfileNav();
});

// ============================================================
// LOAD PROFILE
// ============================================================
async function loadProfile() {
  try {
    const session = await getSession();
    if (!session) return;

    const profile = await getCurrentProfile();
    if (!profile) return;

    // Avatar
    const avatarEl = document.getElementById('profil-avatar');
    if (avatarEl) {
      avatarEl.textContent = (profile.full_name || 'U').charAt(0).toUpperCase();
    }

    // Name & email
    const nameEl = document.getElementById('profil-name');
    if (nameEl) nameEl.textContent = profile.full_name || 'Utilisateur';

    const emailEl = document.getElementById('profil-email');
    if (emailEl) emailEl.textContent = session.user.email;

    // Form fields
    const setVal = (id, val) => {
      const el = document.getElementById(id);
      if (el && val) el.value = val;
    };

    setVal('profile-fullname', profile.full_name);
    setVal('profile-phone', profile.phone);
    setVal('profile-address', profile.address);
    setVal('profile-city', profile.city);
    setVal('profile-zone', profile.zone_livraison);
    setVal('profile-dob', profile.date_naissance);

  } catch (err) {
    console.error('Error loading profile:', err);
  }
}

// ============================================================
// PROFILE FORM
// ============================================================
function initProfileForm() {
  const form = document.getElementById('profile-form');
  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = form.querySelector('button[type="submit"]');
    if (btn) { btn.disabled = true; btn.textContent = 'Enregistrement...'; }

    try {
      const profileData = {
        full_name: document.getElementById('profile-fullname')?.value?.trim(),
        phone: document.getElementById('profile-phone')?.value?.trim(),
        address: document.getElementById('profile-address')?.value?.trim(),
        city: document.getElementById('profile-city')?.value?.trim(),
        zone_livraison: document.getElementById('profile-zone')?.value?.trim(),
        date_naissance: document.getElementById('profile-dob')?.value || null
      };

      if (!profileData.full_name) {
        showToast('Le nom est obligatoire', 'warning');
        return;
      }

      await updateUserProfile(profileData);
      showToast('Profil mis à jour avec succès', 'success');

      // Update sidebar name
      const nameEl = document.getElementById('profil-name');
      if (nameEl) nameEl.textContent = profileData.full_name;

      const avatarEl = document.getElementById('profil-avatar');
      if (avatarEl) avatarEl.textContent = profileData.full_name.charAt(0).toUpperCase();

    } catch (err) {
      console.error('Profile update error:', err);
      showToast('Erreur lors de la mise à jour', 'error');
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = 'Enregistrer'; }
    }
  });
}

// ============================================================
// PROFILE NAV
// ============================================================
function initProfileNav() {
  document.querySelectorAll('.profil-nav a[data-section]').forEach(link => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      const section = link.dataset.section;

      // Update active nav
      document.querySelectorAll('.profil-nav a').forEach(l => l.classList.remove('active'));
      link.classList.add('active');

      // Show section
      document.querySelectorAll('.profil-section').forEach(s => {
        s.style.display = s.id === section ? 'block' : 'none';
      });
    });
  });
}

// ============================================================
// ORDER HISTORY
// ============================================================
async function loadOrderHistory() {
  const container = document.getElementById('orders-list');
  if (!container) return;

  try {
    const session = await getSession();
    if (!session) return;

    const { data: orders, error } = await _supabase
      .from('commandes')
      .select(`
        *,
        commande_items(produit_nom, produit_image, quantite, prix_total),
        zones_livraison(nom)
      `)
      .eq('user_id', session.user.id)
      .order('created_at', { ascending: false });

    if (error) throw error;

    if (!orders || orders.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <div class="empty-icon">📦</div>
          <h3>Aucune commande</h3>
          <p>Vous n'avez pas encore passé de commande.</p>
          <a href="boutique.html" class="btn btn-primary">Voir la boutique</a>
        </div>
      `;
      return;
    }

    container.innerHTML = orders.map(order => renderOrderCard(order)).join('');

  } catch (err) {
    console.error('Error loading orders:', err);
    container.innerHTML = '<p class="text-muted text-center">Erreur de chargement des commandes.</p>';
  }
}

function renderOrderCard(order) {
  const items = order.commande_items || [];
  const maxPreview = 4;
  const previewItems = items.slice(0, maxPreview);
  const moreCount = items.length - maxPreview;

  return `
    <div class="order-card">
      <div class="order-card-header">
        <div>
          <span class="order-number">${order.numero_commande}</span>
          <span class="order-date">${formatDateTime(order.created_at)}</span>
        </div>
        <div style="display:flex;gap:8px;align-items:center">
          <span class="status-badge status-${order.statut}">${getStatusLabel(order.statut)}</span>
          <span class="status-badge status-${order.statut_paiement}">${getStatusLabel(order.statut_paiement)}</span>
        </div>
      </div>
      <div class="order-card-body">
        <div class="order-items-preview">
          ${previewItems.map(item => `
            <div class="item-thumb">
              ${item.produit_image
                ? `<img src="${item.produit_image}" alt="${item.produit_nom}" loading="lazy"/>`
                : '<div style="display:flex;align-items:center;justify-content:center;height:100%;font-size:1.2rem">💊</div>'}
            </div>
          `).join('')}
          ${moreCount > 0 ? `<div class="more-items">+${moreCount}</div>` : ''}
        </div>
        <p class="text-sm text-muted">
          ${items.length} article${items.length > 1 ? 's' : ''}
          ${order.zones_livraison ? ' • ' + order.zones_livraison.nom : ''}
        </p>
      </div>
      <div class="order-card-footer">
        <span class="order-total">${formatPrix(order.total)}</span>
        <span class="text-sm text-muted">${getPaymentMethodLabel(order.methode_paiement)}</span>
      </div>
    </div>
  `;
}
