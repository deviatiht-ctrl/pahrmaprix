// ============================================================
// CHECKOUT PAGE — 3 Steps: Livrezon, Peman, Rezime
// ============================================================

let currentStep = 1;
let selectedZoneId = null;
let selectedPaymentMethod = null;
let orderData = {};

document.addEventListener('DOMContentLoaded', async () => {
  const auth = await requireAuth('/commande.html')();
  if (!auth) return;

  const items = getCartItems();
  if (items.length === 0) {
    window.location.href = '/panier.html';
    return;
  }

  await loadZonesLivraison();
  initCheckout();
  initStripe();
});

function initCheckout() {
  showStep(1);
  renderZoneSelection();
  initPaymentMethods();

  // Pre-fill user info
  prefillUserInfo();

  // Check ordonnance requirement
  checkOrdonnanceRequirement();
}

async function prefillUserInfo() {
  const profile = await getCurrentProfile();
  if (profile) {
    const setVal = (id, val) => { const el = document.getElementById(id); if (el && val) el.value = val; };
    setVal('livraison-nom', profile.full_name);
    setVal('livraison-tel', profile.phone);
    setVal('livraison-adresse', profile.address);
    setVal('livraison-ville', profile.city);
  }
}

async function checkOrdonnanceRequirement() {
  const hasOrdoItems = cartHasOrdonnanceItems();
  const alertEl = document.getElementById('checkout-ordo-alert');

  if (!hasOrdoItems) {
    if (alertEl) alertEl.style.display = 'none';
    return;
  }

  // Check if user has approved ordonnance
  const session = await getSession();
  if (!session) return;

  const { data: ordonnances } = await _supabase
    .from('ordonnances')
    .select('id, statut, valide_jusqu')
    .eq('user_id', session.user.id)
    .eq('statut', 'approuvee')
    .gte('valide_jusqu', new Date().toISOString().split('T')[0])
    .order('created_at', { ascending: false })
    .limit(1);

  if (ordonnances && ordonnances.length > 0) {
    orderData.ordonnance_id = ordonnances[0].id;
    if (alertEl) {
      alertEl.className = 'alert alert-success';
      alertEl.innerHTML = `<span class="alert-icon">✅</span> Ordonnance validée #${ordonnances[0].id.substring(0, 8)}`;
    }
  } else {
    if (alertEl) {
      alertEl.style.display = 'flex';
      alertEl.className = 'alert alert-warning';
      alertEl.innerHTML = `
        <span class="alert-icon">⚠️</span>
        <div>
          Votre panier contient des médicaments nécessitant une ordonnance.
          <a href="ordonnance.html" style="font-weight:600;text-decoration:underline">Soumettre une ordonnance →</a>
        </div>
      `;
    }
  }
}

// ============================================================
// STEP NAVIGATION
// ============================================================
function showStep(step) {
  currentStep = step;

  // Update step indicators
  document.querySelectorAll('.step-item').forEach((el, i) => {
    el.classList.remove('active', 'completed');
    if (i + 1 < step) el.classList.add('completed');
    if (i + 1 === step) el.classList.add('active');
  });

  document.querySelectorAll('.step-line').forEach((el, i) => {
    el.classList.toggle('completed', i + 1 < step);
  });

  // Show/hide step content
  document.querySelectorAll('.checkout-step').forEach(el => {
    el.style.display = el.dataset.step == step ? 'block' : 'none';
  });
}

function nextStep() {
  if (currentStep === 1) {
    if (!validateStep1()) return;
    showStep(2);
  } else if (currentStep === 2) {
    if (!validateStep2()) return;
    renderOrderSummary();
    showStep(3);
  }
}

function prevStep() {
  if (currentStep > 1) {
    showStep(currentStep - 1);
  }
}

// ============================================================
// STEP 1 — LIVRAISON
// ============================================================
function renderZoneSelection() {
  const container = document.getElementById('zone-cards');
  if (!container) return;

  container.innerHTML = zonesLivraison.map(z => `
    <div class="zone-card" data-zone-id="${z.id}" onclick="selectDeliveryZone('${z.id}')">
      <div class="zone-name">${z.nom}</div>
      <div class="zone-price">${formatPrix(z.frais)}</div>
      <div class="zone-delay">≈ ${z.delai_heures}h</div>
    </div>
  `).join('');
}

