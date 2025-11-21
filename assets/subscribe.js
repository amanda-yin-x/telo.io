(() => {
  function attach(formId, msgId) {
    const form = document.getElementById(formId);
    const msgEl = document.getElementById(msgId);
    if (!form) return;
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const email = form.querySelector("input[type='email']")?.value?.trim();
      if (!email) return;
      try {
        const res = await fetch("/api/subscribe", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email }),
        });
        if (!res.ok) throw new Error("Failed to subscribe");
        if (msgEl) msgEl.textContent = "Subscribed. Thanks!";
        form.reset();
      } catch (err) {
        if (msgEl) msgEl.textContent = "Subscription failed. Try again.";
      }
    });
  }

  attach("subscribe-form-home", "subscribe-msg-home");
  attach("subscribe-form-hub", "subscribe-msg-hub");
  attach("subscribe-form-mentors", "subscribe-msg-mentors");
  attach("subscribe-form-structured", "subscribe-msg-structured");
  attach("subscribe-form-upload", "subscribe-msg-upload");
})();
