export async function onRequest(context) {
  const url = new URL(context.request.url);

  // 👇 YEH NAYA LOGIC ADD KAREIN 👇
  // Agar URL /blog/ se shuru hota hai aur .html par khatam hota hai, toh redirect karein
  if (url.pathname.startsWith('/blog/') && url.pathname.endsWith('.html')) {
    const newUrl = url.pathname.replace(/\.html$/, '') + url.search;
    return Response.redirect(new URL(newUrl, url.origin), 301);
  }
  // 👆 YEH NAYA LOGIC ADD KAREIN 👆

  // Purana logic (jaisa tha waisa hi rahega)
  return context.next();
}