function selectDeliveryZone(zoneId) {
  selectedZoneId = zoneId;
  document.querySelectorAll('.zone-card').forEach(c => {
    c.classList.toggle('selected', c.dataset.zoneId === zoneId);
  });

  // Update delivery fee display
  const sousTotal = getCartTotal();
  const fee = calculateDeliveryFee(zoneId, sousTotal);
  const feeEl = document.getElementById('delivery-fee-display');
  if (feeEl) {
    feeEl.textContent = fee === 0 ? 'Gratuite' : formatPrix(fee);
  }

  const totalEl = document.getElementById('step1-total');
  if (totalEl) {
    totalEl.textContent = formatPrix(sousTotal + fee);
  }
}

function validateStep1() {
  const nom = document.getElementById('livraison-nom')?.value?.trim();
  const tel = document.getElementById('livraison-tel')?.value?.trim();
  const adresse = document.getElementById('livraison-adresse')?.value?.trim();

  if (!nom) { showToast('Veuillez entrer votre nom', 'warning'); return false; }
  if (!tel) { showToast('Veuillez entrer votre téléphone', 'warning'); return false; }
  if (!adresse) { showToast('Veuillez entrer votre adresse', 'warning'); return false; }
  if (!selectedZoneId) { showToast('Veuillez sélectionner une zone de livraison', 'warning'); return false; }

  orderData.livraison = {
    nom,
    telephone: tel,
    whatsapp: document.getElementById('livraison-whatsapp')?.value?.trim() || tel,
    adresse,
    ville: document.getElementById('livraison-ville')?.value?.trim() || '',
    repere: document.getElementById('livraison-repere')?.value?.trim() || '',
    notes: document.getElementById('livraison-notes')?.value?.trim() || ''
  };
  orderData.zone_livraison_id = selectedZoneId;

  return true;
}

// ============================================================
// STEP 2 — PAIEMENT
// ============================================================
function initPaymentMethods() {
  document.querySelectorAll('.payment-method-header').forEach(header => {
    header.addEventListener('click', async () => {
      const method = header.closest('.payment-method').dataset.method;
      selectPaymentMethod(method);
    });
  });
}

async function selectPaymentMethod(method) {
  selectedPaymentMethod = method;

  // Update UI
  document.querySelectorAll('.payment-method').forEach(el => {
    el.classList.toggle('selected', el.dataset.method === method);
    const radio = el.querySelector('input[type="radio"]');
    if (radio) radio.checked = el.dataset.method === method;
  });

  // Show payment body
  const bodyEl = document.querySelector(`.payment-method[data-method="${method}"] .payment-method-body`);
  if (!bodyEl) return;

  const total = getCartTotal() + calculateDeliveryFee(selectedZoneId, getCartTotal());

  if (method === 'stripe') {
    // Stripe is already initialized
    bodyEl.innerHTML = `
      <div class="stripe-card-wrapper">
        <div id="stripe-card-element"></div>
      </div>
      <div id="stripe-error"></div>
    `;
    if (typeof initStripe === 'function') initStripe();
  } else if (['moncash', 'natcash', 'unibank', 'sogebank'].includes(method)) {
    const accountInfo = await getPaymentInfo(method);
    bodyEl.innerHTML = renderPaymentInstructions(method, total, accountInfo);
    setTimeout(() => initProofUpload(), 100);
  } else if (method === 'especes') {
    bodyEl.innerHTML = renderPaymentInstructions('especes', total, '');
  }
}

function validateStep2() {
  if (!selectedPaymentMethod) {
    showToast('Veuillez sélectionner un mode de paiement', 'warning');
    return false;
  }

  // For local payments, check proof upload
  if (['moncash', 'natcash', 'unibank', 'sogebank'].includes(selectedPaymentMethod)) {
    const proofFile = document.getElementById('proof-file');
    if (!proofFile || !proofFile.files || proofFile.files.length === 0) {
      showToast('Veuillez télécharger la preuve de paiement', 'warning');
      return false;
    }
  }

  orderData.methode_paiement = selectedPaymentMethod;
  return true;
}

