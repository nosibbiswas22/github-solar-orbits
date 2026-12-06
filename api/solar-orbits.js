export default async function handler(req, res) {
  const { username = 'nosibbiswas22', mode = 'dark' } = req.query;

  const headers = {
    'User-Agent': 'solar-orbits-svg',
    ...(process.env.GITHUB_TOKEN ? { Authorization: `Bearer ${process.env.GITHUB_TOKEN}` } : {})
  };

  try {
    // 1. Fetch user profile, repositories, and recent public events in parallel
    const [userRes, reposRes, eventsRes] = await Promise.all([
      fetch(`https://api.github.com/users/${username}`, { headers }),
      fetch(`https://api.github.com/users/${username}/repos?per_page=100&type=owner`, { headers }),
      fetch(`https://api.github.com/users/${username}/events/public?per_page=30`, { headers })
    ]);

    const userData = await userRes.json();
    const repos = await reposRes.json();
    const events = await eventsRes.json();

    // 2. Convert avatar to Base64 so GitHub's camo proxy renders it
    let avatarBase64 = '';
    if (userData.avatar_url) {
      const avatarRes = await fetch(userData.avatar_url);
      const avatarBuffer = await avatarRes.arrayBuffer();
      avatarBase64 = `data:image/png;base64,${Buffer.from(avatarBuffer).toString('base64')}`;
    }

    // 3. Tally languages across non-fork repositories
    const langMap = {};
    let totalCount = 0;
    if (Array.isArray(repos)) {
      repos.forEach(repo => {
        if (!repo.fork && repo.language) {
          langMap[repo.language] = (langMap[repo.language] || 0) + 1;
          totalCount++;
        }
      });
    }

    const langColors = {
      JavaScript: '#f7df1e',
      HTML: '#e34c26',
      CSS: '#563d7c',
      SCSS: '#c6538c',
      Java: '#b07219',
      C: '#555555',
      'C++': '#f34b7d',
      Python: '#3572A5',
      TypeScript: '#3178c6'
    };

    const topLangs = Object.entries(langMap)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([name, count]) => ({
        name,
        count,
        pct: Math.round((count / (totalCount || 1)) * 100),
        color: langColors[name] || '#38bdf8'
      }));

    // 4. Extract up to 2 unique recent PushEvent repositories for shooting stars
    const recentRepos = [];
    if (Array.isArray(events)) {
      for (const ev of events) {
        if (ev.type === 'PushEvent' && ev.repo?.name) {
          const shortName = ev.repo.name.split('/')[1] || ev.repo.name;
          if (!recentRepos.includes(shortName)) {
            recentRepos.push(shortName);
          }
          if (recentRepos.length === 2) break;
        }
      }
    }

    // 5. Generate background stars
    const stars = Array.from({ length: 45 }, (_, i) => {
      const sx = ((i * 173) % 780) + 10;
      const sy = ((i * 97) % 420) + 15;
      const r = (i % 3 === 0) ? 1.3 : 0.8;
      const delay = (i % 5) * 0.7;
      return `<circle cx="${sx}" cy="${sy}" r="${r}" fill="#ffffff" opacity="0.5" class="star" style="animation-delay:${delay}s" />`;
    }).join('');

    // 6. Build elliptical orbits & animated planets with moons
    const cx = 400;
    const cy = 225;

    const orbitsAndPlanets = topLangs.map((lang, idx) => {
      const rx = 115 + idx * 45;
      const ry = 55 + idx * 22;
      const duration = 18 + idx * 7; // Outer planets orbit slower
      const orbitPathId = `orbitPath-${idx}`;
      // Full ellipse path starting at right vertex
      const pathD = `M ${cx + rx} ${cy} A ${rx} ${ry} 0 1 0 ${cx - rx} ${cy} A ${rx} ${ry} 0 1 0 ${cx + rx} ${cy}`;

      // Draw up to 4 tiny moons representing repo count
      const moonCount = Math.min(lang.count, 4);
      const moons = Array.from({ length: moonCount }, (_, m) => {
        const angle = (m * (360 / moonCount)) * (Math.PI / 180);
        const mx = Math.cos(angle) * 20;
        const my = Math.sin(angle) * 14;
        return `<circle cx="${mx.toFixed(1)}" cy="${my.toFixed(1)}" r="2" fill="#e2e8f0" opacity="0.85" />`;
      }).join('');

      const shortLabel = lang.name === 'JavaScript' ? 'JS' : lang.name.slice(0, 3).toUpperCase();

      return `
        <path id="${orbitPathId}" d="${pathD}" fill="none" stroke="#ffffff" stroke-opacity="0.09" stroke-width="1" />
        <g>
          <animateMotion dur="${duration}s" repeatCount="indefinite" begin="-${idx * 3.5}s">
            <mpath href="#${orbitPathId}" />
          </animateMotion>
          ${moons}
          <circle cx="0" cy="0" r="13" fill="${lang.color}" />
          <text x="0" y="3.5" fill="#0b0d13" font-family="monospace" font-weight="bold" font-size="8" text-anchor="middle">${shortLabel}</text>
          <text x="0" y="25" fill="#cbd5e1" font-family="monospace" font-size="10" text-anchor="middle">${lang.name} ${lang.pct}%</text>
        </g>
      `;
    }).join('');

    // 7. Build shooting star comets for recent pushes
    const comets = recentRepos.map((repoName, idx) => {
      const startX = idx === 0 ? 110 : 510;
      const startY = idx === 0 ? 170 : 155;
      const endX = startX + 95;
      const endY = startY + 24;
      return `
        <g class="comet" style="animation-delay: ${idx * 3}s">
          <line x1="${startX}" y1="${startY}" x2="${endX}" y2="${endY}" stroke="url(#cometGrad)" stroke-width="1.5" stroke-linecap="round" />
          <circle cx="${endX}" cy="${endY}" r="2.2" fill="#ffffff" />
          <text x="${endX + 8}" y="${endY + 3}" fill="#94a3b8" font-family="monospace" font-size="10">${repoName}</text>
        </g>
      `;
    }).join('');

    const bg = mode === 'dark' ? '#0b0d13' : '#ffffff';
    const text = mode === 'dark' ? '#e2e8f0' : '#0f172a';

    const svg = `
      <svg width="800" height="450" viewBox="0 0 800 450" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <clipPath id="avatarClip">
            <circle cx="${cx}" cy="${cy}" r="30" />
          </clipPath>
          <radialGradient id="sunGlow">
            <stop offset="0%" stop-color="#f59e0b" stop-opacity="0.85" />
            <stop offset="55%" stop-color="#f59e0b" stop-opacity="0.25" />
            <stop offset="100%" stop-color="#f59e0b" stop-opacity="0" />
          </radialGradient>
          <linearGradient id="cometGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stop-color="#ffffff" stop-opacity="0" />
            <stop offset="100%" stop-color="#ffffff" stop-opacity="0.95" />
          </linearGradient>
        </defs>

        <style>
          .star { animation: twinkle 3.5s ease-in-out infinite alternate; }
          .comet { animation: drift 6s ease-in-out infinite alternate; }
          @keyframes twinkle {
            0% { opacity: 0.2; }
            100% { opacity: 0.9; }
          }
          @keyframes drift {
            0% { transform: translate(0px, 0px); opacity: 0.65; }
            100% { transform: translate(18px, 4.5px); opacity: 1; }
          }
        </style>

        <!-- Space Background -->
        <rect width="800" height="450" rx="12" fill="${bg}" />
        ${stars}

        <!-- Header -->
        <text x="24" y="32" fill="${text}" font-family="monospace" font-size="11" letter-spacing="1.5">
          SOLAR SYSTEM   @${username.toUpperCase()}
        </text>

        <!-- Orbits & Animated Planets -->
        ${orbitsAndPlanets}

        <!-- Center Sun Glow & Avatar -->
        <circle cx="${cx}" cy="${cy}" r="62" fill="url(#sunGlow)" />
        <circle cx="${cx}" cy="${cy}" r="31.5" fill="none" stroke="#fbbf24" stroke-width="1.5" />
        ${avatarBase64 ? `<image href="${avatarBase64}" x="${cx - 30}" y="${cy - 30}" width="60" height="60" clip-path="url(#avatarClip)" />` : ''}

        <!-- Shooting Star Comets -->
        ${comets}

        <!-- Footer Legend -->
        <text x="24" y="432" fill="#64748b" font-family="monospace" font-size="9">custom-solar-orbits</text>
        <text x="776" y="432" fill="#94a3b8" font-family="monospace" font-size="9" text-anchor="end">
          planets = languages  ·  moons = repos  ·  comets = recent pushes
        </text>
      </svg>
    `;

    res.setHeader('Content-Type', 'image/svg+xml');
    res.setHeader('Cache-Control', 's-maxage=1800, stale-while-revalidate');
    res.status(200).send(svg);
  } catch (err) {
    res.status(500).send(`<svg xmlns="http://www.w3.org/2000/svg" width="600" height="80"><text x="10" y="30" fill="red">Error: ${err.message}</text></svg>`);
  }
}
