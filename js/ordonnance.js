// ============================================================
// ORDONNANCE PAGE — Upload òdonans, validasyon
// ============================================================

let selectedOrdoFile = null;

document.addEventListener('DOMContentLoaded', async () => {
  const auth = await requireAuth('/ordonnance.html')();
  if (!auth) return;

  initOrdoUpload();
  await loadUserOrdonnances();
});

// ============================================================
// UPLOAD ZONE
// ============================================================
function initOrdoUpload() {
  const zone = document.getElementById('ordo-upload-zone');
  const fileInput = document.getElementById('ordo-file-input');
  const preview = document.getElementById('ordo-preview');
  const previewContainer = document.getElementById('ordo-preview-container');
  const submitBtn = document.getElementById('ordo-submit-btn');

  if (!zone || !fileInput) return;

  zone.addEventListener('click', () => fileInput.click());

  zone.addEventListener('dragover', (e) => {
    e.preventDefault();
    zone.classList.add('drag-over');
  });

  zone.addEventListener('dragleave', () => zone.classList.remove('drag-over'));

  zone.addEventListener('drop', (e) => {
    e.preventDefault();
    zone.classList.remove('drag-over');
    if (e.dataTransfer.files.length > 0) {
      handleOrdoFile(e.dataTransfer.files[0]);
    }
  });

  fileInput.addEventListener('change', () => {
    if (fileInput.files.length > 0) {
      handleOrdoFile(fileInput.files[0]);
    }
  });

  // Remove preview
  const removeBtn = document.getElementById('ordo-preview-remove');
  if (removeBtn) {
    removeBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      selectedOrdoFile = null;
      if (preview) preview.src = '';
      if (previewContainer) previewContainer.classList.remove('visible');
      if (submitBtn) submitBtn.disabled = true;
      fileInput.value = '';
    });
  }

  // Submit
  if (submitBtn) {
    submitBtn.addEventListener('click', submitOrdonnance);
  }
}

function handleOrdoFile(file) {
  const validTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'application/pdf'];
  const maxSize = 5 * 1024 * 1024;

  if (!validTypes.includes(file.type)) {
    showToast('Format non supporté. Utilisez JPG, PNG ou PDF.', 'warning');
    return;
  }

  if (file.size > maxSize) {
    showToast('Fichier trop grand (max 5MB)', 'warning');
    return;
  }

  selectedOrdoFile = file;

  const preview = document.getElementById('ordo-preview');
  const previewContainer = document.getElementById('ordo-preview-container');
  const filename = document.getElementById('ordo-preview-filename');
  const submitBtn = document.getElementById('ordo-submit-btn');

  if (file.type.startsWith('image/')) {
    const url = URL.createObjectURL(file);
    if (preview) { preview.src = url; preview.style.display = 'block'; }
  } else {
    if (preview) preview.style.display = 'none';
  }

  if (filename) filename.textContent = file.name;
  if (previewContainer) previewContainer.classList.add('visible');
  if (submitBtn) submitBtn.disabled = false;
}

// ============================================================
// SUBMIT ORDONNANCE
// ============================================================
async function submitOrdonnance() {
  if (!selectedOrdoFile) {
    showToast('Veuillez sélectionner un fichier', 'warning');
    return;
  }

  const btn = document.getElementById('ordo-submit-btn');
  if (btn) { btn.disabled = true; btn.textContent = 'Envoi en cours...'; }

  try {
    const session = await getSession();
    if (!session) throw new Error('Non connecté');

    // Upload to Supabase Storage
    const ext = selectedOrdoFile.name.split('.').pop().toLowerCase();
    const path = `ordonnances/${session.user.id}/${Date.now()}.${ext}`;

    const { data: uploadData, error: uploadError } = await _supabase.storage
      .from('ordonnances')
      .upload(path, selectedOrdoFile, {
        cacheControl: '3600',
        upsert: false,
        contentType: selectedOrdoFile.type
      });

    if (uploadError) throw uploadError;

    const { data: { publicUrl } } = _supabase.storage
      .from('ordonnances')
      .getPublicUrl(uploadData.path);

    // Create ordonnance record
    const { error: insertError } = await _supabase
      .from('ordonnances')
      .insert({
        user_id: session.user.id,
        image_url: publicUrl,
        statut: 'en_attente'
      });

    if (insertError) throw insertError;

    showToast('Ordonnance soumise avec succès ! Elle sera vérifiée sous peu.', 'success');

    // Reset form
    selectedOrdoFile = null;
    const preview = document.getElementById('ordo-preview');
    const previewContainer = document.getElementById('ordo-preview-container');
    const fileInput = document.getElementById('ordo-file-input');
    if (preview) preview.src = '';
    if (previewContainer) previewContainer.classList.remove('visible');
    if (fileInput) fileInput.value = '';

    // Reload list
    await loadUserOrdonnances();

  } catch (err) {
    console.error('Ordonnance upload error:', err);
    showToast('Erreur: ' + (err.message || 'Erreur lors de l\'envoi'), 'error');
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = 'Soumettre l\'ordonnance'; }
  }
}

// ============================================================
// LOAD USER ORDONNANCES
// ============================================================
async function loadUserOrdonnances() {
  const container = document.getElementById('ordonnance-list');
  if (!container) return;

  try {
    const session = await getSession();
    if (!session) return;

    const { data, error } = await _supabase
      .from('ordonnances')
      .select('*')
      .eq('user_id', session.user.id)
      .order('created_at', { ascending: false });

    if (error) throw error;

    if (!data || data.length === 0) {
      container.innerHTML = '<p class="text-muted text-center">Aucune ordonnance soumise.</p>';
      return;
    }

    container.innerHTML = data.map(o => {
      const statusIcons = {
        'en_attente': '⏳',
        'approuvee': '✅',
        'rejetee': '❌',
        'expiree': '⏰'
      };

      return `
        <div class="ordonnance-item">
          <div class="ordo-thumb">
            <img src="${o.image_url}" alt="Ordonnance" onclick="window.open('${o.image_url}', '_blank')" loading="lazy"/>
          </div>
          <div class="ordo-info">
            <div class="ordo-date">${formatDateTime(o.created_at)}</div>
            <span class="ordo-status ${o.statut}">${statusIcons[o.statut] || ''} ${getStatusLabel(o.statut)}</span>
            ${o.statut === 'approuvee' && o.valide_jusqu
          ? `<div class="ordo-valid-date">Valide jusqu'au ${formatDate(o.valide_jusqu)}</div>`
          : ''}
            ${o.statut === 'rejetee' && o.notes_admin
          ? `<div class="ordo-notes">Raison: ${o.notes_admin}</div>`
          : ''}
          </div>
        </div>
      `;
    }).join('');

  } catch (err) {
    console.error('Error loading ordonnances:', err);
    container.innerHTML = '<p class="text-muted text-center">Erreur de chargement.</p>';
  }
}
