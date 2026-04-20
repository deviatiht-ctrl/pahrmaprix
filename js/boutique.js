// ============================================================
// BOUTIQUE PAGE — Griy, filtre, rechèch, paginasyon
// ============================================================

let allProducts = [];
let filteredProducts = [];
let currentPage = 1;
const productsPerPage = 12;
let currentFilters = {
  search: '',
  categories: [],
  priceMax: 50000,
  forme: [],
  disponibleOnly: false,
  ordonnanceOnly: false,
  sort: 'popularite'
};

document.addEventListener('DOMContentLoaded', async () => {
  await loadCategories();
  await loadProducts();
  initSearch();
  initFilters();
  initSort();
  checkUrlParams();
});

// ============================================================
// LOAD CATEGORIES FOR FILTER
// ============================================================
async function loadCategories() {
  const container = document.getElementById('filter-categories');
  if (!container) return;

  try {
    const { data, error } = await _supabase
      .from('categories')
      .select('id, nom, slug')
      .eq('actif', true)
      .order('ordre');

    if (error) throw error;

    container.innerHTML = (data || []).map(c => `
      <label class="filter-checkbox">
        <input type="checkbox" value="${c.slug}" data-id="${c.id}">
        <span>${c.nom}</span>
      </label>
    `).join('');
  } catch (err) {
    console.error('Error loading categories:', err);
  }
}

// ============================================================
// LOAD PRODUCTS
// ============================================================
async function loadProducts() {
  const grid = document.getElementById('products-grid');
  if (!grid) return;

  grid.innerHTML = generateSkeletonCards(productsPerPage);

  try {
    const { data, error } = await _supabase
      .from('produits')
      .select(`
        id, nom, slug, prix, prix_promo, images, dosage, forme,
        necessite_ordonnance, stock, est_vedette, vendu_count,
        categorie_id, categories(nom, slug)
      `)
      .eq('est_actif', true)
      .order('vendu_count', { ascending: false });

    if (error) throw error;

    allProducts = (data || []).map(p => ({
      ...p,
      categorie_nom: p.categories?.nom || '',
      categorie_slug: p.categories?.slug || ''
    }));

    applyFilters();
  } catch (err) {
    console.error('Error loading products:', err);
    grid.innerHTML = `
      <div class="empty-state" style="grid-column:1/-1">
        <div class="empty-icon"><i data-lucide="pill"></i></div>
        <h3>Erreur de chargement</h3>
        <p>Impossible de charger les produits.</p>
        <button class="btn btn-outline" onclick="location.reload()">Réessayer</button>
      </div>
    `;
  }
}

// ============================================================
// SEARCH
// ============================================================
function initSearch() {
  const searchInput = document.getElementById('boutique-search');
  const clearBtn = document.getElementById('search-clear');
  if (!searchInput) return;

  const debouncedSearch = debounce((value) => {
    currentFilters.search = value.toLowerCase().trim();
    currentPage = 1;
    applyFilters();
  }, 300);

  searchInput.addEventListener('input', (e) => {
    const val = e.target.value;
    debouncedSearch(val);
    if (clearBtn) {
      clearBtn.classList.toggle('visible', val.length > 0);
    }
  });

  if (clearBtn) {
    clearBtn.addEventListener('click', () => {
      searchInput.value = '';
      currentFilters.search = '';
      clearBtn.classList.remove('visible');
      currentPage = 1;
      applyFilters();
    });
  }
}

