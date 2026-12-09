import { existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL(".", import.meta.url));
const slugs = [
  "inicio",
  "primer-reportaje",
  "segundo-reportaje",
  "tercer-reportaje",
  "metodologia",
];
const pages = await Promise.all(
  slugs.map(async (slug) => {
    return JSON.parse(
      await readFile(join(root, "contenido", slug + ".json"), "utf8"),
    );
  }),
);
const favicon = "/assets/chequeabolivia-simbolo.png";
const stylesheet = "/assets/site.css";
const coverScript = "/assets/portada.js";
const scrollyScript = "/assets/scrolly.js";
const files = [
  favicon,
  stylesheet,
  coverScript,
  scrollyScript,
  ...pages
    .map((page) => page.cover)
    .filter((cover) => cover?.startsWith("/assets/")),
];
const assetVersions = new Map(
  await Promise.all(
    files.map(async (path) => {
      const contents = await readFile(join(root, "public", path.slice(1)));
      return [
        path,
        createHash("sha256").update(contents).digest("hex").slice(0, 12),
      ];
    }),
  ),
);

const escape = (value = "") =>
  String(value).replace(/[&<>"']/g, (character) => {
    return {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    }[character];
  });
const href = (value) =>
  typeof value === "string" && /^(https:\/\/|\/(?!\/))/.test(value)
    ? escape(value)
    : "#";
const assetHref = (path) =>
  href(assetVersions.has(path) ? path + "?v=" + assetVersions.get(path) : path);
const pagePath = (page) =>
  page.slug === "inicio" ? "/" : "/" + page.slug + "/";
const publicoBanner = "assets/fonts/publico-banner-black.woff2";
const publicoBannerSources = [
  'local("Publico Banner Black")',
  'local("PublicoBanner-Black")',
];
if (existsSync(join(root, "public", publicoBanner))) {
  publicoBannerSources.unshift('url("/' + publicoBanner + '") format("woff2")');
}
const coverFont =
  '<style>@font-face{font-family:"Publico Banner";src:' +
  publicoBannerSources.join(",") +
  ";font-style:normal;font-weight:800;font-display:swap}</style>";

function rich(parts) {
  let activeMarker;
  let output = "";
  for (const part of parts) {
    let text = escape(part.text).replace(/\n/g, "<br>");
    if (part.b) text = "<strong>" + text + "</strong>";
    if (part.i) text = "<em>" + text + "</em>";
    if (part.strike) text = "<s>" + text + "</s>";
    if (part.url)
      text =
        '<a href="' +
        href(part.url) +
        '" target="_blank" rel="noopener noreferrer">' +
        text +
        "</a>";
    const marker = part.marker
      ? part.marker === true
        ? Symbol()
        : part.marker
      : undefined;
    if (marker !== activeMarker) {
      if (activeMarker) output += "</mark>";
      if (marker)
        output +=
          '<mark class="editorial-marker' +
          (part.underline ? " editorial-underline" : "") +
          '">';
      activeMarker = marker;
    }
    output += text;
  }
  return output + (activeMarker ? "</mark>" : "");
}

function pictureMarkup(image, alt, hidden = false) {
  const src = href(image.src);
  return (
    '<a class="picture" href="' +
    src +
    '" target="_blank" rel="noopener" aria-label="Abrir imagen ampliada: ' +
    alt +
    '"' +
    (hidden ? " hidden" : "") +
    ">" +
    '<img loading="lazy" decoding="async" src="' +
    src +
    '" alt="' +
    alt +
    '" width="' +
    image.width +
    '" height="' +
    image.height +
    '"' +
    (image.reveal
      ? ' data-word-reveal="' + escape(JSON.stringify(image.reveal)) + '"'
      : "") +
    "></a>"
  );
}

