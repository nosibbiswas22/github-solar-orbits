// api/solar-orbits.js (Vercel Serverless Function)
export default async function handler(req, res) {
  const { username = 'octocat', mode = 'dark' } = req.query;

  // 1. Fetch user & repo data from GitHub API
  const userRes = await fetch(`https://api.github.com/users/${username}`);
  const userData = await userRes.json();

  const reposRes = await fetch(`https://api.github.com/users/${username}/repos?per_page=100`);
  const repos = await reposRes.json();

  // 2. Tally languages (simplified)
  const langCounts = {};
  repos.forEach(repo => {
    if (repo.language) {
      langCounts[repo.language] = (langCounts[repo.language] || 0) + 1;
    }
  });

  // 3. Convert user avatar to Base64 (GitHub blocks external image loads inside SVGs)
  const avatarRes = await fetch(userData.avatar_url);
  const avatarBuffer = await avatarRes.arrayBuffer();
  const avatarBase64 = `data:image/png;base64,${Buffer.from(avatarBuffer).toString('base64')}`;

  // 4. Construct the SVG string
  const bg = mode === 'dark' ? '#0b0d13' : '#ffffff';
  const text = mode === 'dark' ? '#ffffff' : '#111111';

  const svg = `
    <svg width="800" height="450" viewBox="0 0 800 450" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <clipPath id="avatarClip">
          <circle cx="400" cy="225" r="35" />
        </clipPath>
        <radialGradient id="sunGlow">
          <stop offset="0%" stop-color="#f59e0b" stop-opacity="0.8"/>
          <stop offset="100%" stop-color="#f59e0b" stop-opacity="0"/>
        </radialGradient>
      </defs>

      <!-- Background -->
      <rect width="800" height="450" rx="12" fill="${bg}" />
      <text x="25" y="35" fill="${text}" font-family="monospace" font-size="12">
        SOLAR SYSTEM  @${username.toUpperCase()}
      </text>

      <!-- Orbit Rings -->
      <ellipse cx="400" cy="225" rx="120" ry="60" fill="none" stroke="#ffffff" stroke-opacity="0.1" />
      <ellipse cx="400" cy="225" rx="200" ry="100" fill="none" stroke="#ffffff" stroke-opacity="0.1" />
      <ellipse cx="400" cy="225" rx="280" ry="140" fill="none" stroke="#ffffff" stroke-opacity="0.1" />

      <!-- Sun Glow & Avatar -->
      <circle cx="400" cy="225" r="65" fill="url(#sunGlow)" />
      <image href="${avatarBase64}" x="365" y="190" width="70" height="70" clip-path="url(#avatarClip)" />

      <!-- Example Planet (Top Language) -->
      <circle cx="520" cy="225" r="14" fill="#f7df1e" />
      <text x="520" y="252" fill="${text}" font-family="monospace" font-size="11" text-anchor="middle">
        ${Object.keys(langCounts)[0] || 'Code'}
      </text>
    </svg>
  `;

  // 5. Return as an SVG image with caching
  res.setHeader('Content-Type', 'image/svg+xml');
  res.setHeader('Cache-Control', 's-maxage=3600, stale-while-revalidate');
  res.status(200).send(svg);
}
