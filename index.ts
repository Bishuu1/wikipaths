function extractWikiLinks(wikitext: string): string[] {
  const links = new Set<string>();
  // Regex básica para captar el contenido entre [[...]] evitando anidar corchetes
  const re = /\[\[([^\[\]]+?)\]\]/g; // captura interior mínimo
  let m: RegExpExecArray | null;
  while ((m = re.exec(wikitext)) !== null) {
    if (!m[1]) continue;
    const raw = m[1].trim();
    if (!raw) continue;
    // Separar parte antes de | (piped) y antes de # (sección)
  const beforePipeRaw = raw.split('|', 1)[0];
  if (!beforePipeRaw) continue;
  const beforePipe = beforePipeRaw.trim();
  if (!beforePipe) continue;
  const pagePartRaw = beforePipe.split('#', 1)[0];
  if (!pagePartRaw) continue;
  const pagePart = pagePartRaw.trim();
  if (!pagePart) continue;
    // Quitar prefijo tipo categoría :Category:Science
    const normalized = pagePart.replace(/^:/, '').replace(/_/g, ' ').trim();
    if (!normalized) continue;
    const lower = normalized.toLowerCase();
    // Omitir cualquier cosa con prefijo tipo Palabra: (sin espacios antes de los dos puntos)
    // Esto descarta namespaces (File:, Category:, Template:, Lang:, etc.) e interwiki (en:, es:, fr:)
    if (/^[^\s:]+:.+/.test(lower)) continue;
    // Normalizar: primera letra mayúscula
    const finalTitle = normalized.charAt(0).toUpperCase() + normalized.slice(1);
    if (finalTitle) links.add(finalTitle);
  }
  return Array.from(links);
}

// Función para consultar el LLM de Cloudflare
async function queryCloudflareAI(prompt: string): Promise<string> {
  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
  const authToken = process.env.CLOUDFLARE_AUTH_TOKEN;
  
  if (!accountId || !authToken) {
    throw new Error("Variables de entorno CLOUDFLARE_ACCOUNT_ID y CLOUDFLARE_AUTH_TOKEN requeridas");
  }
  
  const url = `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/@cf/google/gemma-3-12b-it`;
  
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${authToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messages: [
          {
            role: "system",
            content: "You are a helpful assistant specialized in analyzing Wikipedia page relationships and navigation patterns."
          },
          {
            role: "user",
            content: prompt
          }
        ]
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error(`Error response from Cloudflare AI: ${errorText}`);
      throw new Error(`Error de Cloudflare AI: ${response.status} ${response.statusText}`);
    }

    const data: any = await response.json();
    return data.result?.response || "";
  } catch (error) {
    console.error("Error consultando Cloudflare AI:", error);
    throw error;
  }
}

// Función para obtener el contenido de una página de Wikipedia usando la API
async function getWikipediaPage(title: string, lang: string = 'en'): Promise<{
  title: string;
  links: string[];
  lang: string;
} | null> {
  try {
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
      console.error(`Error HTTP al obtener página ${title}: ${res.status}`);
      return null;
          }

          const data: any = await res.json();
          const page = data?.query?.pages?.[0];
          if (!page || page.missing) {
      console.log(`Página no encontrada: ${title}`);
      return null;
          }

          const rev = page.revisions?.[0];
          const slots = rev?.slots;
          const main = slots?.main;
          const content: string | undefined = main?.content ?? main?.["*"];

          if (!content) {
      console.log(`Contenido no disponible para: ${title}`);
      return null;
    }

    // Extraer enlaces usando la función existente
    const links = extractWikiLinks(content);
    
    return {
      title: page.title, // Usar el título real de la página (puede diferir por redirects)
      links,
      lang,
    };
  } catch (error) {
    console.error(`Error obteniendo página ${title}:`, error);
    return null;
  }
}

