// ============================================================
// PEMAN AYISYEN — MonCash, NatCash, UniBank, SogeBank
// ============================================================

async function getPaymentInfo(methode) {
  const keyMap = {
    moncash: 'moncash_numero',
    natcash: 'natcash_numero',
    unibank: 'unibank_compte',
    sogebank: 'sogebank_compte'
  };
  const { data } = await _supabase
    .from('parametres')
    .select('valeur')
    .eq('cle', keyMap[methode])
    .single();
  return data?.valeur || 'Non configuré';
}

function renderPaymentInstructions(methode, total, accountInfo) {
  const logos = {
    moncash: '📱', natcash: '📱',
    unibank: '🏦', sogebank: '🏦', especes: '💵'
  };

  const labels = {
    moncash: 'MonCash', natcash: 'NatCash',
    unibank: 'UniBank', sogebank: 'SogeBank', especes: 'Espèces'
  };

  if (methode === 'especes') {
    return `
      <div class="payment-instructions">
        <div class="payment-instr-header">
          <span class="payment-logo">${logos.especes}</span>
          <span class="payment-name">Paiement en espèces</span>
        </div>
        <div class="payment-instr-body">
          <div class="instr-row instr-amount">
            <span class="instr-label">Montant exact à préparer :</span>
            <span class="instr-value highlight">${formatPrix(total)}</span>
          </div>
          <div class="instr-steps">
            <p>💵 Vous paierez en espèces à la livraison.</p>
            <p>Veuillez préparer le montant exact.</p>
          </div>
        </div>
      </div>
    `;
  }

  return `
    <div class="payment-instructions">
      <div class="payment-instr-header">
        <span class="payment-logo">${logos[methode]}</span>
        <span class="payment-name">${labels[methode]}</span>
      </div>
      <div class="payment-instr-body">
        <div class="instr-row">
          <span class="instr-label">Compte / Numéro :</span>
          <span class="instr-value copy-text" id="account-number">${accountInfo}</span>
          <button type="button" onclick="copyToClipboard('account-number')" class="copy-btn" title="Copier">📋</button>
        </div>
        <div class="instr-row instr-amount">
          <span class="instr-label">Montant exact :</span>
          <span class="instr-value highlight">${formatPrix(total)}</span>
        </div>
        <div class="instr-steps">
          <p>1. Ouvrez votre application ${labels[methode]}</p>
          <p>2. Envoyez exactement ${formatPrix(total)} au numéro ci-dessus</p>
          <p>3. Prenez une capture d'écran de la confirmation</p>
          <p>4. Téléchargez la preuve ci-dessous</p>
        </div>
      </div>
      <div class="proof-upload-section">
        <label class="proof-label">Preuve de paiement (obligatoire) :</label>
        <div class="proof-upload-zone" id="proof-zone">
          <input type="file" id="proof-file" accept="image/*,.pdf" style="display:none">
          <div id="proof-placeholder" onclick="document.getElementById('proof-file').click()">
            📸 Cliquez ou glissez votre capture d'écran ici
          </div>
          <img id="proof-preview" class="proof-preview" style="display:none"/>
        </div>
        <p class="proof-note">
          ⚠️ Votre commande sera confirmée après vérification du paiement (max 2h)
        </p>
      </div>
    </div>
  `;
}

function initProofUpload() {
  const zone = document.getElementById('proof-zone');
  const fileInput = document.getElementById('proof-file');
  const preview = document.getElementById('proof-preview');
  const placeholder = document.getElementById('proof-placeholder');

  if (!zone || !fileInput) return;

  zone.addEventListener('click', (e) => {
    if (e.target !== fileInput && e.target !== preview) {
      fileInput.click();
    }
  });

  zone.addEventListener('dragover', (e) => {
    e.preventDefault();
    zone.style.borderColor = 'var(--green)';
    zone.style.background = 'var(--green-pale)';
  });

  zone.addEventListener('dragleave', () => {
    zone.style.borderColor = '';
    zone.style.background = '';
  });

  zone.addEventListener('drop', (e) => {
    e.preventDefault();
    zone.style.borderColor = '';
    zone.style.background = '';
    if (e.dataTransfer.files.length > 0) {
      fileInput.files = e.dataTransfer.files;
      handleProofFile(e.dataTransfer.files[0]);
    }
  });

  fileInput.addEventListener('change', () => {
    if (fileInput.files.length > 0) {
      handleProofFile(fileInput.files[0]);
    }
  });
}

function handleProofFile(file) {
  const maxSize = 5 * 1024 * 1024;
  if (file.size > maxSize) {
    showToast('Fichier trop grand (max 5MB)', 'warning');
    return;
  }

  const preview = document.getElementById('proof-preview');
  const placeholder = document.getElementById('proof-placeholder');

  if (file.type.startsWith('image/')) {
    const url = URL.createObjectURL(file);
    if (preview) {
      preview.src = url;
      preview.style.display = 'block';
      preview.style.maxWidth = '200px';
      preview.style.maxHeight = '200px';
      preview.style.margin = '0 auto';
      preview.style.borderRadius = 'var(--radius-md)';
    }
    if (placeholder) placeholder.style.display = 'none';
  } else {
    if (placeholder) placeholder.textContent = `📄 ${file.name}`;
    if (preview) preview.style.display = 'none';
  }
}

async function uploadProofPaiement(file, commandeId) {
  const ext = file.name.split('.').pop().toLowerCase();
  const path = `preuves/${commandeId}_${Date.now()}.${ext}`;

  const { data, error } = await _supabase.storage
    .from('payment-proofs')
    .upload(path, file, { cacheControl: '3600', upsert: false });

  if (error) throw error;

  const { data: { publicUrl } } = _supabase.storage
    .from('payment-proofs')
    .getPublicUrl(data.path);

  return publicUrl;
}

async function finalizeLocalPayment(commandeId, preuveUrl) {
  const { error } = await _supabase
    .from('commandes')
    .update({
      statut_paiement: 'non_paye',
      statut: 'en_attente',
      preuve_paiement_url: preuveUrl
    })
    .eq('id', commandeId);

  if (error) throw error;
  return true;
}