// ============================================================
// FILTERS
// ============================================================
function initFilters() {
  // Category checkboxes
  document.addEventListener('change', (e) => {
    if (e.target.closest('#filter-categories input')) {
      const checked = document.querySelectorAll('#filter-categories input:checked');
      currentFilters.categories = Array.from(checked).map(c => c.value);
      currentPage = 1;
      applyFilters();
    }
  });

  // Price range
  const priceRange = document.getElementById('price-range');
  const priceValue = document.getElementById('price-value');
  if (priceRange) {
    priceRange.addEventListener('input', (e) => {
      currentFilters.priceMax = parseInt(e.target.value);
      if (priceValue) priceValue.textContent = formatPrix(currentFilters.priceMax);
      currentPage = 1;
      applyFilters();
    });
  }

  // Forme checkboxes
  document.addEventListener('change', (e) => {
    if (e.target.closest('#filter-forme input')) {
      const checked = document.querySelectorAll('#filter-forme input:checked');
      currentFilters.forme = Array.from(checked).map(c => c.value);
      currentPage = 1;
      applyFilters();
    }
  });

  // Toggle: disponible only
  const dispToggle = document.getElementById('filter-disponible');
  if (dispToggle) {
    dispToggle.addEventListener('change', () => {
      currentFilters.disponibleOnly = dispToggle.checked;
      currentPage = 1;
      applyFilters();
    });
  }

  // Toggle: ordonnance only
  const ordoToggle = document.getElementById('filter-ordonnance');
  if (ordoToggle) {
    ordoToggle.addEventListener('change', () => {
      currentFilters.ordonnanceOnly = ordoToggle.checked;
      currentPage = 1;
      applyFilters();
    });
  }

  // Clear all filters
  const clearBtn = document.getElementById('clear-filters');
  if (clearBtn) {
    clearBtn.addEventListener('click', clearAllFilters);
  }

  // Mobile filter sheet
  const mobileFilterBtn = document.getElementById('mobile-filter-btn');
  const filterOverlay = document.getElementById('filter-overlay');
  const closeFilterBtn = document.getElementById('close-filter-sheet');
  const applyFilterBtn = document.getElementById('apply-filters-btn');

  if (mobileFilterBtn && filterOverlay) {
    mobileFilterBtn.addEventListener('click', () => filterOverlay.classList.add('active'));

    if (closeFilterBtn) {
      closeFilterBtn.addEventListener('click', () => filterOverlay.classList.remove('active'));
    }

    filterOverlay.addEventListener('click', (e) => {
      if (e.target === filterOverlay) filterOverlay.classList.remove('active');
    });

    if (applyFilterBtn) {
      applyFilterBtn.addEventListener('click', () => filterOverlay.classList.remove('active'));
    }
  }
}

function clearAllFilters() {
  currentFilters = {
    search: '',
    categories: [],
    priceMax: 50000,
    forme: [],
    disponibleOnly: false,
    ordonnanceOnly: false,
    sort: currentFilters.sort
  };

  // Reset UI
  document.querySelectorAll('#filter-categories input, #filter-forme input').forEach(i => i.checked = false);
  const priceRange = document.getElementById('price-range');
  if (priceRange) priceRange.value = 50000;
  const priceValue = document.getElementById('price-value');
  if (priceValue) priceValue.textContent = formatPrix(50000);
  const dispToggle = document.getElementById('filter-disponible');
  if (dispToggle) dispToggle.checked = false;
  const ordoToggle = document.getElementById('filter-ordonnance');
  if (ordoToggle) ordoToggle.checked = false;
  const searchInput = document.getElementById('boutique-search');
  if (searchInput) searchInput.value = '';

  currentPage = 1;
  applyFilters();
}

// ============================================================
// SORT
// ============================================================
function initSort() {
  const sortSelect = document.getElementById('sort-select');
  if (!sortSelect) return;

  sortSelect.addEventListener('change', () => {
    currentFilters.sort = sortSelect.value;
    currentPage = 1;
    applyFilters();
  });
}

// ============================================================
// CHECK URL PARAMS
// ============================================================
function checkUrlParams() {
  const params = new URLSearchParams(window.location.search);
  const cat = params.get('categorie');
  if (cat) {
    currentFilters.categories = [cat];
    const checkbox = document.querySelector(`#filter-categories input[value="${cat}"]`);
    if (checkbox) checkbox.checked = true;
    applyFilters();
  }

  const search = params.get('q');
  if (search) {
    currentFilters.search = search.toLowerCase();
    const searchInput = document.getElementById('boutique-search');
    if (searchInput) searchInput.value = search;
    applyFilters();
  }
}

