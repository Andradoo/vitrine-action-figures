// Read-only: last commits on GitHub and the Cloudflare build result for each (public API, no token).
const REPO = 'Andradoo/Security-Web-Site-';
const API = `https://api.github.com/repos/${REPO}`;
const CAB = { Accept: 'application/vnd.github+json', 'User-Agent': 'status-deploy' };

async function pegar(url) {
  const r = await fetch(url, { headers: CAB, signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error(`${r.status} em ${url}${r.status === 403 ? ' (limite da API do GitHub; tente mais tarde)' : ''}`);
  return r.json();
}

const hora = (iso) => new Date(iso).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'medium' });
const RESULTADO = { success: '✔ publicado', failure: '✖ falhou', cancelled: '— cancelado', skipped: '— pulado' };

try {
  const commits = await pegar(`${API}/commits?per_page=5`);
  for (const c of commits) {
    const { check_runs: checks = [] } = await pegar(`${API}/commits/${c.sha}/check-runs`);
    const deploy = checks.map((k) => (k.status === 'completed' ? RESULTADO[k.conclusion] || k.conclusion : `… ${k.status}`)).join(', ') || 'sem deploy registrado';
    console.log(`${c.sha.slice(0, 7)}  ${hora(c.commit.committer.date)}  ${deploy.padEnd(14)}  ${c.commit.message.split('\n')[0]}`);
  }
} catch (e) {
  console.error('✖ ' + e.message);
  process.exit(1);
}
