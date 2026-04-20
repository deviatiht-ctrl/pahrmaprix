// ============================================================
// ADMIN — Lis pwodui, efase, toggle
// ============================================================

let adminProducts = [];

document.addEventListener('DOMContentLoaded', async () => {
  const admin = await checkAdminAuth();
  if (!admin) return;

  initAdminSidebar();
  await updateNotifBadge();
  await loadAdminProducts();
  initProductSearch();
});

async function loadAdminProducts() {
  const tbody = document.getElementById('products-tbody');
  if (!tbody) return;

  tbody.innerHTML = '<tr><td colspan="8" class="text-center" style="padding:40px"><div class="spinner" style="margin:0 auto"></div></td></tr>';

  try {
    const { data, error } = await _supabase
      .from('produits')
      .select(`*, categories(nom)`)
      .order('created_at', { ascending: false });

    if (error) throw error;

    adminProducts = data || [];
    renderProductsTable(adminProducts);

  } catch (err) {
    console.error('Error loading products:', err);
    tbody.innerHTML = '<tr><td colspan="8" class="text-center text-muted" style="padding:40px">Erreur de chargement</td></tr>';
  }
}

function renderProductsTable(products) {
  const tbody = document.getElementById('products-tbody');
  if (!tbody) return;

  const countEl = document.getElementById('products-count');
  if (countEl) countEl.textContent = `${products.length} produit${products.length !== 1 ? 's' : ''}`;

  if (products.length === 0) {
    tbody.innerHTML = '<tr><td colspan="8" class="text-center text-muted" style="padding:40px">Aucun produit</td></tr>';
    return;
  }

  tbody.innerHTML = products.map(p => {
    const img = (p.images && p.images.length > 0) ? p.images[0] : null;
    const hasPromo = p.prix_promo && p.prix_promo < p.prix;

    return `
      <tr>
        <td>
          <div style="display:flex;align-items:center;gap:12px">
            <div style="width:48px;height:48px;border-radius:8px;overflow:hidden;background:var(--gray-50);flex-shrink:0">
              ${img ? `<img src="${img}" alt="" style="width:100%;height:100%;object-fit:cover"/>` : '<div style="display:flex;align-items:center;justify-content:center;height:100%;font-size:1.3rem">💊</div>'}
            </div>
            <div>
              <div style="font-weight:600;font-size:0.9rem">${p.nom}</div>
              <div style="font-size:0.75rem;color:var(--gray-400)">${p.dosage || ''} ${p.forme || ''}</div>
            </div>
          </div>
        </td>
        <td>${p.categories?.nom || '—'}</td>
        <td>
          ${hasPromo ? `<span style="text-decoration:line-through;color:var(--gray-400);font-size:0.8rem">${formatPrix(p.prix)}</span><br>` : ''}
          <strong style="color:var(--green)">${formatPrix(hasPromo ? p.prix_promo : p.prix)}</strong>
        </td>
        <td>
          <span class="${p.stock <= (p.stock_min_alerte || 10) ? 'text-danger' : ''}" style="font-weight:600">${p.stock}</span>
        </td>
        <td>${p.necessite_ordonnance ? '<span class="badge badge-warning">Oui</span>' : '<span class="badge badge-gray">Non</span>'}</td>
        <td>${p.est_vedette ? '<span class="badge badge-green">Vedette</span>' : ''}</td>
        <td>
          <label class="toggle" title="${p.est_actif ? 'Actif' : 'Inactif'}">
            <input type="checkbox" ${p.est_actif ? 'checked' : ''} onchange="toggleProductActive('${p.id}', this.checked)">
            <span class="toggle-slider"></span>
          </label>
        </td>
        <td>
          <div style="display:flex;gap:8px">
            <a href="produit-form.html?id=${p.id}" class="btn btn-sm btn-ghost" title="Modifier">✏️</a>
            <button class="btn btn-sm btn-ghost" onclick="deleteProduct('${p.id}', '${p.nom.replace(/'/g, "\\'")}')" title="Supprimer" style="color:var(--danger)">🗑</button>
          </div>
        </td>
      </tr>
    `;
  }).join('');
}

function initProductSearch() {
  const searchInput = document.getElementById('product-search');
  if (!searchInput) return;

  searchInput.addEventListener('input', debounce((e) => {
    const q = e.target.value.toLowerCase().trim();
    if (!q) {
      renderProductsTable(adminProducts);
      return;
    }

    const filtered = adminProducts.filter(p => {
      return `${p.nom} ${p.dosage || ''} ${p.forme || ''} ${p.fabricant || ''}`.toLowerCase().includes(q);
    });

    renderProductsTable(filtered);
  }, 300));
}

async function toggleProductActive(productId, isActive) {
  try {
    const { error } = await _supabase
      .from('produits')
      .update({ est_actif: isActive })
      .eq('id', productId);

    if (error) throw error;

    const product = adminProducts.find(p => p.id === productId);
    if (product) product.est_actif = isActive;

    showToast(isActive ? 'Produit activé' : 'Produit désactivé', 'success');
  } catch (err) {
    console.error('Error toggling product:', err);
    showToast('Erreur', 'error');
  }
}

async function deleteProduct(productId, productName) {
  if (!confirm(`Supprimer "${productName}" ? Cette action est irréversible.`)) return;

  try {
    const { error } = await _supabase
      .from('produits')
      .delete()
      .eq('id', productId);

    if (error) throw error;

    adminProducts = adminProducts.filter(p => p.id !== productId);
    renderProductsTable(adminProducts);
    showToast('Produit supprimé', 'success');
  } catch (err) {
    console.error('Error deleting product:', err);
    showToast('Erreur lors de la suppression', 'error');
  }
}