function mediaPane(scene, index) {
  const media = scene.media;
  const title = escape(media.title);
  const wide = !scene.text.length || scene.layout === "wide";
  const showTitle = media.type !== "video" || media.showTitle;
  const playerTitle = showTitle ? title : "Video del reportaje";
  const isFrame = media.type === "video" || media.type === "chart";
  let body;
  if (media.type === "image") {
    const pictures = media.images
      .map((image, current) => {
        const alt =
          title + (media.images.length > 1 ? " (" + (current + 1) + ")" : "");
        return pictureMarkup(image, alt, current > 0);
      })
      .join("");
    body = '<div class="gallery">' + pictures + "</div>";
  } else if (media.type === "video" && media.src) {
    body =
      '<div class="frame-slot video-slot" data-video="' +
      href(media.src) +
      '" data-title="' +
      playerTitle +
      '"' +
      (media.audio ? " data-audio" : "") +
      (media.duration
        ? ' data-duration="' + escape(media.duration) + '"'
        : "") +
      (media.poster ? ' data-poster="' + href(media.poster) + '"' : "") +
      ">" +
      '<a class="media-link" href="' +
      href(media.src) +
      '" target="_blank" rel="noopener noreferrer">Abrir video</a></div>';
  } else if (isFrame) {
    const flourish =
      media.type === "chart"
        ? media.embed?.match(
            /^https:\/\/flo\.uri\.sh\/visualisation\/(\d+)\/embed\/?$/,
          )
        : null;
    const source = flourish
      ? 'data-flourish="visualisation/' +
        flourish[1] +
        '" data-flourish-type="' +
        (media.flourishType === "scatter" ? "scatter" : "chart") +
        '"'
      : 'data-src="' + href(media.embed) + '"';
    body =
      '<div class="frame-slot" ' +
      source +
      (media.eager ? " data-eager" : "") +
      (media.fitContent ? " data-auto-height" : "") +
      ' data-title="' +
      playerTitle +
      '">' +
      '<a class="media-link" href="' +
      href(media.url || media.embed) +
      '" target="_blank" rel="noopener noreferrer">Abrir ' +
      (media.type === "video" ? "video" : "visualización") +
      "</a></div>";
  } else {
    body =
      '<div class="media-pending"><span>' +
      escape(media.note || "Recurso pendiente de incorporar") +
      "</span>" +
      "<strong>" +
      title +
      "</strong></div>";
  }
  const gallery =
    media.type === "image" && media.images.length > 1
      ? '<div class="gallery-controls"><button type="button" data-prev aria-label="Imagen anterior"></button>' +
        '<span data-count role="status">1 / ' +
        media.images.length +
        "</span>" +
        '<button type="button" data-next aria-label="Imagen siguiente"></button></div>'
      : "";
  const caption =
    media.type === "image"
      ? gallery
      : "<figcaption>" +
        (showTitle ? '<span class="media-title">' + title + "</span>" : "") +
        (media.times
          ? '<span class="time">' + escape(media.times) + "</span>"
          : "") +
        (media.type === "chart" && media.embed?.startsWith("/assets/")
          ? '<a href="' +
            href(media.embed) +
            '" target="_blank" rel="noopener">Abrir gráfico</a>'
          : "") +
        (media.url && media.type !== "video"
          ? '<a href="' +
            href(media.url) +
            '" target="_blank" rel="noopener noreferrer">' +
            escape(media.linkLabel || "Abrir en Drive") +
            "</a>"
          : "") +
        "</figcaption>";
  return (
    '<figure class="scene-media scene-' +
    media.type +
    (wide ? " scene-wide" : "") +
    (media.portrait ? " scene-portrait" : "") +
    '" data-media="' +
    index +
    '"' +
    (index ? " hidden inert" : "") +
    ">" +
    body +
    caption +
    "</figure>"
  );
}

function scrollySection(block, id) {
  const panes = block.scenes.map(mediaPane).join("");
  const hasVideo = block.scenes.some((scene) => scene.media.type === "video");
  const hasFlourish = block.scenes.some(
    (scene) =>
      scene.media.type === "chart" &&
      /^https:\/\/flo\.uri\.sh\/visualisation\/\d+\/embed\/?$/.test(
        scene.media.embed ?? "",
      ),
  );
  const fitContent = block.scenes.some((scene) => scene.media.fitContent);
  const solo = block.scenes.length === 1 && block.scenes[0].text.length === 0;
  const soloType = solo
    ? block.scenes[0].media.portrait
      ? "portrait"
      : block.scenes[0].media.type
    : "";
  const steps = block.scenes
    .map((scene, index) => {
      const caption = scene.text
        .map(
          (parts) => '<div class="story-card"><p>' + rich(parts) + "</p></div>",
        )
        .join("");
      const gap = Math.min(95, Math.max(12, Number(scene.gap) || 34));
      return (
        '<div class="story-step' +
        (caption ? "" : " media-only") +
        (scene.anchor ? " story-step-anchored" : "") +
        '" id="' +
        escape(scene.anchor || id + "-" + scene.id) +
        '" data-step="' +
        index +
        '" style="--gap:' +
        gap +
        'svh">' +
        caption +
        "</div>"
      );
    })
    .join("");
  return (
    '<section class="scrolly' +
    (hasVideo ? " scrolly-with-video" : "") +
    (hasFlourish ? " scrolly-flourish" : "") +
    (fitContent ? " scrolly-fit-content" : "") +
    (block.compact ? " scrolly-compact" : "") +
    (block.bare ? " scrolly-bare" : "") +
    (block.layout === "overlay" ? " scrolly-overlay" : "") +
    (soloType ? " scrolly-solo-" + soloType : "") +
    '" aria-label="' +
    escape(block.heading || "Secuencia multimedia") +
    '">' +
    '<div class="sticky-stage"><div class="stage-grid">' +
    panes +
    '</div></div><div class="story-steps">' +
    steps +
    "</div></section>"
  );
}

