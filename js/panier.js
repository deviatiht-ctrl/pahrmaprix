// ============================================================
// PANIER (CART) PAGE
// ============================================================

document.addEventListener('DOMContentLoaded', () => {
  renderCart();
  window.addEventListener('cart-updated', renderCart);
});

function renderCart() {
  const items = getCartItems();
  const container = document.getElementById('panier-container');
  if (!container) return;

  if (items.length === 0) {
    container.innerHTML = `
      <div class="panier-empty">
        <div class="empty-icon">🛒</div>
        <h2>Votre panier est vide</h2>
        <p>Parcourez notre boutique et ajoutez des produits à votre panier.</p>
        <a href="boutique.html" class="btn btn-primary">Voir la boutique</a>
      </div>
    `;
    return;
  }

  const sousTotal = getCartTotal();
  const hasOrdoItems = cartHasOrdonnanceItems();
  const livGratuite = sousTotal >= CONFIG.LIVRAISON_GRATUITE_MIN;
  const progressPct = Math.min(100, (sousTotal / CONFIG.LIVRAISON_GRATUITE_MIN) * 100);
  const restant = CONFIG.LIVRAISON_GRATUITE_MIN - sousTotal;

  container.innerHTML = `
    <div class="panier-layout">
      <div class="panier-items">
        <div class="panier-header">
          <h2>Panier <span class="item-count">(${items.length} article${items.length > 1 ? 's' : ''})</span></h2>
          <button class="clear-cart" onclick="confirmClearCart()">Vider le panier</button>
        </div>
        ${items.map(item => renderCartItem(item)).join('')}
      </div>

      <div class="panier-summary">
        <h3>Résumé de la commande</h3>

        <div class="summary-row">
          <span class="summary-label">Sous-total</span>
          <span class="summary-value">${formatPrix(sousTotal)}</span>
        </div>
        <div class="summary-row">
          <span class="summary-label">Livraison</span>
          <span class="summary-value text-muted">Calculé au checkout</span>
        </div>

        ${!livGratuite ? `
          <div class="summary-delivery-progress">
            <div class="delivery-progress-bar">
              <div class="delivery-progress-fill" style="width:${progressPct}%"></div>
            </div>
            <p class="delivery-progress-text">Plus que ${formatPrix(restant)} pour la livraison gratuite</p>
          </div>
        ` : `
          <div class="summary-free-delivery">🎉 Livraison gratuite !</div>
        `}

        <div class="summary-row summary-total">
          <span class="summary-label">Total estimé</span>
          <span class="summary-value">${formatPrix(sousTotal)}</span>
        </div>

        ${hasOrdoItems ? `
          <div class="summary-ordo-warning">
            ⚠️ Votre panier contient des médicaments nécessitant une ordonnance.
            <a href="ordonnance.html">Soumettre une ordonnance →</a>
          </div>
        ` : ''}

        <a href="commande.html" class="btn btn-primary btn-block btn-checkout">
          Passer la commande
        </a>
        <a href="boutique.html" class="continue-shopping">← Continuer mes achats</a>
      </div>
    </div>
  `;
}

function renderCartItem(item) {
  const totalItem = item.prix * item.quantite;

  return `
    <div class="cart-item" data-id="${item.id}">
      <div class="item-image">
        ${item.image
      ? `<img src="${item.image}" alt="${item.nom}" loading="lazy"/>`
      : '<div class="placeholder-img">💊</div>'}
      </div>
      <div class="item-details">
        <div class="item-name">
          <a href="produit.html?slug=${item.slug}">${item.nom}</a>
        </div>
        ${item.dosage ? `<div class="item-dosage">${item.dosage} ${item.forme || ''}</div>` : ''}
        <div class="item-unit-price">${formatPrix(item.prix)} / unité</div>
        ${item.necessite_ordonnance ? '<span class="ordo-badge">📋 Ordonnance requise</span>' : ''}
      </div>
      <div class="item-actions">
        <div class="item-price">${formatPrix(totalItem)}</div>
        <div class="qty-control">
          <button onclick="changeCartQty('${item.id}', -1)">−</button>
          <span class="qty-value">${item.quantite}</span>
          <button onclick="changeCartQty('${item.id}', 1)">+</button>
        </div>
        <button class="item-remove" onclick="removeCartItem('${item.id}')">🗑 Supprimer</button>
      </div>
    </div>
  `;
}

function changeCartQty(productId, delta) {
  const items = getCartItems();
  const item = items.find(i => i.id === productId);
  if (!item) return;

  const newQty = item.quantite + delta;
  if (newQty <= 0) {
    removeCartItem(productId);
    return;
  }

  updateCartQuantity(productId, newQty);
  renderCart();
}

function removeCartItem(productId) {
  removeFromCart(productId);
  renderCart();
  showToast('Produit retiré du panier', 'info');
}

function confirmClearCart() {
  if (confirm('Êtes-vous sûr de vouloir vider votre panier ?')) {
    clearCart();
    renderCart();
    showToast('Panier vidé', 'info');
  }
}
