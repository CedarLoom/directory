/** The site's address with a trailing slash: GitHub Pages serves it at this origin, under BASE_URL. */
export const siteAddress = new URL(process.env['BASE_URL'] ?? '/', 'https://cedarloom.github.io').href;
