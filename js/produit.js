// ============================================================
// PRODUCT DETAIL PAGE
// ============================================================

let currentProduct = null;
let currentQuantity = 1;

document.addEventListener('DOMContentLoaded', async () => {
  const params = new URLSearchParams(window.location.search);
  const slug = params.get('slug');

  if (!slug) {
    window.location.href = '/boutique.html';
    return;
  }

  await loadProduct(slug);
});

// ============================================================
// LOAD PRODUCT
// ============================================================
async function loadProduct(slug) {
  const container = document.getElementById('produit-container');
  if (!container) return;

  try {
    const { data: product, error } = await _supabase
      .from('produits')
      .select(`
        *,
        categories(nom, slug)
      `)
      .eq('slug', slug)
      .eq('est_actif', true)
      .single();

    if (error || !product) {
      container.innerHTML = `
        <div class="empty-state">
          <div class="empty-icon">💊</div>
          <h3>Produit introuvable</h3>
          <p>Ce produit n'existe pas ou n'est plus disponible.</p>
          <a href="boutique.html" class="btn btn-primary">Voir la boutique</a>
        </div>
      `;
      return;
    }

    currentProduct = product;
    renderProduct(product);
    await loadReviews(product.id);
    await loadSimilarProducts(product.categorie_id, product.id);

  } catch (err) {
    console.error('Error loading product:', err);
    showToast('Erreur de chargement du produit', 'error');
  }
}

// ============================================================
// RENDER PRODUCT
// ============================================================
function renderProduct(p) {
  // Update page title
  document.title = `${p.nom} — Pharma prix`;

  // Breadcrumb
  const breadcrumb = document.getElementById('produit-breadcrumb');
  if (breadcrumb) {
    breadcrumb.innerHTML = `
      <a href="index.html">Accueil</a> /
      <a href="boutique.html">Boutique</a> /
      ${p.categories ? `<a href="boutique.html?categorie=${p.categories.slug}">${p.categories.nom}</a> /` : ''}
      <span>${p.nom}</span>
    `;
  }

  // Gallery
  const galleryMain = document.getElementById('gallery-main');
  const galleryThumbs = document.getElementById('gallery-thumbs');

  if (p.images && p.images.length > 0) {
    if (galleryMain) {
      galleryMain.innerHTML = `<img src="${p.images[0]}" alt="${p.nom}" id="main-image"/>`;
    }
    if (galleryThumbs) {
      galleryThumbs.innerHTML = p.images.map((img, i) => `
        <div class="gallery-thumb ${i === 0 ? 'active' : ''}" onclick="changeMainImage('${img}', this)">
          <img src="${img}" alt="${p.nom} ${i + 1}" loading="lazy"/>
        </div>
      `).join('');
    }
  } else {
    if (galleryMain) {
      galleryMain.innerHTML = '<div class="placeholder-img">💊</div>';
    }
  }

  // Info
  const catEl = document.getElementById('produit-category');
  if (catEl) catEl.textContent = p.categories?.nom || '';

  const nameEl = document.getElementById('produit-name');
  if (nameEl) nameEl.textContent = p.nom;

  const dciEl = document.getElementById('produit-dci');
  if (dciEl) dciEl.textContent = p.dci || '';
  if (dciEl && !p.dci) dciEl.style.display = 'none';

  // Price
  const priceBox = document.getElementById('produit-price-box');
  if (priceBox) {
    const hasPromo = p.prix_promo && p.prix_promo < p.prix;
    priceBox.innerHTML = `
      ${hasPromo ? `<span class="produit-old-price">${formatPrix(p.prix)}</span>` : ''}
      <span class="produit-price">${formatPrix(hasPromo ? p.prix_promo : p.prix)}</span>
      <span class="produit-devise">${p.devise}</span>
    `;
  }

  // Short description
  const descEl = document.getElementById('produit-desc-courte');
  if (descEl) descEl.textContent = p.description_courte || p.description || '';

  // Meta info
  const metaEl = document.getElementById('produit-meta');
  if (metaEl) {
    let metaHtml = '';
    if (p.dosage) metaHtml += `<div class="meta-item"><span class="meta-label">Dosage</span><span class="meta-value">${p.dosage}</span></div>`;
    if (p.forme) metaHtml += `<div class="meta-item"><span class="meta-label">Forme</span><span class="meta-value">${p.forme}</span></div>`;
    if (p.fabricant) metaHtml += `<div class="meta-item"><span class="meta-label">Fabricant</span><span class="meta-value">${p.fabricant}</span></div>`;
    if (p.date_expiration) metaHtml += `<div class="meta-item"><span class="meta-label">Expiration</span><span class="meta-value">${formatDate(p.date_expiration)}</span></div>`;
    metaEl.innerHTML = metaHtml;
  }

  // Ordonnance alert
  const ordoAlert = document.getElementById('ordonnance-alert');
  if (ordoAlert) {
    if (p.necessite_ordonnance) {
      ordoAlert.style.display = 'flex';
    } else {
      ordoAlert.style.display = 'none';
    }
  }

  // Stock status
  const stockEl = document.getElementById('stock-status');
  if (stockEl) {
    if (p.stock > p.stock_min_alerte) {
      stockEl.className = 'stock-status in-stock';
      stockEl.innerHTML = '<span class="stock-dot"></span> En stock';
    } else if (p.stock > 0) {
      stockEl.className = 'stock-status low-stock';
      stockEl.innerHTML = `<span class="stock-dot"></span> Plus que ${p.stock} en stock`;
    } else {
      stockEl.className = 'stock-status out-of-stock';
      stockEl.innerHTML = '<span class="stock-dot"></span> Rupture de stock';
    }
  }

  // Add to cart button
  const addBtn = document.getElementById('btn-add-to-cart');
  if (addBtn) {
    if (p.necessite_ordonnance) {
      addBtn.disabled = true;
      addBtn.textContent = 'Ordonnance requise';
      addBtn.classList.remove('btn-primary');
      addBtn.classList.add('btn-ghost');
    } else if (p.stock <= 0) {
      addBtn.disabled = true;
      addBtn.textContent = 'Rupture de stock';
    }
  }

  // Quantity controls
  initQuantityControls(p.stock);

  // Tab content
  const descTab = document.getElementById('tab-description');
  if (descTab) descTab.innerHTML = `<p>${p.description || 'Aucune description disponible.'}</p>`;

  const instrTab = document.getElementById('tab-instructions');
  if (instrTab) {
    let instrHtml = '';
    if (p.instructions_usage) instrHtml += `<h3>Instructions d'utilisation</h3><p>${p.instructions_usage}</p>`;
    if (p.contre_indications) instrHtml += `<h3>Contre-indications</h3><p>${p.contre_indications}</p>`;
    if (p.effets_secondaires) instrHtml += `<h3>Effets secondaires</h3><p>${p.effets_secondaires}</p>`;
    instrTab.innerHTML = instrHtml || '<p>Aucune information disponible.</p>';
  }
}

