(() => {
  const form = document.getElementById('register-form');
  const message = document.getElementById('form-message');
  const year = document.getElementById('year');

  if (year) year.textContent = new Date().getFullYear();

  if (!form || !message) {
    console.error('CEPCOM: registration form or message element was not found.');
    return;
  }

  const cfg = window.CEPCOM_CONFIG || {};
  const configured = Boolean(
    cfg.SUPABASE_URL &&
    cfg.SUPABASE_ANON_KEY &&
    !cfg.SUPABASE_URL.startsWith('YOUR_') &&
    !cfg.SUPABASE_ANON_KEY.startsWith('YOUR_')
  );

  const setMessage = (text, success = false) => {
    message.textContent = text;
    message.className = 'form-message' + (success ? ' success' : '');
  };

  form.addEventListener('submit', async (event) => {
    event.preventDefault();

    const firstNameField = form.elements.namedItem('firstName');
    const lastNameField = form.elements.namedItem('lastName');
    const emailField = form.elements.namedItem('email');

    const first_name = firstNameField?.value?.trim() || '';
    const last_name = lastNameField?.value?.trim() || '';
    const email = emailField?.value?.trim().toLowerCase() || '';

    if (!first_name || !last_name || !email) {
      setMessage('გთხოვ, ყველა ველი შეავსე.');
      return;
    }

    if (!configured) {
      setMessage('Supabase-ის კონფიგურაცია ვერ მოიძებნა.');
      return;
    }

    if (!window.supabase || typeof window.supabase.createClient !== 'function') {
      setMessage('Supabase ვერ ჩაიტვირთა. განაახლე გვერდი და სცადე თავიდან.');
      return;
    }

    const button = form.querySelector('button[type="submit"]');
    const buttonText = button?.querySelector('span');

    if (button) button.disabled = true;
    if (buttonText) buttonText.textContent = 'იგზავნება...';

    try {
      const client = window.supabase.createClient(
        cfg.SUPABASE_URL,
        cfg.SUPABASE_ANON_KEY
      );

      // მხოლოდ INSERT — რეგისტრაციის შემდეგ სტუმარი ჩანაწერს უკან არ კითხულობს.
      const { error: registrationError } = await client
        .from('registrations')
        .insert({ first_name, last_name, email });

      if (registrationError) {
        if (registrationError.code === '23505') {
          setMessage('ეს ელფოსტა უკვე დარეგისტრირებულია.');
          return;
        }
        throw registrationError;
      }

      // ელფოსტა იგზავნება მხოლოდ მომხმარებელთან. მისი ჩავარდნა რეგისტრაციას არ აუქმებს.
      let emailError = null;
      try {
        const result = await client.functions.invoke('send-registration-email', {
          body: { first_name, last_name, email }
        });
        emailError = result.error;
      } catch (error) {
        emailError = error;
      }

      form.reset();

      if (emailError) {
        console.error('CEPCOM thank-you email error:', emailError);
        setMessage(
          'გმადლობთ რეგისტრაციისთვის! თქვენი მონაცემები შენახულია, თუმცა მადლობის წერილის გაგზავნა ვერ მოხერხდა.',
          true
        );
      } else {
        setMessage(
          'გმადლობთ რეგისტრაციისთვის! მადლობის წერილი ელფოსტაზეც გამოგეგზავნათ.',
          true
        );
      }
    } catch (error) {
      console.error('CEPCOM registration error:', error);
      setMessage('რეგისტრაცია ვერ შესრულდა: ' + (error?.message || 'უცნობი შეცდომა'));
    } finally {
      if (button) button.disabled = false;
      if (buttonText) buttonText.textContent = 'რეგისტრაცია';
    }
  });
})();
