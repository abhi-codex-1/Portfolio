# Abhijeet Anand | Portfolio

[![The first page: the word PORTFOLIO, a 3D keypad and my name](public/share.jpg)](https://abhijeetanandportfolio.vercel.app)

My portfolio is a 3D keypad, and every key opens a part of the site.

**[Open it live](https://abhijeetanandportfolio.vercel.app)**

## Try these keys

| Key | Opens | Key | Opens |
|:-:|---|:-:|---|
| **A** | About me | **R** | Resume |
| **S** | Skills | **C** | Contact |
| **P** | Projects | **G** | GitHub |
| **E** | Education | **L** | LinkedIn |
| **W** | Wins | **H** | Home, and plays the intro again |

You can also click the keys, tap them on a phone, or just scroll. "Ask my AI" is coming next.

## What's inside

- **An intro that is also the loading screen:** a key falls and fills with light as the page loads, then the keypad comes together.
- **An object for each section:** a badge you can drag and swing, a key that opens into its layers, a projector that shows my projects, and a cable that plugs in when you reach for the email button.
- **Light baked in Blender,** so the 3D keeps its look without heavy lighting in the browser.
- **Options for everyone:** motion and keyboard shortcuts can be switched off from the menu, and the main text can be read without JavaScript.

## Built with

| Part | Tools |
|---|---|
| Site | React, TypeScript, Vite |
| 3D | Three.js, Blender |
| Styling | Tailwind CSS and plain CSS |
| Hosting | Vercel |

I built it with a lot of help from AI tools.

## Run it on your computer

You need [Node.js](https://nodejs.org) 22.12 or newer.

```bash
git clone https://github.com/abhi-codex-1/Portfolio.git
cd Portfolio
npm install
npm run dev
```

Then open http://localhost:5173. `npm run build` checks the types and makes the finished site in `dist`.

## Where things are

```text
src/data/profile.ts   all the text and links
src/components/       the sections of the page
src/three/            the 3D scenes
public/               models, textures, pictures and the resume
```

## Contact

I'm a second-year computer science student at Parul University, looking for an internship in software or AI.

[Email](mailto:lex.abhijeet14@gmail.com) | [LinkedIn](https://www.linkedin.com/in/abhijeet2102) | [GitHub](https://github.com/abhi-codex-1)

## Copyright

Copyright © 2026 Abhijeet Anand. All rights reserved. You're welcome to read the code and learn from it, but please ask before reusing any of it. My resume, certificates and personal details may not be reused. See [LICENSE](LICENSE).
