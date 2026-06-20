# IHEA — Italian Hospital Equipment Agency

A multilingual corporate website I designed and built for **IHEA (Italian Hospital Equipment Agency)**, a supplier of hospital and medical equipment.

🔗 **Live site:** https://ihea.it

This repository is a **static snapshot** of the live site, captured so the work can be browsed and showcased directly on GitHub (and hosted for free via GitHub Pages).

---

## Preview

![Language selection splash](screenshots/screenshot-01.png)

| | |
|---|---|
| ![](screenshots/screenshot-02.png) | ![](screenshots/screenshot-03.png) |
| ![](screenshots/screenshot-04.png) | ![](screenshots/screenshot-05.png) |
| ![](screenshots/screenshot-06.png) | ![](screenshots/screenshot-07.png) |

---

## What's in here

The site has **4 languages**, each with the **same 4 pages** (content fully translated):

| Page | 🇬🇧 English | 🇮🇹 Italian | 🇫🇷 French | 🇸🇦 Arabic |
|------|-----------|------------|-----------|-----------|
| Home | `/en/home/` | `/it/casa/` | `/fr/accueil/` | `/ar/الرئيسية/` |
| About Us | `/en/about-us/` | `/it/chi-siamo/` | `/fr/a-propos/` | `/ar/من-نحن/` |
| Equipment & Services | `/en/equipment-services/` | `/it/attrezzature-e-servizi/` | `/fr/equipements-et-services/` | `/ar/المعدات-والخدمات/` |
| Contact Us | `/en/contact-us/` | `/it/contattaci/` | `/fr/contactez-nous/` | `/ar/تواصل-معنا/` |

A language-selection splash (`index.html`) is the entry point. The Arabic version is fully **right-to-left (RTL)**.

## Built with

- **WordPress** (CMS)
- **Kadence** theme as the base
- **Polylang** for the 4-language setup
- **WPForms** for the contact form
- Custom page layouts and content authored per page

## Repository layout

```
index.html              Language-selection splash (entry point)
en/  it/  fr/  ar/       The 4 pages for each language
wp-content/              Theme CSS/JS, plugin assets, and uploaded media
wp-includes/             WordPress core front-end scripts
screenshots/             Page previews
tools/                   The Node scripts used to capture this static snapshot
```

## Viewing it locally

It's plain static HTML — just open `index.html` in a browser, or serve the folder:

```bash
npx serve .
# or
python -m http.server
```

## Hosting it on GitHub Pages

In this repo: **Settings → Pages → Build from branch → `main` / root**. Your snapshot goes live at `https://<username>.github.io/<repo>/`.

---

### Note

This is a static, read-only capture for portfolio purposes — the contact form and other server-side features are live only on https://ihea.it. Bundled third-party assets (Kadence, WPForms, jQuery) remain under their respective licenses; the original design, content, and structure are my own work.