// ============================================================
// APPLY FILTERS & RENDER
// ============================================================
function applyFilters() {
  filteredProducts = allProducts.filter(p => {
    // Search
    if (currentFilters.search) {
      const q = currentFilters.search;
      const searchable = `${p.nom} ${p.dosage || ''} ${p.forme || ''} ${p.categorie_nom}`.toLowerCase();
      if (!searchable.includes(q)) return false;
    }

    // Categories
    if (currentFilters.categories.length > 0) {
      if (!currentFilters.categories.includes(p.categorie_slug)) return false;
    }

    // Price
    const prix = p.prix_promo || p.prix;
    if (prix > currentFilters.priceMax) return false;

    // Forme
    if (currentFilters.forme.length > 0) {
      if (!currentFilters.forme.includes(p.forme)) return false;
    }

    // Disponible
    if (currentFilters.disponibleOnly && p.stock <= 0) return false;

    // Ordonnance
    if (currentFilters.ordonnanceOnly && !p.necessite_ordonnance) return false;

    return true;
  });

  // Sort
  sortProducts();

  // Render
  renderProducts();
  renderPagination();
  updateResultsCount();
}

function sortProducts() {
  switch (currentFilters.sort) {
    case 'prix_asc':
      filteredProducts.sort((a, b) => (a.prix_promo || a.prix) - (b.prix_promo || b.prix));
      break;
    case 'prix_desc':
      filteredProducts.sort((a, b) => (b.prix_promo || b.prix) - (a.prix_promo || a.prix));
      break;
    case 'nom_asc':
      filteredProducts.sort((a, b) => a.nom.localeCompare(b.nom));
      break;
    case 'nouveautes':
      filteredProducts.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
      break;
    case 'popularite':
    default:
      filteredProducts.sort((a, b) => (b.vendu_count || 0) - (a.vendu_count || 0));
      break;
  }
}

function renderProducts() {
  const grid = document.getElementById('products-grid');
  if (!grid) return;

  const start = (currentPage - 1) * productsPerPage;
  const end = start + productsPerPage;
  const pageProducts = filteredProducts.slice(start, end);

  if (pageProducts.length === 0) {
    grid.innerHTML = `
      <div class="empty-state" style="grid-column:1/-1">
        <div class="empty-icon"><i data-lucide="search"></i></div>
        <h3>Aucun produit trouvé</h3>
        <p>Essayez de modifier vos filtres ou votre recherche.</p>
        <button class="btn btn-outline" onclick="clearAllFilters()">Effacer les filtres</button>
      </div>
    `;
    return;
  }

  grid.innerHTML = pageProducts.map(p => generateProductCard(p)).join('');
  if (typeof lucide !== 'undefined') lucide.createIcons();
}

function renderPagination() {
  const container = document.getElementById('pagination');
  if (!container) return;

  const totalPages = Math.ceil(filteredProducts.length / productsPerPage);
  if (totalPages <= 1) {
    container.innerHTML = '';
    return;
  }

  let html = '';
  html += `<button ${currentPage === 1 ? 'disabled' : ''} onclick="goToPage(${currentPage - 1})">‹</button>`;

  for (let i = 1; i <= totalPages; i++) {
    if (i === 1 || i === totalPages || (i >= currentPage - 1 && i <= currentPage + 1)) {
      html += `<button class="${i === currentPage ? 'active' : ''}" onclick="goToPage(${i})">${i}</button>`;
    } else if (i === currentPage - 2 || i === currentPage + 2) {
      html += '<button disabled>…</button>';
    }
  }

  html += `<button ${currentPage === totalPages ? 'disabled' : ''} onclick="goToPage(${currentPage + 1})">›</button>`;
  container.innerHTML = html;
}

function goToPage(page) {
  const totalPages = Math.ceil(filteredProducts.length / productsPerPage);
  if (page < 1 || page > totalPages) return;
  currentPage = page;
  renderProducts();
  renderPagination();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function updateResultsCount() {
  const el = document.getElementById('results-count');
  if (el) {
    el.innerHTML = `<strong>${filteredProducts.length}</strong> produit${filteredProducts.length !== 1 ? 's' : ''} trouvé${filteredProducts.length !== 1 ? 's' : ''}`;
  }
}
