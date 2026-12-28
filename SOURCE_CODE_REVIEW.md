# Source code review notes

These notes are for Firefox Add-ons reviewers. They say how to rebuild the
Firefox package of Anew from this source archive, and which servers the add-on
contacts.

## Build environment

- Node.js 24.15.0. The repository pins it in `.node-version`, which this
  archive leaves out with the other dotfiles.
- pnpm 10.27.0, as pinned by `packageManager` in `package.json`. With
  Corepack enabled (`corepack enable`), running `pnpm` in this folder uses that
  version.
- macOS, Linux, or Windows. The build needs no other system tools.

Dependencies come from the public npm registry. The project has no `.npmrc`
and uses no private registry. `pnpm-lock.yaml` pins every package version and
its checksum.

## Build steps

Run these commands from the folder that holds this file:

1. `pnpm install --frozen-lockfile`
2. `pnpm zip:firefox`

The build writes two outputs:

- `.output/firefox-mv3/`: the unpacked add-on.
- `.output/anew-<version>-firefox.zip`: the package to compare with the
  submitted one. `<version>` is the `version` in `package.json`.

The files in the package must be identical to the submitted package when you
build from this source archive.

## What the build does

`pnpm zip:firefox` runs [WXT](https://wxt.dev), which builds the add-on with
Vite. The Vite pipeline does three things beyond bundling:

- [StyleX](https://stylexjs.com) compiles the style objects in the source
  into static CSS files.
- The [React Compiler](https://react.dev/learn/react-compiler) adds
  memoization to React components through a Babel pass.
- Vite minifies the JavaScript and CSS.

WXT then writes `manifest.json` from `wxt.config.ts` and zips the output. The
source is TypeScript and TSX under `entrypoints/`, with static files under
`public/`. The build generates the add-on icons from `assets/logo.png`.

## Network access

Anew has no server, account, analytics, or telemetry. Bookmarks, settings, and
read state stay in the browser's own storage. The add-on contacts these
destinations, and no others:

| Destination                               | When                                                                                                                         | What it sends                                                                                                   |
| ----------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `api.open-meteo.com`                      | The optional weather feature is on. It is off by default, and Firefox asks the user for location consent before it turns on. | The coordinates of the city the user chose, to get the current weather.                                         |
| `geocoding-api.open-meteo.com`            | The weather feature is on, and the user searches for a city or changes the page language.                                    | The city name the user typed, or a place ID, to find the city or name it in the new language.                   |
| `api.bigdatacloud.net`                    | The weather feature is on, and the user clicks **Use current location**.                                                     | The coordinates from the browser's geolocation API, to get the city name.                                       |
| Feed sites the user adds                  | The user adds an RSS feed, or the page refreshes the feeds the user added.                                                   | A plain request for the feed, without cookies. Images in posts load from the addresses that the feed gives.     |
| Google, Bing, DuckDuckGo, or Brave Search | The user submits a search from the search box.                                                                               | The search text. The tab navigates to the search engine's results page. The add-on makes no request of its own. |

The manifest declares `data_collection_permissions` with `required: ["none"]`
and `optional: ["locationInfo"]` for the weather feature. The weather code
checks that consent before every request, in
`entrypoints/newtab/weather/api/consent.ts` and
`entrypoints/newtab/weather/api/weather.ts`. Feed requests go only to the
sites that the user adds. Anew does not declare them as data collection.

## Validator warnings

The add-on validator reports three warnings. They all come from bundled
third-party libraries, and none of them handles user data:

- `DANGEROUS_EVAL` in `chunks/layout.stylex-*.js`: Zod calls `Function("")`
  once inside `try`, to test whether the page allows code evaluation. The
  default content security policy for extension pages blocks evaluation, so
  the test fails and Zod validates without generated code. Anew's own code
  never evaluates strings.
- `UNSAFE_VAR_ASSIGNMENT` in `chunks/start-*.js`, reported twice: React DOM
  assigns `innerHTML` when an element has the `dangerouslySetInnerHTML` prop,
  once on the first render and once on updates. Anew never uses that prop.