// ============================================================
// STEP 3 — RESUME & CONFIRMATION
// ============================================================
function renderOrderSummary() {
  const items = getCartItems();
  const sousTotal = getCartTotal();
  const fraisLivraison = calculateDeliveryFee(selectedZoneId, sousTotal);
  const total = sousTotal + fraisLivraison;
  const zone = getZoneById(selectedZoneId);

  // Items summary
  const itemsEl = document.getElementById('summary-items');
  if (itemsEl) {
    itemsEl.innerHTML = items.map(item => `
      <div class="summary-item">
        <div class="item-thumb">
          ${item.image ? `<img src="${item.image}" alt="${item.nom}"/>` : '<div style="display:flex;align-items:center;justify-content:center;height:100%;font-size:1.5rem">💊</div>'}
        </div>
        <div class="item-info">
          <div class="item-name">${item.nom}</div>
          <div class="item-qty">${item.quantite} × ${formatPrix(item.prix)}</div>
        </div>
        <div class="item-total">${formatPrix(item.prix * item.quantite)}</div>
      </div>
    `).join('');
  }

  // Address summary
  const addrEl = document.getElementById('summary-address');
  if (addrEl && orderData.livraison) {
    addrEl.innerHTML = `
      <strong>${orderData.livraison.nom}</strong><br>
      ${orderData.livraison.adresse}<br>
      ${orderData.livraison.ville ? orderData.livraison.ville + '<br>' : ''}
      ${zone ? zone.nom + '<br>' : ''}
      📞 ${orderData.livraison.telephone}
      ${orderData.livraison.repere ? '<br>Repère: ' + orderData.livraison.repere : ''}
    `;
  }

  // Payment summary
  const payEl = document.getElementById('summary-payment');
  if (payEl) {
    payEl.innerHTML = getPaymentMethodLabel(selectedPaymentMethod);
  }

  // Totals
  const totalsEl = document.getElementById('order-totals');
  if (totalsEl) {
    totalsEl.innerHTML = `
      <div class="total-row">
        <span class="label">Sous-total</span>
        <span class="value">${formatPrix(sousTotal)}</span>
      </div>
      <div class="total-row">
        <span class="label">Livraison (${zone?.nom || ''})</span>
        <span class="value">${fraisLivraison === 0 ? 'Gratuite' : formatPrix(fraisLivraison)}</span>
      </div>
      <div class="total-row grand-total">
        <span class="label">Total</span>
        <span class="value">${formatPrix(total)}</span>
      </div>
    `;
  }
}

async function confirmOrder() {
  const btn = document.getElementById('confirm-order-btn');
  if (btn) { btn.disabled = true; btn.textContent = 'Traitement en cours...'; }

  try {
    const session = await getSession();
    if (!session) throw new Error('Non connecté');

    const items = getCartItems();
    const sousTotal = getCartTotal();
    const fraisLivraison = calculateDeliveryFee(selectedZoneId, sousTotal);
    const total = sousTotal + fraisLivraison;

    // 1. Create order
    const { data: commande, error: cmdError } = await _supabase
      .from('commandes')
      .insert({
        numero_commande: '',
        user_id: session.user.id,
        methode_paiement: selectedPaymentMethod,
        sous_total: sousTotal,
        frais_livraison: fraisLivraison,
        total: total,
        zone_livraison_id: selectedZoneId,
        adresse_livraison: orderData.livraison,
        ordonnance_id: orderData.ordonnance_id || null,
        notes_client: orderData.livraison.notes || null
      })
      .select()
      .single();

    if (cmdError) throw cmdError;

    // 2. Create order items
    const orderItems = items.map(item => ({
      commande_id: commande.id,
      produit_id: item.id,
      produit_nom: item.nom,
      produit_image: item.image,
      produit_dosage: item.dosage,
      necessite_ordo: item.necessite_ordonnance,
      quantite: item.quantite,
      prix_unitaire: item.prix,
      prix_total: item.prix * item.quantite
    }));

    const { error: itemsError } = await _supabase
      .from('commande_items')
      .insert(orderItems);

    if (itemsError) throw itemsError;

    // 3. Process payment
    if (selectedPaymentMethod === 'stripe') {
      const result = await processStripePayment(total, commande.id);
      if (!result.success) {
        throw new Error(result.error || 'Paiement échoué');
      }
    } else if (['moncash', 'natcash', 'unibank', 'sogebank'].includes(selectedPaymentMethod)) {
      // Upload proof
      const proofFile = document.getElementById('proof-file')?.files?.[0];
      if (proofFile) {
        const preuveUrl = await uploadProofPaiement(proofFile, commande.id);
        await finalizeLocalPayment(commande.id, preuveUrl);
      }
    }
    // especes: no payment processing needed

    // 4. Clear cart and redirect
    clearCart();
    window.location.href = `/confirmation.html?id=${commande.id}`;

  } catch (err) {
    console.error('Order error:', err);
    showToast('Erreur: ' + (err.message || 'Erreur lors de la commande'), 'error');
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = 'Confirmer la commande'; }
  }
}
