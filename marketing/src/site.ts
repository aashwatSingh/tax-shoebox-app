/** True in the static GitHub Pages build (see next.config.js), where nothing
 *  runs on a server: no accounts, no waitlist, sample data only. */
export const isDemoSite = process.env.NEXT_PUBLIC_DEMO_SITE === 'true';

export const SOURCE_URL = 'https://github.com/aashwatSingh/tax-shoebox-app';
