/** How far the page goes on beyond the window, in pixels. index.html adds twice this to its size. */
const BEYOND = 200;

/**
 * Chrome on iPhones often keeps a sideways page away from the edges of its own window, and shows
 * light grey there. It does paint what the page has beyond the window, though. So the page is made
 * larger on all sides and stays scrolled to its middle; the game itself is fixed to the window.
 */
export function paintPastEdges(userAgent = navigator.userAgent, page: Window = window): void {
  if (!userAgent.includes("CriOS")) return;
  document.documentElement.dataset.pastEdges = "";
  // Or Chrome zooms out after the phone was turned, until all of the larger page fits.
  document.querySelector<HTMLMetaElement>("meta[name=viewport]")!.content += ", minimum-scale=1";
  const middle = () => {
    if (Math.abs(page.scrollX - BEYOND) >= 1 || Math.abs(page.scrollY - BEYOND) >= 1) page.scrollTo(BEYOND, BEYOND);
  };
  for (const event of ["load", "resize", "scroll"]) page.addEventListener(event, middle);
  middle();
}
