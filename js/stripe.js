// ============================================================
// STRIPE ELEMENTS — Payment processing
// ============================================================

let stripe, elements, cardElement;

function initStripe() {
  if (!CONFIG.STRIPE_PUBLIC_KEY || CONFIG.STRIPE_PUBLIC_KEY === 'pk_live_YOUR_KEY') {
    console.warn('Stripe public key not configured');
    return;
  }

  stripe = Stripe(CONFIG.STRIPE_PUBLIC_KEY);
  elements = stripe.elements({
    fonts: [{ cssSrc: 'https://fonts.googleapis.com/css2?family=Inter:wght@400;500&display=swap' }]
  });

  cardElement = elements.create('card', {
    style: {
      base: {
        fontSize: '15px',
        color: '#1A202C',
        fontFamily: 'Inter, system-ui, sans-serif',
        fontSmoothing: 'antialiased',
        '::placeholder': { color: '#9AA5B4' }
      },
      invalid: { color: '#EF4444', iconColor: '#EF4444' }
    },
    hidePostalCode: true
  });

  const mountEl = document.getElementById('stripe-card-element');
  if (mountEl) {
    cardElement.mount('#stripe-card-element');

    cardElement.on('change', ({ error }) => {
      const display = document.getElementById('stripe-error');
      if (display) display.textContent = error ? error.message : '';
    });
  }
}

async function processStripePayment(total, commandeId) {
  try {
    // Create PaymentIntent via Supabase Edge Function
    const { data, error: fnError } = await _supabase.functions.invoke('create-payment-intent', {
      body: {
        amount: Math.round(total * 100),
        currency: 'htg',
        commande_id: commandeId,
        metadata: { commande_id: commandeId }
      }
    });

    if (fnError) throw fnError;

    // Confirm payment
    const { paymentIntent, error: confirmError } = await stripe.confirmCardPayment(
      data.clientSecret,
      {
        payment_method: {
          card: cardElement,
          billing_details: {
            name: document.getElementById('livraison-nom')?.value || '',
            phone: document.getElementById('livraison-tel')?.value || ''
          }
        }
      }
    );

    if (confirmError) throw new Error(confirmError.message);

    if (paymentIntent.status === 'succeeded') {
      await _supabase
        .from('commandes')
        .update({
          statut_paiement: 'paye',
          statut: 'confirmee',
          stripe_payment_intent_id: paymentIntent.id
        })
        .eq('id', commandeId);

      return { success: true };
    }

    throw new Error('Paiement non confirmé');

  } catch (err) {
    return { success: false, error: err.message };
  }
}
