import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { about, contact, education, profile, projects, skills, wins } from './src/data/profile';

const site = 'https://abhijeetanandportfolio.vercel.app/';
const name = `${profile.firstName} ${profile.lastName}`;
const links = ['https://github.com/abhi-codex-1', 'https://www.linkedin.com/in/abhijeet2102'];
const safe = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const list = (items: string[]) => `<ul>${items.map((item) => `<li>${item}</li>`).join('')}</ul>`;

/** Who the page is about, in the form search engines read. Only what the page itself says: hidden claims count as spam. */
const me = { '@id': `${site}#person` };
const university = { '@type': 'CollegeOrUniversity', name: 'Parul University', url: 'https://www.paruluniversity.ac.in/' };
const [, ...schools] = education.rows;
const person = {
  '@type': 'Person', ...me, name, givenName: profile.firstName, familyName: profile.lastName, url: site, image: `${site}share.jpg`,
  jobTitle: profile.role.join(' '),
  disambiguatingDescription: 'Computer science student at Parul University, Vadodara, India, who builds web, mobile and 3D projects',
  description: `${name} is a second-year computer science student at Parul University, Vadodara, who builds web, mobile and 3D projects with React, TypeScript and Three.js. Took part in three hackathons in 2026. Looking for an internship in software or AI.`,
  homeLocation: { '@type': 'City', name: 'Vadodara', containedInPlace: { '@type': 'State', name: 'Gujarat', containedInPlace: { '@type': 'Country', name: 'India' } } },
  affiliation: [university, { '@type': 'CollegeOrUniversity', name: 'Parul Institute of Technology', parentOrganization: university }],
  alumniOf: schools.map((row) => ({ '@type': 'HighSchool', name: row.place })),
  knowsAbout: [...[...skills.layers, ...skills.more].flatMap((row) => row.tools.split(', ')), 'Web development', '3D web design', 'Photography', 'Public speaking'],
  award: ['1st place, Lens and Lines photography challenge, Maadhyam, Parul University, 2025', 'Quarter-finalist, MIC Master public speaking contest, 2025'],
  // The Red Hat certificate is for attending a session, so it is not a credential.
  hasCredential: education.certificates.slice(0, 2).map((c) => ({ '@type': 'EducationalOccupationalCredential', name: c.title, description: c.line, credentialCategory: 'certificate' })),
  seeks: { '@type': 'Demand', name: 'Internship in software or AI' },
  sameAs: links,
};
const made = [
  ...projects.list.map((p) => ({ '@type': 'CreativeWork', name: p.name, url: p.live, description: `${p.summary} ${p.detail}`, keywords: p.tools, image: site + p.picture, creator: me })),
  ...projects.team.list.map((p) => ({ '@type': 'CreativeWork', name: p.name, description: p.text, contributor: me })),
];
const graph = {
  '@context': 'https://schema.org',
  '@graph': [
    { '@type': 'ProfilePage', '@id': `${site}#page`, url: site, name: `${name}, portfolio`, inLanguage: 'en', dateCreated: '2026-12-31T00:00:00+05:30', dateModified: new Date().toISOString(), isPartOf: { '@id': `${site}#site` }, mainEntity: me },
    { '@type': 'WebSite', '@id': `${site}#site`, url: site, name: `${name}, portfolio`, publisher: me },
    person, ...made,
  ],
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
    .replace('<!-- person -->', () => `<script type="application/ld+json">${JSON.stringify(graph).replace(/</g, '\\u003c')}</script>`)
    .replace('<!-- words -->', () => words),
};

export default defineConfig({ plugins: [react(), tailwindcss(), forSearch] });
