(() => {
  const loginButton = document.querySelector(".nav .pill");
  const navLinks = document.querySelector(".nav-links");

  async function init() {
    try {
      const res = await fetch("/api/users/me");
      if (!res.ok) return;
      const user = await res.json();
      if (!user || !user.email) return;

      if (loginButton) loginButton.remove();
      if (navLinks) {
        const dash = document.createElement("a");
        dash.href = "try-beta.html";
        dash.textContent = "Dashboard";
        navLinks.appendChild(dash);

        const logout = document.createElement("button");
        logout.textContent = "Logout";
        logout.className = "btn ghost";
        logout.style.marginLeft = "8px";
        logout.onclick = async () => {
          await fetch("/api/auth/logout", { method: "POST" });
          window.location.reload();
        };
        navLinks.appendChild(logout);
      }
    } catch (e) {
      // ignore
    }
  }

  init();
})();
