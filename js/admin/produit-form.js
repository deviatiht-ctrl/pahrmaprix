// ============================================================
// ADMIN — Ajoute / Modifye pwodui (LOJIK KONPLÈ)
// ============================================================

const params = new URLSearchParams(window.location.search);
const produitId = params.get('id');
const isEdit = Boolean(produitId);

let uploadedImages = [];
let dragSrcIndex = null;
const tags = new Set();

document.addEventListener('DOMContentLoaded', async () => {
  const admin = await checkAdminAuth();
  if (!admin) return;

  initAdminSidebar();
  await loadFormCategories();

  if (isEdit) {
    await loadProduit(produitId);
    document.getElementById('page-title').textContent = 'Modifier le produit';
    document.getElementById('submit-btn').textContent = 'Enregistrer les modifications';
  }

  initImageUploader();
  initTagInput();
  initSlugAutoGen();
  initFormSubmit();
});

async function loadFormCategories() {
  const { data, error } = await _supabase
    .from('categories')
    .select('id, nom')
    .eq('actif', true)
    .order('ordre');

  if (error) { showToast('Erreur chargement catégories', 'error'); return; }

  const sel = document.getElementById('categorie_id');
  if (!sel) return;
  (data || []).forEach(cat => {
    const opt = document.createElement('option');
    opt.value = cat.id;
    opt.textContent = cat.nom;
    sel.appendChild(opt);
  });
}

async function loadProduit(id) {
  const { data: p, error } = await _supabase
    .from('produits')
    .select('*')
    .eq('id', id)
    .single();

  if (error || !p) {
    showToast('Produit introuvable', 'error');
    setTimeout(() => window.location.href = '/admin/produits.html', 1500);
    return;
  }

  const set = (elId, val) => {
    const el = document.getElementById(elId);
    if (!el) return;
    if (el.type === 'checkbox') el.checked = Boolean(val);
    else el.value = val ?? '';
  };

  set('nom', p.nom); set('slug', p.slug);
  set('description', p.description); set('description_courte', p.description_courte);
  set('prix', p.prix); set('prix_promo', p.prix_promo);
  set('devise', p.devise); set('categorie_id', p.categorie_id);
  set('stock', p.stock); set('stock_min_alerte', p.stock_min_alerte);
  set('necessite_ordonnance', p.necessite_ordonnance);
  set('dosage', p.dosage); set('forme', p.forme);
  set('fabricant', p.fabricant); set('code_barre', p.code_barre);
  set('dci', p.dci); set('contre_indications', p.contre_indications);
  set('effets_secondaires', p.effets_secondaires);
  set('instructions_usage', p.instructions_usage);
  set('date_expiration', p.date_expiration ? p.date_expiration.split('T')[0] : '');
  set('est_vedette', p.est_vedette); set('est_actif', p.est_actif);

  if (p.images && p.images.length > 0) {
    uploadedImages = p.images.map(url => ({ url, isExisting: true, file: null }));
    renderImagePreviews();
  }

  if (p.tags && p.tags.length > 0) {
    p.tags.forEach(tag => addTag(tag));
  }
}

// ============================================================
// IMAGE UPLOADER
// ============================================================
function initImageUploader() {
  const zone = document.getElementById('upload-zone');
  const fileInput = document.getElementById('file-input');
  if (!zone || !fileInput) return;

  zone.addEventListener('click', () => fileInput.click());
  zone.addEventListener('dragover', e => { e.preventDefault(); zone.classList.add('drag-over'); });
  zone.addEventListener('dragleave', () => zone.classList.remove('drag-over'));
  zone.addEventListener('drop', e => {
    e.preventDefault(); zone.classList.remove('drag-over');
    handleFiles(Array.from(e.dataTransfer.files));
  });
  fileInput.addEventListener('change', e => {
    handleFiles(Array.from(e.target.files));
    fileInput.value = '';
  });
}