// Función para ordenar enlaces usando el LLM como heurística
async function rankLinks(links: string[], targetPage: string): Promise<string[]> {
  if (links.length === 0) return [];
  
  console.log(`Enviando ${links.length} enlaces al LLM para rankeo hacia "${targetPage}"`);
  console.log(`\n📋 ENLACES ANTES DEL RANKEO (orden original):`);
  console.log(`[${links.join(', ')}]`);
  
  const prompt = `Given the target Wikipedia page "${targetPage}", rank ALL the following Wikipedia page titles from most likely to least likely to lead to the target page through their links. Consider semantic similarity, topic relevance, and typical Wikipedia navigation patterns.

Pages to rank (${links.length} total):
${links.map((link, i) => `${i + 1}. ${link}`).join('\n')}

Please respond with only the page titles in order from most promising to least promising, one per line, without numbers or additional text. Rank ALL pages provided above.`;

  try {
    const response = await queryCloudflareAI(prompt);
    
    // Parsear la respuesta del LLM
    const responseLines = response
      .split('\n')
      .map(line => line.trim())
      .filter(line => line.length > 0);
    
    console.log(`\n🤖 RESPUESTA LLM (${responseLines.length} elementos):`);
    console.log(`[${responseLines.join(', ')}]`);
    
    const rankedTitles = responseLines.filter(title => links.some(link => 
        link.toLowerCase() === title.toLowerCase() || 
        title.toLowerCase().includes(link.toLowerCase()) ||
        link.toLowerCase().includes(title.toLowerCase())
      ));
    
        console.log(`\n✅ ENLACES DESPUÉS DEL RANKEO (${rankedTitles.length} de ${links.length}):`);
    console.log(`[${rankedTitles.join(', ')}]`);
      
    // Debug: mostrar cuáles enlaces NO fueron rankeados
    const notRanked = links.filter(link => 
      !rankedTitles.some(ranked => 
        ranked.toLowerCase() === link.toLowerCase() || 
        ranked.toLowerCase().includes(link.toLowerCase()) ||
        link.toLowerCase().includes(ranked.toLowerCase())
      )
    );
    console.log(`\n❌ ENLACES NO RANKEADOS (${notRanked.length}):`);
    console.log(`[${notRanked.join(', ')}]`);
    
    // Asegurarse de que todos los enlaces originales estén incluidos
    const remainingLinks = links.filter(link => 
      !rankedTitles.some(ranked => 
        ranked.toLowerCase() === link.toLowerCase() || 
        ranked.toLowerCase().includes(link.toLowerCase()) ||
        link.toLowerCase().includes(ranked.toLowerCase())
      )
    );
    
    console.log(`${remainingLinks.length} enlaces no fueron rankeados por el LLM, agregándolos al final`);
    
    const finalRanking = [...rankedTitles, ...remainingLinks];
    console.log(`Ranking final: ${finalRanking.length} enlaces total`);
    
    return finalRanking;
  } catch (error) {
    console.error("Error rankeando enlaces:", error);
    // Si falla el LLM, devolver los enlaces en orden original
    console.log("Fallback: devolviendo enlaces en orden original");
    return links;
  }
}

// Algoritmo BFS para encontrar el camino MÁS CORTO
async function findShortestPath(
  startPage: string, 
  targetPage: string,
  lang: string = 'en'
): Promise<{
  path: string[];
  found: boolean;
  searchStats: {
    pagesVisited: number;
    depth: number;
    timeoutReached: boolean;
  };
}> {
  const visited = new Set<string>();
  const queue: Array<{
    page: string;
    path: string[];
    depth: number;
  }> = [{ page: startPage, path: [startPage], depth: 0 }];
  
  let pagesVisited = 0;
  let finalDepth = 0;
  
  // Timeout de seguridad: 5 minutos
  const startTime = Date.now();
  const TIMEOUT_MS = 5 * 60 * 1000; // 5 minutos
  
  // Normalizar títulos para comparación
  const normalizeTitle = (title: string) => title.toLowerCase().replace(/_/g, ' ').trim();
  const targetNormalized = normalizeTitle(targetPage);
  
  console.log(`Iniciando BFS desde "${startPage}" hacia "${targetPage}"`);
  
  while (queue.length > 0) {
    // Verificar timeout
    if (Date.now() - startTime > TIMEOUT_MS) {
      console.log("Timeout alcanzado en la búsqueda");
      return {
        path: [],
        found: false,
        searchStats: {
          pagesVisited,
          depth: finalDepth,
          timeoutReached: true,
        },
      };
    }
    
    const { page, path, depth } = queue.shift()!;
    finalDepth = Math.max(finalDepth, depth);
    
    // Si ya visitamos esta página, continuar
    const pageNormalized = normalizeTitle(page);
    if (visited.has(pageNormalized)) continue;
    
    visited.add(pageNormalized);
    pagesVisited++;
    
    console.log(`Visitando (depth ${depth}): ${page} (${pagesVisited} páginas visitadas)`);
    
    // Si encontramos la página objetivo
    if (pageNormalized === targetNormalized) {
      console.log(`¡Camino encontrado! Longitud: ${path.length}`);
      return {
        path,
        found: true,
        searchStats: {
          pagesVisited,
          depth: path.length - 1,
          timeoutReached: false,
        },
      };
    }
    
    // Obtener la página y sus enlaces
    const pageData = await getWikipediaPage(page, lang);
    if (!pageData) {
      console.log(`No se pudo obtener data para: ${page}`);
      continue;
    }
    
    console.log(`Página "${page}" tiene ${pageData.links.length} enlaces`);
    
    // Verificar si el target está entre los enlaces directos
    const targetInLinks = pageData.links.some(link => 
      normalizeTitle(link) === targetNormalized
    );
    
    if (targetInLinks) {
      const finalPath = [...path, targetPage];
      console.log(`¡Target encontrado en enlaces directos! Longitud: ${finalPath.length}`);
      return {
        path: finalPath,
        found: true,
        searchStats: {
          pagesVisited,
          depth: finalPath.length - 1,
          timeoutReached: false,
        },
      };
    }
    
    // Filtrar enlaces para evitar ciclos y páginas ya visitadas
    const unvisitedLinks = pageData.links.filter(link => 
      !visited.has(normalizeTitle(link))
    );
    
    console.log(`Enlaces no visitados: ${unvisitedLinks.length}`);
    
    // Rankear enlaces usando el LLM (solo si hay enlaces)
    if (unvisitedLinks.length > 0) {
      const rankedLinks = await rankLinks(unvisitedLinks, targetPage);
      console.log(`Enlaces rankeados por LLM: ${rankedLinks.length}`);
      
      // Añadir enlaces rankeados a la cola (BFS: al final de la cola)
      for (const link of rankedLinks) {
        const linkNormalized = normalizeTitle(link);
        if (!visited.has(linkNormalized)) {
          queue.push({
            page: link,
            path: [...path, link],
            depth: depth + 1,
          });
        }
      }
    }
    
    // Gestión de memoria: limitar cola pero de forma más conservadora para BFS
    if (queue.length > 500) {
      // En BFS verdadero necesitamos mantener más elementos para garantizar el camino más corto
      console.log(`Cola muy grande (${queue.length}), reduciendo a 300 elementos`);
      queue.splice(300);
    }
  }
  
  console.log("Búsqueda terminada: no se encontró camino");
  return {
    path: [],
    found: false,
    searchStats: {
      pagesVisited,
      depth: finalDepth,
      timeoutReached: false,
    },
  };
}