function scrolly(block, id) {
  if (block.layout === "overlay") return scrollySection(block, id);
  let html = "";
  let scenes = [];
  const flush = () => {
    if (scenes.length) html += scrollySection({ ...block, scenes }, id);
    scenes = [];
  };
  for (const scene of block.scenes) {
    if (scene.media.type === "image" && scene.text.length) {
      flush();
      html +=
        '<div class="reading">' +
        scene.text.map((parts) => "<p>" + rich(parts) + "</p>").join("") +
        "</div>";
      scenes.push({ ...scene, text: [] });
    } else {
      scenes.push(scene);
    }
  }
  flush();
  return html;
}

function articleMarkup(page) {
  let html = "";
  let prose = "";
  page.blocks.forEach((block, index) => {
    if (
      block.type === "scrolly" ||
      block.type === "image" ||
      block.type === "chart"
    ) {
      if (prose) html += '<div class="reading">' + prose + "</div>";
      prose = "";
      const id = page.slug + "-" + index;
      if (block.type === "image") {
        html +=
          '<figure class="article-image" id="' +
          escape(id + "-" + block.id) +
          '">' +
          pictureMarkup(block.image, escape(block.title)) +
          "</figure>";
      } else if (block.type === "chart") {
        html +=
          '<figure class="article-chart" id="' +
          escape(id + "-" + block.id) +
          '"><iframe src="' +
          href(block.src) +
          '" title="' +
          escape(block.title) +
          '" width="900" height="600" loading="lazy"></iframe></figure>';
      } else {
        html += scrolly(block, id);
      }
    } else if (block.type === "list") {
      prose +=
        "<ul>" +
        block.items.map((item) => "<li>" + rich(item) + "</li>").join("") +
        "</ul>";
    } else {
      const tags = {
        heading: block.level === 3 ? "h3" : "h2",
        quote: "blockquote",
        paragraph: "p",
        lead: "p",
        callout: "p",
      };
      const tag = tags[block.type];
      const paragraphClass = {
        lead: "article-lead",
        callout: "article-callout",
      }[block.type];
      prose +=
        "<" +
        tag +
        (paragraphClass ? ' class="' + paragraphClass + '"' : "") +
        ">" +
        rich(block.text) +
        "</" +
        tag +
        ">";
    }
  });
  return html + (prose ? '<div class="reading">' + prose + "</div>" : "");
}

const reportLinks = [
  ["primer-reportaje", "Políticos y Empresas"],
  ["segundo-reportaje", "Ministerio de Obras Públicas"],
  ["tercer-reportaje", "Ministerio de Producción Sostenible"],
];
const methodologyLink = ["metodologia", "Metodología"];

function reportGridMarkup() {
  return (
    '<div class="report-grid">' +
    reportLinks
      .map(([slug, label]) => {
        const report = pages.find((page) => page.slug === slug);
        return (
          '<a class="report-link" href="' +
          pagePath(report) +
          '"><img class="report-cover" src="' +
          assetHref(report.cover) +
          '" alt="' +
          escape(report.coverAlt) +
          '" loading="lazy" decoding="async"><span class="report-copy"><span class="report-category">' +
          escape(label) +
          "</span><strong>" +
          escape(report.title) +
          '</strong><span class="report-summary">' +
          escape(report.summary) +
          "</span></span></a>"
        );
      })
      .join("") +
    "</div>"
  );
}

function mastheadNavigation(page) {
  const links = [
    ["inicio", "Inicio", "Página Central"],
    ...reportLinks,
    methodologyLink,
  ];
  const linkMarkup = links
    .map(
    ([slug, label, topic = label]) =>
      '<a class="masthead-nav" href="' +
      pagePath({ slug }) +
      '"' +
      ' title="' +
      escape(topic) +
      '" aria-label="' +
      escape(label === topic ? label : label + " — " + topic) +
      '"' +
      (page.slug === slug ? ' aria-current="page"' : "") +
      ">" +
      escape(label) +
      "</a>",
    )
    .join("");
  return (
    '<nav class="masthead-links masthead-links-desktop" aria-label="Navegación principal">' +
    linkMarkup +
    '</nav><details class="masthead-menu"><summary class="menu-toggle"><span class="menu-icon" aria-hidden="true"><span></span><span></span><span></span></span><span>Menú</span></summary><nav class="masthead-links masthead-links-mobile" aria-label="Navegación principal">' +
    linkMarkup +
    "</nav></details>"
  );
}

