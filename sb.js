/* Supabase connection + secret-key accounts. Shared by wish.html and admin.html.
   The secret key never leaves the device as-is:
     account id  = k + first 32 hex of SHA-256(key)  @keys.1111bestie.com
     password    = the key (Supabase stores only a bcrypt hash of it)
   No real email is ever used or sent. */
window.SB = (() => {
  const cfg = window.BESTIE_CONFIG || {};
  const ready = Boolean(cfg.url && cfg.anonKey && window.supabase);
  const client = ready
    ? window.supabase.createClient(cfg.url, cfg.anonKey, { auth: { persistSession: true, autoRefreshToken: true, storageKey: "1111bestie-auth" } })
    : null;

  /* ---------- the key: 24 letters and numbers, no look-alikes ---------- */
  const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  const KEY_LEN = 24;
  function newKey() {
    const out = [];
    const buf = new Uint8Array(64);
    while (out.length < KEY_LEN) {
      crypto.getRandomValues(buf);
      for (const b of buf) if (b < 248 && out.length < KEY_LEN) out.push(ALPHABET[b % 31]); // 248 = 8 × 31: no bias
    }
    return group(out.join(""));
  }
  const group = (k) => k.match(/.{1,4}/g).join("-");
  const clean = (k) => String(k).toUpperCase().replace(/[^A-Z0-9]/g, "");
  const isKey = (raw) => raw.length === KEY_LEN && [...raw].every((c) => ALPHABET.includes(c));

  async function creds(key) {
    const raw = clean(key);
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`1111bestie:${raw}`));
    const hex = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
    return { email: `k${hex.slice(0, 32)}@keys.1111bestie.com`, password: raw };
  }

  async function signUp(key) {
    const { data, error } = await client.auth.signUp(await creds(key));
    if (error) throw error;
    if (!data.session) throw new Error("Account created but not signed in. Email confirmation must be turned off in Supabase.");
    return data.session;
  }
  async function signIn(key) {
    const { data, error } = await client.auth.signInWithPassword(await creds(key));
    if (error) throw error;
    return data.session;
  }
  const signOut = () => client.auth.signOut();
  async function session() {
    const { data } = await client.auth.getSession();
    return data.session;
  }
  async function rpc(name, args) {
    const { data, error } = await client.rpc(name, args);
    if (error) throw error;
    return data;
  }

  return { ready, client, newKey, group, clean, isKey, signUp, signIn, signOut, session, rpc };
})();
