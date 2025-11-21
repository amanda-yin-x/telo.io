(() => {
  async function checkAuth() {
    try {
      const res = await fetch("/api/users/me");
      if (res.status === 200) return;
    } catch (e) {
      // ignore
    }
    const redirect = encodeURIComponent(window.location.pathname.replace(/^\//, ""));
    window.location.href = `auth.html?redirect=${redirect}`;
  }
  checkAuth();
})();
