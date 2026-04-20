function formatPrix(prix) {
  if (prix === null || prix === undefined) return 'HTG 0.00';
  return 'HTG ' + Number(prix).toLocaleString('fr-HT', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function slugify(text) {
  if (!text) return '';
  return text
    .toString()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function showToast(message, type = 'success', duration = 4000) {
  let container = document.getElementById('toast-container');
  if (!container) {
    container = document.createElement('div');
    container.id = 'toast-container';
    container.className = 'toast-container';
    document.body.appendChild(container);
  }

  const icons = {
    success: '<i data-lucide="check"></i>',
    error: '<i data-lucide="x"></i>',
    warning: '<i data-lucide="alert-triangle"></i>',
    info: '<i data-lucide="info"></i>'
  };

  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.innerHTML = `
    <span class="toast-icon">${icons[type] || icons.info}</span>
    <span class="toast-message">${message}</span>
    <button class="toast-close" onclick="this.parentElement.remove()">✕</button>
  `;

  container.appendChild(toast);
  if (typeof lucide !== 'undefined') lucide.createIcons();

  setTimeout(() => {
    toast.classList.add('toast-out');
    setTimeout(() => toast.remove(), 300);
  }, duration);
}

function debounce(fn, delay = 300) {
  let timer;
  return function (...args) {
    clearTimeout(timer);
    timer = setTimeout(() => fn.apply(this, args), delay);
  };
}

function throttle(fn, limit = 300) {
  let inThrottle;
  return function (...args) {
    if (!inThrottle) {
      fn.apply(this, args);
      inThrottle = true;
      setTimeout(() => (inThrottle = false), limit);
    }
  };
}

function formatDate(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  return d.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

function formatDateTime(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  return d.toLocaleDateString('fr-FR', {
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit'
  });
}

function timeAgo(dateStr) {
  const now = new Date();
  const date = new Date(dateStr);
  const diff = Math.floor((now - date) / 1000);
  if (diff < 60) return 'À l\'instant';
  if (diff < 3600) return Math.floor(diff / 60) + ' min';
  if (diff < 86400) return Math.floor(diff / 3600) + 'h';
  if (diff < 604800) return Math.floor(diff / 86400) + 'j';
  return formatDate(dateStr);
}

function getCartItems() {
  try {
    return JSON.parse(localStorage.getItem('pharmaplus_cart') || '[]');
  } catch {
    return [];
  }
}

function saveCartItems(items) {
  localStorage.setItem('pharmaplus_cart', JSON.stringify(items));
  updateCartBadge();
  window.dispatchEvent(new Event('cart-updated'));
}

function addToCart(product, quantity = 1) {
  const items = getCartItems();
  const existing = items.find(i => i.id === product.id);

  if (existing) {
    existing.quantite = Math.min(existing.quantite + quantity, product.stock || 999);
  } else {
    items.push({
      id: product.id,
      nom: product.nom,
      slug: product.slug,
      prix: product.prix_promo || product.prix,
      prix_original: product.prix,
      image: (product.images && product.images.length > 0) ? product.images[0] : null,
      dosage: product.dosage,
      forme: product.forme,
      necessite_ordonnance: product.necessite_ordonnance,
      quantite: quantity,
      stock: product.stock
    });
  }

  saveCartItems(items);
  showToast(`${product.nom} ajouté au panier`, 'success');
}

function removeFromCart(productId) {
  let items = getCartItems();
  items = items.filter(i => i.id !== productId);
  saveCartItems(items);
}

function updateCartQuantity(productId, quantity) {
  const items = getCartItems();
  const item = items.find(i => i.id === productId);
  if (item) {
    if (quantity <= 0) {
      removeFromCart(productId);
      return;
    }
    item.quantite = Math.min(quantity, item.stock || 999);
    saveCartItems(items);
  }
}

function getCartTotal() {
  const items = getCartItems();
  return items.reduce((sum, i) => sum + (i.prix * i.quantite), 0);
}

function getCartCount() {
  const items = getCartItems();
  return items.reduce((sum, i) => sum + i.quantite, 0);
}

function clearCart() {
  localStorage.removeItem('pharmaplus_cart');
  updateCartBadge();
  window.dispatchEvent(new Event('cart-updated'));
}

function updateCartBadge() {
  const count = getCartCount();
  document.querySelectorAll('.cart-badge-count').forEach(el => {
    if (count > 0) {
      el.textContent = count > 99 ? '99+' : count;
      el.style.display = 'flex';
    } else {
      el.style.display = 'none';
    }
  });
}

function cartHasOrdonnanceItems() {
  const items = getCartItems();
  return items.some(i => i.necessite_ordonnance);
}

function renderStars(rating, maxStars = 5) {
  let html = '<div class="stars">';
  for (let i = 1; i <= maxStars; i++) {
    html += `<span class="star ${i <= Math.round(rating) ? 'filled' : ''}">★</span>`;
  }
  html += '</div>';
  return html;
}

function generateProductCard(product) {
  const hasPromo = product.prix_promo && product.prix_promo < product.prix;
  const imageUrl = (product.images && product.images.length > 0) ? product.images[0] : null;
  const needsOrdo = product.necessite_ordonnance;

  return `
    <div class="product-card" data-id="${product.id}">
      <a href="produit.html?slug=${product.slug}" class="card-image">
        ${imageUrl
      ? `<img src="${imageUrl}" alt="${product.nom}" loading="lazy"/>`
      : '<div class="placeholder-img"><i data-lucide="pill"></i></div>'}
        <div class="card-badges">
          ${needsOrdo ? '<span class="badge badge-ordonnance"><i data-lucide="clipboard-list"></i> Ordonnance</span>' : ''}
          ${hasPromo ? '<span class="badge badge-promo">PROMO</span>' : ''}
        </div>
      </a>
      <div class="card-body">
        ${product.categorie_nom ? `<span class="card-category">${product.categorie_nom}</span>` : ''}
        <h3 class="card-title">
          <a href="produit.html?slug=${product.slug}">${product.nom}</a>
        </h3>
        ${product.dosage ? `<span class="card-dosage">${product.dosage} ${product.forme || ''}</span>` : ''}
        <div class="card-footer">
          <div class="card-price">
            ${hasPromo ? `<span class="old-price">${formatPrix(product.prix)}</span>` : ''}
            ${formatPrix(hasPromo ? product.prix_promo : product.prix)}
          </div>
          ${needsOrdo
      ? '<span class="btn-ordo-required">Ordonnance requise</span>'
      : `<button class="btn-add-cart" onclick="handleAddToCart(event, '${product.id}')" title="Ajouter au panier"
               ${product.stock <= 0 ? 'disabled' : ''}><i data-lucide="plus"></i></button>`}
        </div>
      </div>
    </div>
  `;
}

function generateSkeletonCards(count = 6) {
  let html = '';
  for (let i = 0; i < count; i++) {
    html += `
      <div class="product-card">
        <div class="card-image"><div class="skeleton skeleton-image"></div></div>
        <div class="card-body">
          <div class="skeleton skeleton-text" style="width:40%"></div>
          <div class="skeleton skeleton-title"></div>
          <div class="skeleton skeleton-text" style="width:50%"></div>
          <div style="margin-top:auto;padding-top:12px;border-top:1px solid var(--gray-100)">
            <div class="skeleton skeleton-text" style="width:30%"></div>
          </div>
        </div>
      </div>
    `;
  }
  return html;
}

async function handleAddToCart(event, productId) {
  event.preventDefault();
  event.stopPropagation();

  const btn = event.currentTarget;
  btn.disabled = true;

  try {
    const { data: product, error } = await _supabase
      .from('produits')
      .select('id, nom, slug, prix, prix_promo, images, dosage, forme, necessite_ordonnance, stock')
      .eq('id', productId)
      .single();

    if (error || !product) {
      showToast('Produit introuvable', 'error');
      return;
    }

    if (product.necessite_ordonnance) {
      showToast('Ce produit nécessite une ordonnance', 'warning');
      return;
    }

    if (product.stock <= 0) {
      showToast('Produit en rupture de stock', 'error');
      return;
    }

    addToCart(product);
  } catch (err) {
    console.error(err);
    showToast('Erreur lors de l\'ajout', 'error');
  } finally {
    btn.disabled = false;
  }
}

function getStatusLabel(statut) {
  const labels = {
    'en_attente': 'En attente',
    'confirmee': 'Confirmée',
    'en_preparation': 'En préparation',
    'prete': 'Prête',
    'en_livraison': 'En livraison',
    'livree': 'Livrée',
    'annulee': 'Annulée',
    'remboursee': 'Remboursée',
    'non_paye': 'Non payé',
    'paye': 'Payé',
    'rembourse': 'Remboursé',
    'echec': 'Échec',
    'en_attente_ordo': 'En attente',
    'approuvee': 'Approuvée',
    'rejetee': 'Rejetée',
    'expiree': 'Expirée'
  };
  return labels[statut] || statut;
}

function getPaymentMethodLabel(method) {
  const labels = {
    'stripe': '💳 Carte bancaire',
    'moncash': '📱 MonCash',
    'natcash': '📱 NatCash',
    'unibank': '🏦 UniBank',
    'sogebank': '🏦 SogeBank',
    'especes': '💵 Espèces'
  };
  return labels[method] || method;
}

function copyToClipboard(elementId) {
  const el = document.getElementById(elementId);
  if (el) {
    navigator.clipboard.writeText(el.textContent.trim()).then(() => {
      showToast('Copié !', 'success', 2000);
    });
  }
}
