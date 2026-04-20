// ============================================================
// HOME PAGE — Pwodui vedèt, kategori, livrezon
// ============================================================

document.addEventListener('DOMContentLoaded', async () => {
  await loadFeaturedProducts();
  await loadDeliveryZones();
  initCategoryIcons();
});

// ============================================================
// CATEGORY ICONS MAP
// ============================================================
const categoryIcons = {
  'medicaments': '💊',
  'douleur-fievre': '🤒',
  'antibiotiques': '💉',
  'vitamines': '🍊',
  'soins-peau': '🧴',
  'hygiene': '🧼',
  'materiel-medical': '🩺',
  'bebe-enfant': '👶',
  'grossesse': '🤰',
  'diabete': '🩸'
};

function initCategoryIcons() {
  document.querySelectorAll('.category-card').forEach(card => {
    const slug = card.dataset.slug;
    const iconEl = card.querySelector('.cat-icon span');
    if (iconEl && categoryIcons[slug]) {
      iconEl.textContent = categoryIcons[slug];
    }
  });
}

// ============================================================
// FEATURED PRODUCTS
// ============================================================
async function loadFeaturedProducts() {
  const container = document.getElementById('featured-products');
  if (!container) return;

  container.innerHTML = generateSkeletonCards(4);

  try {
    const { data: products, error } = await _supabase
      .from('produits')
      .select(`
        id, nom, slug, prix, prix_promo, images, dosage, forme,
        necessite_ordonnance, stock, est_vedette, vendu_count,
        categories(nom)
      `)
      .eq('est_actif', true)
      .eq('est_vedette', true)
      .order('vendu_count', { ascending: false })
      .limit(8);

    if (error) throw error;

    if (!products || products.length === 0) {
      // Fallback: load any active products
      const { data: fallback } = await _supabase
        .from('produits')
        .select(`
          id, nom, slug, prix, prix_promo, images, dosage, forme,
          necessite_ordonnance, stock, vendu_count,
          categories(nom)
        `)
        .eq('est_actif', true)
        .order('vendu_count', { ascending: false })
        .limit(8);

      renderFeaturedProducts(container, fallback || []);
    } else {
      renderFeaturedProducts(container, products);
    }
  } catch (err) {
    console.error('Error loading featured products:', err);
    container.innerHTML = `
      <div class="empty-state" style="grid-column:1/-1">
        <div class="empty-icon"><i data-lucide="pill"></i></div>
        <h3>Impossible de charger les produits</h3>
        <p>Vérifiez votre connexion et réessayez.</p>
        <button class="btn btn-outline" onclick="location.reload()">Réessayer</button>
      </div>
    `;
    if (typeof lucide !== 'undefined') lucide.createIcons();
  }
}

function renderFeaturedProducts(container, products) {
  if (products.length === 0) {
    container.innerHTML = `
      <div class="empty-state" style="grid-column:1/-1">
        <div class="empty-icon"><i data-lucide="pill"></i></div>
        <h3>Aucun produit vedette</h3>
        <p>Nos produits seront bientôt disponibles.</p>
      </div>
    `;
    if (typeof lucide !== 'undefined') lucide.createIcons();
    return;
  }

  container.innerHTML = products.map(p => {
    p.categorie_nom = p.categories?.nom || '';
    return generateProductCard(p);
  }).join('');
  if (typeof lucide !== 'undefined') lucide.createIcons();
}

// ============================================================
// DELIVERY ZONES
// ============================================================
async function loadDeliveryZones() {
  const container = document.getElementById('delivery-zones');
  if (!container) return;

  try {
    const { data: zones, error } = await _supabase
      .from('zones_livraison')
      .select('*')
      .eq('actif', true)
      .order('frais', { ascending: true });

    if (error) throw error;

    if (!zones || zones.length === 0) {
      container.innerHTML = '<p class="text-muted text-center">Zones de livraison bientôt disponibles.</p>';
      return;
    }

    container.innerHTML = zones.map(z => `
      <div class="delivery-card">
        <div class="delivery-icon"><i data-lucide="truck"></i></div>
        <div class="delivery-info">
          <h4>${z.nom}</h4>
          <span class="delivery-price">${formatPrix(z.frais)}</span>
          <span class="delivery-time">${z.delai_heures}h de livraison</span>
        </div>
      </div>
    `).join('');
    if (typeof lucide !== 'undefined') lucide.createIcons();
  } catch (err) {
    console.error('Error loading zones:', err);
  }
}