const server = Bun.serve({
  port: process.env.PORT || 3000,
  hostname: "0.0.0.0",
  development: process.env.NODE_ENV !== "production",
  routes: {
    "/api/status": new Response("OK"),
    "/api/test": {
      POST: async req => {
        try {
          const body = await req.json().catch(() => ({}));
          return Response.json({ 
            message: "Postman funciona correctamente",
            received: body,
            timestamp: new Date().toISOString()
          });
        } catch (err) {
          return Response.json({ error: "Error en test", details: String(err) }, { status: 500 });
        }
      },
    },
    "/api/wiki": {
    POST: async req => {
        try {
      console.log("📨 Nueva petición POST a /api/wiki");
      console.log("Headers:", Object.fromEntries(req.headers.entries()));
      
      const body: any = await req.json().catch(e => {
        console.log("❌ Error parseando JSON:", e);
        return {};
      });
      const startPage = typeof body.startPage === "string" ? body.startPage.trim() : "";
      const targetPage = typeof body.targetPage === "string" ? body.targetPage.trim() : "";
      const lang = typeof body.lang === "string" ? body.lang.trim() : "en";

      if (!startPage || !targetPage) {
        return Response.json({ 
          error: "Los campos 'startPage' y 'targetPage' son requeridos" 
        }, { status: 400 });
      }

      // Validar idioma (opcional, solo códigos comunes)
      const validLangs = ['en', 'es', 'fr', 'de', 'it', 'pt', 'ru', 'ja', 'zh', 'ar'];
      if (!validLangs.includes(lang)) {
        return Response.json({ 
          error: `Idioma '${lang}' no soportado. Idiomas válidos: ${validLangs.join(', ')}` 
        }, { status: 400 });
      }

      if (startPage.toLowerCase() === targetPage.toLowerCase()) {
        return Response.json({
          path: [startPage],
          found: true,
          searchStats: {
            pagesVisited: 1,
            depth: 0,
          },
          message: "La página de inicio y destino son iguales"
        });
      }

      console.log(`🔍 Buscando camino MÁS CORTO desde "${startPage}" hasta "${targetPage}" (idioma: ${lang})`);
      console.log(`📋 Body recibido:`, { startPage, targetPage, lang });
      const startTime = Date.now();
      
      const result = await findShortestPath(startPage, targetPage, lang);
      
      const endTime = Date.now();
      const searchDuration = endTime - startTime;

      return Response.json({
        ...result,
        searchDuration: `${searchDuration}ms`,
        startPage,
        targetPage,
        lang,
      });
        } catch (err) {
          console.error("Error en búsqueda de camino:", err);
          return Response.json({ 
            error: "Error interno en búsqueda de camino", 
            details: String(err) 
          }, { status: 500 });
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

console.log(`🚀 Servidor corriendo en http://0.0.0.0:${server.port}`);
