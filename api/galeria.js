const DOCUMENTS = "https://firestore.googleapis.com/v1/projects/bl-portfolio-90f61/databases/(default)/documents";

function normalizeLogin(value) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
}

function safeUrl(value) {
  try {
    const url = new URL(value);
    return ["https:", "http:"].includes(url.protocol) ? url.href : "";
  } catch {
    return "";
  }
}

function guestView(document) {
  const fields = document.fields;
  const string = (name) => fields[name]?.stringValue || "";
  const accesses = (fields.accesses?.arrayValue?.values || []).map((entry) => {
    const item = entry.mapValue?.fields || {};
    return {
      tipo: item.tipo?.stringValue || "",
      titulo: item.titulo?.stringValue || "",
      texto: item.texto?.stringValue || "",
      link: safeUrl(item.link?.stringValue)
    };
  });
  return {
    id: document.name.split("/").pop(),
    casal: string("casal"),
    dataLocal: string("dataLocal"),
    descricao: string("descricao"),
    mediaType: string("mediaType"),
    capa: safeUrl(string("capa")),
    whatsapp: safeUrl(string("whatsapp")),
    images: (fields.images?.arrayValue?.values || []).map((v) => safeUrl(v.stringValue)).filter(Boolean),
    accesses
  };
}

module.exports = async function galleryAccess(req, res) {
  res.setHeader("Cache-Control", "private, no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).end();
  }
  if (!(req.headers["content-type"] || "").toLowerCase().startsWith("application/json")) {
    return res.status(415).end();
  }
  const { login, password } = req.body || {};
  if (typeof login !== "string" || typeof password !== "string" || !login.trim() || !password.trim() ||
      login.length > 1024 || password.length > 1024) {
    return res.status(400).end();
  }

  // Older events may use the field "login" and mixed case or diacritics.
  // Match both credentials before returning a single guest-facing record.
  const structuredQuery = {
    select: { fields: ["guestLogin", "login", "casal", "dataLocal", "descricao", "mediaType", "capa", "whatsapp", "images", "accesses"].map((fieldPath) => ({ fieldPath })) },
    from: [{ collectionId: "galleries" }],
    where: { fieldFilter: { field: { fieldPath: "guestPassword" }, op: "EQUAL", value: { stringValue: password.trim() } } }
  };
  try {
    const upstream = await fetch(DOCUMENTS + ":runQuery", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ structuredQuery }),
      signal: AbortSignal.timeout(8500)
    });
    if (!upstream.ok) return res.status(503).end();
    const rows = await upstream.json();
    if (!Array.isArray(rows)) return res.status(503).end();
    const expectedLogin = normalizeLogin(login);
    const event = rows.map((row) => row.document).find((doc) => {
      const username = doc?.fields?.guestLogin?.stringValue || doc?.fields?.login?.stringValue;
      return typeof username === "string" && normalizeLogin(username) === expectedLogin;
    });
    if (!event) return res.status(401).end();
    return res.status(200).json(guestView(event));
  } catch {
    return res.status(503).end();
  }
};