// ============================================================
// IMAGE GALLERY
// ============================================================
function changeMainImage(url, thumbEl) {
  const mainImg = document.getElementById('main-image');
  if (mainImg) mainImg.src = url;

  document.querySelectorAll('.gallery-thumb').forEach(t => t.classList.remove('active'));
  if (thumbEl) thumbEl.classList.add('active');
}

// ============================================================
// QUANTITY CONTROLS
// ============================================================
function initQuantityControls(maxStock) {
  const minusBtn = document.getElementById('qty-minus');
  const plusBtn = document.getElementById('qty-plus');
  const qtyInput = document.getElementById('qty-input');

  if (!minusBtn || !plusBtn || !qtyInput) return;

  minusBtn.addEventListener('click', () => {
    if (currentQuantity > 1) {
      currentQuantity--;
      qtyInput.value = currentQuantity;
    }
  });

  plusBtn.addEventListener('click', () => {
    if (currentQuantity < maxStock) {
      currentQuantity++;
      qtyInput.value = currentQuantity;
    }
  });

  qtyInput.addEventListener('change', () => {
    let val = parseInt(qtyInput.value) || 1;
    val = Math.max(1, Math.min(val, maxStock));
    currentQuantity = val;
    qtyInput.value = val;
  });
}

// ============================================================
// ADD TO CART
// ============================================================
function addProductToCart() {
  if (!currentProduct) return;

  if (currentProduct.necessite_ordonnance) {
    showToast('Ce produit nécessite une ordonnance valide', 'warning');
    return;
  }

  if (currentProduct.stock <= 0) {
    showToast('Produit en rupture de stock', 'error');
    return;
  }

  addToCart(currentProduct, currentQuantity);
}

// ============================================================
// TABS
// ============================================================
function switchTab(tabName) {
  document.querySelectorAll('.produit-tabs .tab').forEach(t => {
    t.classList.toggle('active', t.dataset.tab === tabName);
  });
  document.querySelectorAll('.tab-content').forEach(tc => {
    tc.classList.toggle('active', tc.id === 'tab-' + tabName);
  });
}

