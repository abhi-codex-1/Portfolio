/** Everything the page says about Abhijeet lives here, so text can change without touching the design. */
export const profile = {
  greeting: 'Namaste, I\u2019m',
  firstName: 'Abhijeet',
  lastName: 'Anand',
  role: ['Software & AI engineer', 'in the making'],
  about: 'Second-year computer science student at Parul University, Vadodara.',
  facts: [
    { value: '3', label: 'hackathons in 2026' },
    { value: '1st', label: 'place, Maadhyam media fest' },
    { value: '1', label: 'client website delivered' },
  ],
} as const;

/** Short labels on buttons and messages. */
export const ui = {
  skip: 'Skip intro',
  menu: 'Menu',
  soon: 'coming next',
  shortcuts: 'Keyboard shortcuts',
  motion: 'Motion',
  on: 'On',
  off: 'Off',
  choose: 'Choose a project',
  open: 'Open',
  code: 'See the code',
  certificates: 'Certificates',
  view: 'View',
  viewCertificate: 'View certificate',
  close: 'Close',
  previous: 'Previous',
  next: 'Next',
} as const;

export const about = {
  label: 'About me',
  title: ['Curious enough', 'to build it.'],
  lead: 'I\u2019m Abhijeet, a second-year computer science student in Vadodara. I love exploring new things, and that\u2019s how I found coding. When something makes me curious, I try to build it.',
  now: { before: 'So far that has meant web, mobile and 3D.', strong: 'Right now it\u2019s AI.', after: 'Away from the keyboard, you\u2019ll find me taking photographs.' },
  goal: 'I\u2019m looking for an internship.',
  sides: [
    { icon: 'code', title: 'I build', text: 'Web, mobile and 3D, from a rough idea to something you can open.' },
    { icon: 'team', title: 'I team up', text: 'Three hackathons in 2026, and most of my bigger ideas are built with friends.' },
    { icon: 'mic', title: 'I speak', text: 'Quarter-finalist at MIC Master 2025, a public speaking contest.' },
    { icon: 'camera', title: 'I photograph', text: 'First place in Lens and Lines, a photography challenge, in 2025.' },
  ],
} as const;

/** Skills can be traced to a project, course or certificate, except C++, Java, Python and MySQL, which Abhijeet stated himself. Each row stands beside a layer of the 3D key, top to bottom. */
export const skills = {
  label: 'My skills',
  title: ['What I', 'can build.'],
  lead: 'I can take an app from the screen you tap to the server behind it. I built FocuswFrnds that way on my own, and Saathi and HexRunner with friends.',
  layers: [
    { part: 'cap', title: 'Programming', tools: 'C, C++, Java, Python, JavaScript, TypeScript, HTML, CSS', proof: 'TypeScript in FocuswFrnds and HabitFlow' },
    { part: 'spring', title: 'Frontend', tools: 'React, Tailwind CSS, Three.js, Framer Motion', proof: 'FocuswFrnds, HabitFlow and Marvel Vault' },
    { part: 'housing', title: 'Backend', tools: 'Node.js, Express, Socket.IO, WebRTC', proof: 'Live rooms for up to 20 friends' },
    { part: 'board', title: 'Database and sign-in', tools: 'MySQL, Firebase, Supabase Auth', proof: 'HabitFlow\u2019s records, and accounts in both apps' },
  ],
  more: [
    { title: 'Mobile, with a team', tools: 'Swift, React Native' },
    { title: 'Tools', tools: 'Git, GitHub, Vite, Vercel' },
    { title: 'Learning now', tools: 'Generative AI, AWS' },
  ],
} as const;

export type SkillPart = (typeof skills.layers)[number]['part'];

