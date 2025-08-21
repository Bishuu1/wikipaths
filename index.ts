Bun.serve({
  routes: {
    "/api/status": new Response("OK"),
    // POST /api/wiki -> { title: string, lang?: string }
    // Llama a MediaWiki (revisions) con redirects=1 y devuelve el wikitext
    "/api/wiki": {
    POST: async req => {
        try {
      const body: any = await req.json().catch(() => ({}));
      const title = typeof body.title === "string" ? body.title.trim() : "";
      const lang = typeof body.lang === "string" && body.lang ? body.lang : "en";

          if (!title) {
            return Response.json({ error: "'title' es requerido en el cuerpo JSON" }, { status: 400 });
          }

          const endpoint = `https://${lang}.wikipedia.org/w/api.php`;
          const params = new URLSearchParams({
            action: "query",
            format: "json",
            prop: "revisions",
            titles: title,
            redirects: "1",
            formatversion: "2",
            rvprop: "content",
            rvslots: "*",
          });

          const url = `${endpoint}?${params.toString()}`;
          const res = await fetch(url, {
            headers: {
              "User-Agent": "wikipaths/0.1 (https://example.local; contact@example.local)",
              "Accept": "application/json",
            },
          });

          if (!res.ok) {
            return Response.json({ error: "Fallo al consultar MediaWiki", status: res.status }, { status: 502 });
          }

          const data: any = await res.json();
          const page = data?.query?.pages?.[0];
          if (!page || page.missing) {
            return Response.json({ error: "Página no encontrada" }, { status: 404 });
          }

          const rev = page.revisions?.[0];
          const slots = rev?.slots;
          const main = slots?.main;
          const content: string | undefined = main?.content ?? main?.["*"];

          if (!content) {
            return Response.json({ error: "Contenido no disponible" }, { status: 404 });
          }

          const redirectedFrom = data?.redirects?.[0]?.from;

          return Response.json({
            title: page.title,
            pageid: page.pageid,
            redirectedFrom: redirectedFrom ?? null,
            contentmodel: main?.contentmodel ?? null,
            contentformat: main?.contentformat ?? null,
            content,
            source: url,
          });
        } catch (err) {
          return Response.json({ error: "Error interno", details: String(err) }, { status: 500 });
        }
      },
    },

    // Wildcard route for all routes that start with "/api/" and aren't otherwise matched
    "/api/*": Response.json({ message: "Not found" }, { status: 404 }),

    // Redirect from /blog/hello to /blog/hello/world
    "/blog/hello": Response.redirect("/blog/hello/world"),

    // Serve a file by buffering it in memory
    "/favicon.ico": new Response(await Bun.file("./favicon.ico").bytes(), {
      headers: {
        "Content-Type": "image/x-icon",
      },
    }),
  },

  // (optional) fallback for unmatched routes:
  // Required if Bun's version < 1.2.3
  fetch(req) {
    return new Response("Not Found", { status: 404 });
  },
});