function handleFiles(files) {
  const validTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
  const maxSize = 5 * 1024 * 1024;

  files.forEach(file => {
    if (!validTypes.includes(file.type)) { showToast(`Format non supporté: ${file.name}`, 'warning'); return; }
    if (file.size > maxSize) { showToast(`Fichier trop grand (max 5MB): ${file.name}`, 'warning'); return; }
    if (uploadedImages.length >= 8) { showToast('Maximum 8 images par produit', 'warning'); return; }

    const url = URL.createObjectURL(file);
    uploadedImages.push({ file, url, isExisting: false });
    renderImagePreviews();
  });
}

function renderImagePreviews() {
  const container = document.getElementById('image-previews');
  if (!container) return;
  container.innerHTML = '';

  uploadedImages.forEach((img, index) => {
    const div = document.createElement('div');
    div.className = 'img-preview';
    div.draggable = true;
    div.dataset.index = index;

    div.innerHTML = `
      <img src="${img.url}" alt="Preview ${index + 1}" loading="lazy"/>
      ${index === 0 ? '<span class="img-badge-main">Principal</span>' : ''}
      <button type="button" class="img-delete-btn" data-index="${index}" title="Supprimer">✕</button>
    `;

    div.addEventListener('dragstart', e => { dragSrcIndex = index; e.dataTransfer.effectAllowed = 'move'; });
    div.addEventListener('dragover', e => { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; div.classList.add('drag-target'); });
    div.addEventListener('dragleave', () => div.classList.remove('drag-target'));
    div.addEventListener('drop', e => {
      e.preventDefault(); div.classList.remove('drag-target');
      if (dragSrcIndex !== null && dragSrcIndex !== index) {
        const [moved] = uploadedImages.splice(dragSrcIndex, 1);
        uploadedImages.splice(index, 0, moved);
        dragSrcIndex = null;
        renderImagePreviews();
      }
    });

    div.querySelector('.img-delete-btn').addEventListener('click', e => {
      e.stopPropagation();
      const i = parseInt(e.currentTarget.dataset.index);
      if (!uploadedImages[i].isExisting && uploadedImages[i].url.startsWith('blob:')) {
        URL.revokeObjectURL(uploadedImages[i].url);
      }
      uploadedImages.splice(i, 1);
      renderImagePreviews();
    });

    container.appendChild(div);
  });
}

async function uploadImages(pId) {
  const finalUrls = [];
  for (const img of uploadedImages) {
    if (img.isExisting) { finalUrls.push(img.url); continue; }
    const ext = img.file.name.split('.').pop().toLowerCase();
    const filename = `${pId}/${Date.now()}_${Math.random().toString(36).substring(2)}.${ext}`;

    const { data, error } = await _supabase.storage
      .from('produit-images')
      .upload(filename, img.file, { cacheControl: '3600', upsert: false, contentType: img.file.type });

    if (error) { showToast(`Erreur upload: ${img.file.name}`, 'error'); continue; }

    const { data: { publicUrl } } = _supabase.storage
      .from('produit-images')
      .getPublicUrl(data.path);
    finalUrls.push(publicUrl);
  }
  return finalUrls;
}

// ============================================================
// TAG INPUT
// ============================================================
function initTagInput() {
  const input = document.getElementById('tag-input');
  if (!input) return;
  input.addEventListener('keydown', e => {
    if ((e.key === 'Enter' || e.key === ',') && input.value.trim()) {
      e.preventDefault();
      addTag(input.value.trim().toLowerCase().replace(/[^a-z0-9-]/g, ''));
      input.value = '';
    }
  });
}

function addTag(tag) {
  if (!tag || tags.has(tag)) return;
  tags.add(tag);
  renderTags();
}

function renderTags() {
  const display = document.getElementById('tags-display');
  if (!display) return;
  display.innerHTML = '';
  tags.forEach(tag => {
    const span = document.createElement('span');
    span.className = 'tag-chip';
    span.innerHTML = `${tag} <button type="button" data-tag="${tag}">✕</button>`;
    span.querySelector('button').addEventListener('click', () => { tags.delete(tag); renderTags(); });
    display.appendChild(span);
  });
}