/** The three projects the projector can show, and the work done with others. */
export const projects = {
  label: 'My projects',
  title: ['Don\u2019t read about it.', 'Open it.'],
  list: [
    {
      name: 'FocuswFrnds', summary: 'A 3D cinema hall where friends study together online.',
      detail: 'Open a room, send the link, and up to 20 friends can watch YouTube in sync, run a Pomodoro timer and take quizzes.',
      tools: 'React, TypeScript, Three.js, Socket.IO, WebRTC',
      live: 'https://focuswfrnds.vercel.app', code: 'https://github.com/abhi-codex-1/FocuswFrnds',
      picture: 'images/focuswfrnds.webp', alt: 'A FocuswFrnds room: a 3D cinema with rows of seats in front of a stage, and a list of the three people in it.',
    },
    {
      name: 'HabitFlow', summary: 'One place for your habits, workouts, meals and money.',
      detail: 'Tick off habits, keep a streak, and see your whole year on a 52-week heatmap. Only you can read your own records.',
      tools: 'React, TypeScript, Tailwind CSS, Firebase',
      live: 'https://habitflow-abhi.vercel.app', code: 'https://github.com/abhi-codex-1/HabitFlow',
      picture: 'images/habitflow.webp', alt: 'The HabitFlow dashboard, with today\u2019s progress and a schedule of habits to complete.',
    },
    {
      name: 'Marvel Vault', summary: 'A fan-made guide to Marvel\u2019s films, series and characters.',
      detail: 'Browse the timeline, look up a character, and save what to watch next. A fan project, not affiliated with Marvel.',
      tools: 'React, Framer Motion, Tailwind CSS',
      live: 'https://mcu-vault.vercel.app', code: 'https://github.com/abhi-codex-1/MCU',
      picture: 'images/marvel-vault.webp', alt: 'The Marvel Vault home page, featuring the film Iron Man.',
    },
  ],
  team: {
    title: 'Built with a team',
    list: [
      { name: 'Saathi', text: 'An iOS app for elderly care' },
      { name: 'HexRunner', text: 'A GPS running game, in development' },
      { name: 'BharatVerse', text: 'A game about India\u2019s heritage' },
      { name: 'BS Engineering', text: 'A client website' },
      { name: 'VIVAHA 3D', text: 'A wedding seating planner; I worked on AWS' },
    ],
  },
  also: { title: 'Also built', list: [{ name: 'VoteSmart', text: 'A voter information site' }] },
} as const;

export const education = {
  label: 'My education',
  title: ['Year two', 'of four.'],
  lead: 'I study computer science at Parul University and graduate in 2029.',
  rows: [
    { when: '2025 to 2029', title: 'B.Tech, Computer Science and Engineering', place: 'Parul Institute of Technology, Parul University', result: 'CGPA 8.27 so far', best: true },
    { when: '2022 to 2024', title: 'Class XII', place: 'Rajkiyakrit Sr. Sec. School, Katari, Sheikhpura', result: '1st division' },
    { when: '2021 to 2022', title: 'Class X', place: 'St Marys English Public School, Barbigha', result: '1st division' },
  ],
  certificates: [
    {
      title: 'Generative AI', line: '30-hour course, Parul University, 2026', picture: 'images/certificate-generative-ai', size: [1075, 834],
      alt: 'Generative AI certificate, awarded to Abhijeet Anand, Parul University, 2026',
    },
    {
      title: 'Portfolio website and chatbot', line: 'Parul Institute of Technology, 2026', picture: 'images/certificate-portfolio-chatbot', size: [1200, 1697],
      alt: 'Portfolio website and chatbot certificate, awarded to Abhijeet Anand, Parul Institute of Technology, 2026',
    },
    {
      title: 'Red Hat Campus Connect', line: 'Session attended, 2026', picture: 'images/certificate-red-hat-session', size: [1600, 900],
      alt: 'Red Hat Campus Connect, session attended, awarded to Abhijeet Anand, Red Hat Academy with Parul University, 2026',
    },
  ],
} as const;

