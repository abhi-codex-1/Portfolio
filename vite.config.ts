import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { about, contact, education, profile, projects, skills, wins } from './src/data/profile';

const site = 'https://abhijeetanandportfolio.vercel.app/';
const name = `${profile.firstName} ${profile.lastName}`;
const links = ['https://github.com/abhi-codex-1', 'https://www.linkedin.com/in/abhijeet2102'];
const safe = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const list = (items: string[]) => `<ul>${items.map((item) => `<li>${item}</li>`).join('')}</ul>`;

/** Who the page is about, in the form search engines read. */
const person = {
  '@context': 'https://schema.org', '@type': 'ProfilePage', url: site,
  mainEntity: {
    '@type': 'Person', name, url: site, image: `${site}share.jpg`, description: `${profile.role.join(' ')}. ${profile.about}`,
    affiliation: { '@type': 'CollegeOrUniversity', name: 'Parul University', address: { '@type': 'PostalAddress', addressLocality: 'Vadodara', addressRegion: 'Gujarat', addressCountry: 'IN' } },
    knowsAbout: skills.layers.flatMap((layer) => layer.tools.split(', ')),
    sameAs: links,
  },
};

/** The words of the page for readers that do not run JavaScript. They come from the same file as the page itself. */
const words = `
      <h1>${name}</h1>
      <p>${safe(profile.role.join(' '))}. ${profile.about}</p>
      <h2>${about.label}</h2><p>${about.lead}</p><p>${about.now.before} ${about.now.strong} ${about.now.after} ${about.goal}</p>
      <h2>${skills.label}</h2>${list([...skills.layers, ...skills.more].map((s) => `${s.title}: ${s.tools}`))}
      <h2>${projects.label}</h2>${list(projects.list.map((p) => `<a href="${p.live}">${p.name}</a>: ${p.summary} ${p.detail} (<a href="${p.code}">code</a>)`))}
      <h3>${projects.team.title}</h3>${list(projects.team.list.map((p) => `${p.name}: ${p.text}`))}
      <h2>${education.label}</h2>${list(education.rows.map((r) => `${r.when}: ${r.title}, ${r.place}, ${r.result}`))}
      <h2>${wins.label}</h2>${list(wins.rows.map((r) => `${r.when}: ${r.title}, ${r.result}. ${r.place}`))}
      <h2>${contact.label}</h2><p>${contact.lead}</p>
      <p><a href="mailto:${contact.email}">${contact.email}</a> <a href="${links[0]}">GitHub</a> <a href="${links[1]}">LinkedIn</a> <a href="/Abhijeet-Anand-Resume.pdf">Resume (PDF)</a></p>`;

const forSearch: Plugin = {
  name: 'for-search',
  transformIndexHtml: (html) => html
    .replace('<!-- person -->', () => `<script type="application/ld+json">${JSON.stringify(person).replace(/</g, '\\u003c')}</script>`)
    .replace('<!-- words -->', () => words),
};

export default defineConfig({ plugins: [react(), tailwindcss(), forSearch] });
