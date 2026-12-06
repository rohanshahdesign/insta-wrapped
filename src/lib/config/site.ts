/** Public address of the deployed app. Printed on every shared card. */
export const SITE_URL = "https://insta-wrappped.vercel.app/";
/** The URL as printed on a card: no scheme, no trailing slash. */
export const SITE_HOST = new URL(SITE_URL).host;