/** The first place comes first; the hackathons follow, newest first. He took part in them: never "won". */
export const wins = {
  label: 'My wins',
  title: ['Show up.', 'Ship it.'],
  lead: 'One first place in photography, and three hackathons in 2026, each with a project built in a team.',
  rows: [
    { when: 'Sep 2025', title: 'Lens and Lines', place: 'A photography challenge at Maadhyam, Parul University\u2019s media fest.', result: '1st place', best: true },
    { when: 'Dec 2026', title: 'Winter Hacks', place: 'VIVAHA 3D, a wedding seating planner. I worked on AWS.', result: 'Took part' },
    { when: '2026', title: 'Smart India Hackathon', place: 'BharatVerse, a game about India\u2019s heritage.', result: 'College round' },
    { when: 'Aug 2026', title: 'IndeHub x RevenueCat', place: 'Saathi, an iPhone app for elderly care.', result: 'Took part' },
  ],
  certificates: [
    {
      title: 'Lens and Lines', line: '1st place, 2025', picture: 'images/certificate-lens-and-lines', size: [1240, 1754],
      alt: 'Lens and Lines certificate, 1st place, awarded to Abhijeet Anand, Maadhyam, Parul University, 2025',
    },
    {
      title: 'Winter Hacks', line: 'Participation, Dec 2026', picture: 'images/certificate-winter-hacks', size: [1600, 1131],
      alt: 'Winter Hacks certificate of participation, awarded to Abhijeet Anand, WeMakeDevs with AWS Builder Center, 2026',
    },
    {
      title: 'Smart India Hackathon', line: 'College round, 2026', picture: 'images/certificate-smart-india-hackathon', size: [1600, 900],
      alt: 'Smart India Hackathon certificate of participation, college round, awarded to Abhijeet Anand, Parul University, 2026',
    },
  ],
} as const;

export const resume = {
  label: 'My resume',
  title: ['One page.', 'Take it.'],
  lead: 'My education, skills and projects on one page, ready to print or forward.',
  download: 'Download my resume',
  note: 'PDF, one page',
  open: 'Open it here',
  openLarge: 'Open my resume',
  file: 'Abhijeet-Anand-Resume.pdf',
  page: { title: 'My resume', line: 'PDF, one page', picture: 'images/resume-page', size: [1600, 2263], alt: 'The resume of Abhijeet Anand. The PDF has the same text.' },
} as const;

export const contact = {
  label: 'Contact me',
  title: ['Plug me into', 'your team.'],
  lead: 'I\u2019m looking for an internship in software or AI. Write to me about a role, or ask me anything about the projects on this page.',
  email: 'lex.abhijeet14@gmail.com',
  write: 'Write me an email',
  copy: 'Copy address',
  copied: 'Address copied',
  failed: 'Couldn\u2019t copy. Please select the address instead.',
  linkedin: 'Open my LinkedIn',
  github: 'See my GitHub',
  home: 'Back to the start',
  end: 'Made with React, TypeScript, Three.js and Blender. And a lot of curiosity.',
} as const;

export type KeyAction =
  | { name: string; kind: 'section'; to?: string } // `to` is the id of the section, once it is built
  | { name: string; kind: 'link'; href: string }
  | { name: string; kind: 'replay' };

/** What each key on the 3D keypad does. */
export const keyActions = {
  A: { name: 'About', kind: 'section', to: 'about' },
  S: { name: 'Skills', kind: 'section', to: 'skills' },
  P: { name: 'Projects', kind: 'section', to: 'projects' },
  E: { name: 'Education', kind: 'section', to: 'education' },
  W: { name: 'Wins', kind: 'section', to: 'wins' },
  R: { name: 'Resume', kind: 'section', to: 'resume' },
  G: { name: 'GitHub', kind: 'link', href: 'https://github.com/abhi-codex-1' },
  L: { name: 'LinkedIn', kind: 'link', href: 'https://www.linkedin.com/in/abhijeet2102' },
  H: { name: 'Home', kind: 'replay' },
  AskmyAI: { name: 'Ask my AI', kind: 'section' },
  C: { name: 'Contact', kind: 'section', to: 'contact' },
} satisfies Record<string, KeyAction>;

export type KeyName = keyof typeof keyActions;

/** The short menu at the foot of the first page. */
export const menu = ['A', 'S', 'P', 'C'] as const;