function coverMarkup(page, networkCover) {
  const title = "<h1>" + escape(page.title) + "</h1>";
  if (page.slug === "metodologia")
    return '<header class="plain-title reading">' + title + "</header>";
  const alt =
    page.coverAlt ||
    (page.slug === "inicio"
      ? "Ilustración de una red de bots en Facebook"
      : "");
  const art = page.cover
    ? '<img class="cover-art" src="' +
      assetHref(page.cover) +
      '" alt="' +
      escape(alt) +
      '" fetchpriority="high">'
    : '<div class="cover-placeholder"><span>Portada pendiente</span></div>';
  if (networkCover) {
    return (
      '<header class="cover network-cover"><div class="cover-inner">' +
      '<div class="network-visual">' +
      art +
      '<canvas class="network-canvas" aria-hidden="true"></canvas></div>' +
      '<div class="cover-copy">' +
      title +
      '</div><a class="cover-scroll" href="#lectura" aria-label="Bajar al reportaje"><span aria-hidden="true"></span></a>' +
      "</div></header>"
    );
  }
  return (
    '<header class="cover ' +
    (page.cover ? "with-art" : "without-art") +
    '"><div class="cover-inner">' +
    '<div class="cover-visual">' +
    art +
    '</div><div class="cover-copy">' +
    '<p class="kicker">' +
    escape(page.label) +
    "</p>" +
    title +
    '<a class="read-link" href="#lectura">Comenzar a leer</a></div></div></header>'
  );
}

function pageFooter(page) {
  if (page.slug === "inicio") {
    return (
      '<footer class="series-nav"><div class="series-inner"><nav id="reportajes" aria-label="Otros reportajes">' +
      reportGridMarkup() +
      "</nav></div></footer>"
    );
  }
  const index = reportLinks.findIndex(([slug]) => slug === page.slug);
  if (index === -1) {
    return '<footer class="reading page-end"><a class="page-end-link" href="/">Volver al inicio</a></footer>';
  }
  const nextReport = reportLinks[index + 1];
  const [slug, label] = nextReport ?? methodologyLink;
  return (
    '<footer class="reading page-end" id="siguiente"><a class="next-report-link" href="' +
    pagePath({ slug }) +
    '">' +
    '<span class="next-report-copy">' +
    (nextReport ? "<span>Siguiente reportaje</span>" : "") +
    "<strong>" +
    escape(label) +
    "</strong></span>" +
    '<span class="next-report-arrow" aria-hidden="true">&rarr;</span></a></footer>'
  );
}

function document(page) {
  const home = page.slug === "inicio";
  const networkCover = home || page.coverStyle === "network";
  return (
    '<!doctype html>\n<html lang="es">\n<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">' +
    "<title>" +
    escape(page.title) +
    (home ? "" : " | ChequeaBolivia") +
    "</title>" +
    '<meta name="description" content="' +
    escape(page.summary) +
    '">' +
    '<meta name="theme-color" content="#021c3d"><link rel="icon" href="' +
    assetHref(favicon) +
    '" type="image/png" sizes="32x32">' +
    '<link rel="stylesheet" href="' +
    assetHref(stylesheet) +
    '"><script type="module" src="' +
    assetHref(scrollyScript) +
    '"></script>' +
    (networkCover
      ? coverFont +
        '<script type="module" src="' +
        assetHref(coverScript) +
        '"></script>'
      : "") +
    "</head>\n<body>" +
    '<a class="skip" href="#contenido">Saltar al contenido</a><header class="masthead"><div class="masthead-inner">' +
    '<a class="wordmark" href="/" aria-label="ChequeaBolivia, inicio"><img src="/assets/chequeabolivia-logo.png" alt="" width="1075" height="295"></a>' +
    mastheadNavigation(page) +
    '</div></header><main id="contenido">' +
    coverMarkup(page, networkCover) +
    '<article class="article" id="lectura"' +
    (networkCover ? ' tabindex="-1"' : "") +
    ">" +
    articleMarkup(page) +
    "</article>" +
    pageFooter(page) +
    "</main></body></html>\n"
  );
}

for (const page of pages) {
  const destination = join(
    root,
    "public",
    page.slug === "inicio" ? "" : page.slug,
  );
  await mkdir(destination, { recursive: true });
  await writeFile(join(destination, "index.html"), document(page), "utf8");
}

console.log("Se generaron las cinco páginas en public/.");