// ============================================================
// REVIEWS
// ============================================================
async function loadReviews(productId) {
  const container = document.getElementById('reviews-list');
  if (!container) return;

  try {
    const { data: reviews, error } = await _supabase
      .from('avis')
      .select(`
        *,
        profiles(full_name)
      `)
      .eq('produit_id', productId)
      .eq('verifie', true)
      .order('created_at', { ascending: false })
      .limit(10);

    if (error) throw error;

    if (!reviews || reviews.length === 0) {
      container.innerHTML = '<p class="text-muted">Aucun avis pour ce produit.</p>';
      return;
    }

    // Summary
    const avg = reviews.reduce((s, r) => s + r.note, 0) / reviews.length;
    const summaryEl = document.getElementById('reviews-summary');
    if (summaryEl) {
      summaryEl.innerHTML = `
        <div class="reviews-average">
          <div class="avg-number">${avg.toFixed(1)}</div>
          ${renderStars(avg)}
          <div class="avg-total">${reviews.length} avis</div>
        </div>
      `;
    }

    container.innerHTML = reviews.map(r => `
      <div class="review-card">
        <div class="review-header">
          <div>
            <span class="review-author">${r.profiles?.full_name || 'Anonyme'}</span>
            ${renderStars(r.note)}
          </div>
          <span class="review-date">${timeAgo(r.created_at)}</span>
        </div>
        ${r.commentaire ? `<p class="review-text">${r.commentaire}</p>` : ''}
        ${r.verifie ? '<span class="review-verified">✓ Achat vérifié</span>' : ''}
      </div>
    `).join('');

  } catch (err) {
    console.error('Error loading reviews:', err);
  }
}

// ============================================================
// SUBMIT REVIEW
// ============================================================
async function submitReview() {
  const session = await getSession();
  if (!session) {
    showToast('Connectez-vous pour laisser un avis', 'warning');
    window.location.href = '/login.html?redirect=' + encodeURIComponent(window.location.href);
    return;
  }

  const noteEl = document.querySelector('.stars-input .star.active');
  const commentaire = document.getElementById('review-comment')?.value?.trim();

  // Get rating from stars
  const activeStars = document.querySelectorAll('.stars-input .star.active');
  const note = activeStars.length;

  if (!note || note < 1) {
    showToast('Sélectionnez une note', 'warning');
    return;
  }

  try {
    const { error } = await _supabase.from('avis').insert({
      produit_id: currentProduct.id,
      user_id: session.user.id,
      note: note,
      commentaire: commentaire || null
    });

    if (error) {
      if (error.code === '23505') {
        showToast('Vous avez déjà donné un avis pour ce produit', 'warning');
      } else {
        throw error;
      }
      return;
    }

    showToast('Avis soumis avec succès !', 'success');
    await loadReviews(currentProduct.id);

    // Reset form
    document.querySelectorAll('.stars-input .star').forEach(s => s.classList.remove('active'));
    const commentEl = document.getElementById('review-comment');
    if (commentEl) commentEl.value = '';

  } catch (err) {
    console.error('Error submitting review:', err);
    showToast('Erreur lors de la soumission', 'error');
  }
}

// Star rating input
function initStarRating() {
  document.querySelectorAll('.stars-input .star').forEach((star, index) => {
    star.addEventListener('click', () => {
      document.querySelectorAll('.stars-input .star').forEach((s, i) => {
        s.classList.toggle('active', i <= index);
      });
    });

    star.addEventListener('mouseenter', () => {
      document.querySelectorAll('.stars-input .star').forEach((s, i) => {
        s.style.color = i <= index ? '#F59E0B' : '';
      });
    });
  });

  const container = document.querySelector('.stars-input');
  if (container) {
    container.addEventListener('mouseleave', () => {
      document.querySelectorAll('.stars-input .star').forEach(s => {
        s.style.color = '';
      });
    });
  }
}

// ============================================================
// SIMILAR PRODUCTS
// ============================================================
async function loadSimilarProducts(categoryId, excludeId) {
  const container = document.getElementById('similar-products');
  if (!container || !categoryId) return;

  try {
    const { data, error } = await _supabase
      .from('produits')
      .select(`
        id, nom, slug, prix, prix_promo, images, dosage, forme,
        necessite_ordonnance, stock, categories(nom)
      `)
      .eq('categorie_id', categoryId)
      .eq('est_actif', true)
      .neq('id', excludeId)
      .limit(4);

    if (error) throw error;

    if (data && data.length > 0) {
      container.innerHTML = data.map(p => {
        p.categorie_nom = p.categories?.nom || '';
        return generateProductCard(p);
      }).join('');
    } else {
      const similarSection = document.getElementById('similar-section');
      if (similarSection) similarSection.style.display = 'none';
    }
  } catch (err) {
    console.error('Error loading similar products:', err);
  }
}
