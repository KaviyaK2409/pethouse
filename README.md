# 🏠 PetHouse – Simple Pet Adoption Website

A pet adoption website where people can browse dogs and cats, watch a short clip of each one, find the pets that suit their home, and apply to adopt with a form that checks every field.

Built with plain **HTML, CSS and JavaScript**. No frameworks and no build step.

## Task checklist

| Requirement | Where it is done |
|---|---|
| Show pet profiles using `<img>` and `<video>` | Each card uses an `<img>`. Hovering a card plays that pet's `<video>` clip. The **Watch & meet** profile dialog plays the full clip with controls, and the hero has a montage `<video>`. |
| Filter pets by type or age with JavaScript | `js/app.js` → `matches()` filters by **type** (dog/cat) and **age** (puppy/kitten, young, adult, senior). It also filters by gender, size, name/breed search and saved favourites, and sorts 6 ways. |
| Adoption form that checks the details | `js/app.js` → `rules{}` checks 10 fields as you type. It shows a message under each field and an error summary on submit, and gives a reference number when the form is valid. |
| Upload to GitHub using Git | See [Push to GitHub](#push-to-github) below. |

## Extra features

- **Find-my-match quiz:** 4 questions (home, activity, kids, other pets) give each pet a match % and sort the gallery.
- **Favourites:** the ♥ button saves a pet in `localStorage`, and the "Saved only" filter shows just those pets.
- **Remembers filters** between visits.
- **"Application sent" badge** appears on a pet after you apply.
- **Responsive** from 360 px phones up to wide screens. **Dark mode** follows the system setting.
- **Accessible:** keyboard navigation, visible focus, ARIA error messages, skip link, alt text, reduced-motion support.
- **Light to load:** each clip loads only when you hover the card.

## Form validation rules

| Field | Rule |
|---|---|
| Pet | Must be chosen |
| Full name | At least 3 characters, letters, spaces, `.` `'` `-` only |
| Age | Whole number, 18–100 |
| Email | Valid format, e.g. `name@example.com` |
| Mobile | Indian mobile number: 10 digits starting 6–9, `+91` optional |
| City | Letters only, at least 2 characters |
| Visit date | From tomorrow up to 60 days ahead, not a Monday (shelter closed) |
| Home type | One option must be selected |
| Reason | At least 30 characters (live counter) |
| Agreement | Checkbox must be ticked |

## Project structure

```
pethouse/
├── index.html          # page structure
├── css/style.css       # all styles (light + dark)
├── js/pets.js          # pet data (20 pets)
├── js/app.js           # filters, quiz, dialog, form validation
└── assets/
    ├── img/            # pet photos (480×600 JPG)
    └── video/          # pet clips + hero montage (MP4, H.264)
```

## Run it locally

Open `index.html` in a browser, or run a small server:

```bash
cd pethouse
python -m http.server 8000
# open http://localhost:8000
```

## Push to GitHub

1. Create a new **empty** repository on GitHub called `pethouse`. Do not add a README.
2. In a terminal inside the `pethouse` folder, run:

```bash
git init
git add .
git commit -m "PetHouse: pet adoption website with filters, videos and validated form"
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/pethouse.git
git push -u origin main
```

3. **Optional, to get a live link:** on GitHub go to **Settings → Pages → Branch: `main` / root → Save**. Your site will be at `https://YOUR-USERNAME.github.io/pethouse/`.

## Credits

- Dog photos: [Dog API image collection](https://github.com/jigsawpieces/dog-api-images) (Stanford Dogs dataset and community submissions).
- Cat photos: Kaggle *Dogs vs. Cats* dataset (Asirra / Petfinder), via [this mirror](https://github.com/laxmimerit/dog-cat-full-dataset).
- The video clips were made from these photos with FFmpeg.
- Fonts: Baloo 2 and Figtree from Google Fonts.
- The shelter, pet names and stories are made up for this demo.