// ============================================================
// SLUG AUTO-GEN
// ============================================================
function initSlugAutoGen() {
  const nomInput = document.getElementById('nom');
  const slugInput = document.getElementById('slug');
  if (!nomInput || !slugInput) return;

  let userEditedSlug = false;
  slugInput.addEventListener('input', () => { userEditedSlug = true; });
  nomInput.addEventListener('input', () => {
    if (!userEditedSlug || !slugInput.value) {
      slugInput.value = slugify(nomInput.value);
    }
  });
}

// ============================================================
// FORM SUBMIT
// ============================================================
function initFormSubmit() {
  const form = document.getElementById('produit-form');
  if (!form) return;
  form.addEventListener('submit', async e => { e.preventDefault(); await saveProduit(); });
}

async function saveProduit() {
  const btn = document.getElementById('submit-btn');
  btn.disabled = true;
  btn.textContent = 'Enregistrement...';

  try {
    const nom = document.getElementById('nom').value.trim();
    const slug = document.getElementById('slug').value.trim();
    const prix = parseFloat(document.getElementById('prix').value);
    const stock = parseInt(document.getElementById('stock').value);

    if (!nom) { showToast('Le nom est obligatoire', 'error'); return; }
    if (!slug) { showToast('Le slug est obligatoire', 'error'); return; }
    if (isNaN(prix) || prix < 0) { showToast('Prix invalide', 'error'); return; }
    if (isNaN(stock) || stock < 0) { showToast('Stock invalide', 'error'); return; }

    let slugQuery = _supabase.from('produits').select('id').eq('slug', slug);
    if (isEdit) slugQuery = slugQuery.neq('id', produitId);
    const { data: slugCheck } = await slugQuery;
    if (slugCheck && slugCheck.length > 0) { showToast('Ce slug est déjà utilisé', 'error'); return; }

    const produitData = {
      nom, slug,
      description: document.getElementById('description').value.trim() || null,
      description_courte: document.getElementById('description_courte').value.trim() || null,
      prix,
      prix_promo: parseFloat(document.getElementById('prix_promo').value) || null,
      devise: document.getElementById('devise').value,
      categorie_id: document.getElementById('categorie_id').value || null,
      stock,
      stock_min_alerte: parseInt(document.getElementById('stock_min_alerte').value) || 10,
      necessite_ordonnance: document.getElementById('necessite_ordonnance').checked,
      dosage: document.getElementById('dosage').value.trim() || null,
      forme: document.getElementById('forme').value || null,
      fabricant: document.getElementById('fabricant').value.trim() || null,
      code_barre: document.getElementById('code_barre').value.trim() || null,
      dci: document.getElementById('dci').value.trim() || null,
      contre_indications: document.getElementById('contre_indications').value.trim() || null,
      effets_secondaires: document.getElementById('effets_secondaires').value.trim() || null,
      instructions_usage: document.getElementById('instructions_usage').value.trim() || null,
      date_expiration: document.getElementById('date_expiration').value || null,
      tags: Array.from(tags),
      est_vedette: document.getElementById('est_vedette').checked,
      est_actif: document.getElementById('est_actif').checked,
      updated_at: new Date().toISOString()
    };

    let finalId = produitId;

    if (isEdit) {
      const { error } = await _supabase.from('produits').update(produitData).eq('id', produitId);
      if (error) throw error;
    } else {
      const { data: newProduit, error } = await _supabase.from('produits').insert(produitData).select('id').single();
      if (error) throw error;
      finalId = newProduit.id;
    }

    const hasNewImages = uploadedImages.some(img => !img.isExisting);
    if (hasNewImages || (isEdit && uploadedImages.length > 0)) {
      btn.textContent = 'Upload des images...';
      const imageUrls = await uploadImages(finalId);
      await _supabase.from('produits').update({ images: imageUrls }).eq('id', finalId);
    }

    showToast(isEdit ? 'Produit modifié avec succès ✓' : 'Produit ajouté avec succès ✓', 'success');
    setTimeout(() => { window.location.href = '/admin/produits.html'; }, 1500);

  } catch (err) {
    console.error('Save error:', err);
    showToast('Erreur: ' + (err.message || 'Erreur inconnue'), 'error');
  } finally {
    btn.disabled = false;
    btn.textContent = isEdit ? 'Enregistrer les modifications' : 'Ajouter le produit';
  }
}
