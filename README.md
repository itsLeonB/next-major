# NextMajor

NextMajor is a bilingual study planner for exploring universities and scholarships, tracking deadlines, and preparing applications.

[Open the live site](https://nextmajor-journey-v7-84fc.ellion-bless-2935.chatgpt.site/)

## Run locally

Open `dist/index.html` in a browser, or serve the site from the repository root:

```sh
python -m http.server 8000 --directory dist
```

Then visit `http://localhost:8000`. The browser stores profiles, plans, and preferences locally for each site address.

## Build and test

```sh
python -X utf8 build.py
node --test tests/*.test.cjs
```

The build embeds the source, catalog, and artwork in `dist/index.html`.

## Fullstack design

See the [fullstack release design](docs/fullstack-design.md) for the target stack and scope.
