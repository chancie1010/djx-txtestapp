const KEY_USER = "login_user";
const KEY_ROLE = "login_role";

const USERS = [
  { username: "user",  password: "123456",   role: "user"  },
  { username: "admin", password: "admin123", role: "admin" }
];

function normalize(s) {
  return String(s || "").trim();
}

function login(username, password) {
  const u = normalize(username);
  const p = normalize(password);

  const found = USERS.find(x => x.username === u && x.password === p);
  if (!found) return false;

  uni.setStorageSync(KEY_USER, found.username);
  uni.setStorageSync(KEY_ROLE, found.role);
  return true;
}

function logout() {
  uni.removeStorageSync(KEY_USER);
  uni.removeStorageSync(KEY_ROLE);
}

function getUser() {
  return uni.getStorageSync(KEY_USER) || "";
}

function getRole() {
  return uni.getStorageSync(KEY_ROLE) || "";
}

function isLoggedIn() {
  return !!getUser();
}

function isAdmin() {
  return getRole() === "admin";
}

function requireLogin() {
  if (isLoggedIn()) return true;

  setTimeout(() => {
    uni.reLaunch({ url: "/pages/login/login" });
  }, 0);
  return false;
}

module.exports = {
  KEY_USER,
  KEY_ROLE,

  login,
  logout,
  isLoggedIn,
  isAdmin,
  getUser,
  getRole,
  requireLogin
};
