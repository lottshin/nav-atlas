// Exercise a real catalogue read without generating visitor analytics.
async function check() {
  const fs = await import('node:fs');
  fs.accessSync('/app/data', fs.constants.R_OK | fs.constants.W_OK | fs.constants.X_OK);
  const response = await fetch('http://127.0.0.1:' + (process.env.PORT || 3000) + '/sitemap.xml', {
    signal: AbortSignal.timeout(4500), redirect: 'error'
  });
  if (response.status !== 200 || !(await response.text()).includes('<urlset')) {
    throw new Error('Catalogue is unavailable');
  }
}

check().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
