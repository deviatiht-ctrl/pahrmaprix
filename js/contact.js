// ============================================================
// CONTACT PAGE — Fòm kontakt
// ============================================================

document.addEventListener('DOMContentLoaded', async () => {
  initContactForm();
  await prefillContactInfo();
});

async function prefillContactInfo() {
  const session = await getSession();
  if (!session) return;

  const profile = await getCurrentProfile();
  if (profile) {
    const setVal = (id, val) => { const el = document.getElementById(id); if (el && val) el.value = val; };
    setVal('contact-nom', profile.full_name);
    setVal('contact-email', session.user.email);
    setVal('contact-telephone', profile.phone);
  }
}

function initContactForm() {
  const form = document.getElementById('contact-form');
  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = form.querySelector('button[type="submit"]');

    const nom = document.getElementById('contact-nom')?.value?.trim();
    const email = document.getElementById('contact-email')?.value?.trim();
    const telephone = document.getElementById('contact-telephone')?.value?.trim();
    const sujet = document.getElementById('contact-sujet')?.value?.trim();
    const contenu = document.getElementById('contact-contenu')?.value?.trim();

    if (!nom || !email || !contenu) {
      showToast('Veuillez remplir les champs obligatoires', 'warning');
      return;
    }

    if (btn) { btn.disabled = true; btn.textContent = 'Envoi en cours...'; }

    try {
      const session = await getSession();

      const { error } = await _supabase.from('messages').insert({
        user_id: session?.user?.id || null,
        nom,
        email,
        telephone: telephone || null,
        sujet: sujet || null,
        contenu
      });

      if (error) throw error;

      showToast('Message envoyé avec succès ! Nous vous répondrons rapidement.', 'success');
      form.reset();

    } catch (err) {
      console.error('Contact form error:', err);
      showToast('Erreur lors de l\'envoi du message', 'error');
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = 'Envoyer le message'; }
    }
  });
}
