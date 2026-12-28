(() => {
  const images = [...document.images]
    .filter((img) => !img.complete || img.naturalWidth === 0)
    .map((img) => img.alt || img.currentSrc || img.src);
  const headings = [...document.querySelectorAll('h1')]
    .map((h) => h.textContent.trim().replace(/\s+/g, ' '));
  return JSON.stringify({
    hash: location.hash,
    viewport: window.innerWidth,
    scrollWidth: document.documentElement.scrollWidth,
    bodyScrollWidth: document.body.scrollWidth,
    overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
    brokenImages: images,
    h1: headings,
  });
})()
