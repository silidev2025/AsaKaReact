# How this app is put together

A short guide to finding your way around the code. It grows with each feature.

## How the app starts

1. The browser opens `index.html`. It has an empty `<div id="root">` and loads `src/main.tsx`.
2. `src/main.tsx` puts the `<App />` component into that div.
3. `src/App.tsx` looks at the web address. For `/changelog` it shows the changelog page; otherwise the map (`<CampusMap />`) with the home screen on top (`<Home />`). The install and update prompts appear on both.
4. Each feature lives in its own folder in `src/features/`.
5. What has to reach other devices or the YourRoute team (profiles, favorites, schedules, reports) is also saved on the server, a Spring Boot app in `backend/`. The app works without it; see "Saving to the server" below and `backend/README.md`.

## Where things live

| Folder or file | What goes there | Example |
| --- | --- | --- |
| `.env` | Settings that change per site or computer: app name, map key | `VITE_MAPTILER_KEY=...` |
| `src/data/` | Facts about the campus and the app, as JSON. No code. | building names, contact link, developers |
| `src/data/catalog/` | Rooms, buildings, colleges, divisions and classes, made from the database. Don't edit by hand. | `rooms.json` |
| `data/info.db` | The room database (SQLite). The source of the catalog. | |
| `scripts/` | Tools you run by hand, not part of the app | `export-data.mjs` |
| `src/components/` | UI pieces shared by several features | `Modal.tsx` |
| `CHANGELOG.md` | Release notes shown on the changelog page | |
| `src/config/` | How the app looks and behaves: numbers, speeds, sizes | map zoom, fly-to speed |
| `src/styles/theme.css` | Colors, shadows and rounded corners | `--color-primary` |
| `src/lib/` | Helper functions that aren't React components | coordinate math, loading data |
| `src/hooks/` | Reusable React hooks | `useOnlineStatus()` |
| `src/store/` | State shared by several features | the map, the active building |
| `src/features/<name>/` | One feature: its components, its CSS, its own hooks | `campus-map/` |
| `public/` | Files served as they are: icons, fonts, the map style, the floor plan guide's 3D model | `liberty-customized.json` |
| `art/guide/` | The Blender scripts that make the floor plan guide's 3D model, its pictures, and the Blender file. Not part of the app | `build_all.py` |
| `backend/` | The server (Spring Boot, Java): profiles, favorites, schedules, reports. Its own guide is `backend/README.md` | `ProfileController.java` |

The rule: **no hardcoded values inside components.** A number, color, text or address that someone might want to change goes in `.env`, `src/data/`, `src/config/` or `theme.css`, and the component reads it from there.

## How to change common things

| I want to... | Edit |
| --- | --- |
| Add, rename or move a building label | `src/data/buildings.json` |
| Change the campus center or how far the map can pan | `src/data/campus.json` |
| Change the starting zoom, tilt or turn of the map | `startView` in `src/config/map.ts` |
| Make the fly-to faster or slower | `buildingFlyDurationMs` in `src/config/map.ts` |
| Make the slow circling faster or slower | `orbitSecondsPerTurn` in `src/config/map.ts` |
| Show building labels from further out | `buildingLabelsMinZoom` in `src/config/map.ts` |
| Change the maroon or any other color | `src/styles/theme.css` |
| Change the app name or description | `.env` |
| Use a different map key | `.env.local` (your own computer) or `.env` (everyone) |
| Change the offline sketch's roads or lawns | `src/data/offline-sketch.json` |
| Update room or class data | Edit `data/info.db` (for example with DB Browser for SQLite), then run `npm run data:export` |
| Change the "Last updated" date, contact link, tagline or banner photo | `src/data/app-info.json` |
| Add or change a developer on the welcome window | `src/data/developers.json` (photos go in `public/developers/`) |
| Add release notes | `CHANGELOG.md` (start each version with `## version - date`) |
| Change the version number | `version` in `package.json` |
| Make windows open or close faster | `MODAL_ANIMATION` in `src/config/ui.ts` |
| Show the install prompt on your real site | add it to `showOnHosts` in `src/config/ui.ts` |
| Add a new pop-up window | add its name in `src/store/modalStore.ts`, its content in `src/features/home/ModalHost.tsx` |
| Add a CIT-U room (searchable, listed under its building) | `src/data/campus-rooms.json`: its code and the short name of its building |
| Show more or fewer rooms per page in a building's list | `roomsPerPage` in `src/config/search.ts` |
| Make the fly-to after a search faster or slower | `resultFlyDurationMs` in `src/config/map.ts` |
| Make the phone bottom sheet taller or shorter | `phoneSheetHeightPercent` in `src/config/layout.ts` |
| Write directions for a room | add `"directions": "..."` to the room in `src/data/campus-rooms.json` |
| Write directions to a building | add `"directions": "..."` to the building in `src/data/buildings.json` |
| Change the Contribute form link | `contributeUrl` in `src/data/app-info.json` |
| Change the timetable's hours, days or class colors | `src/config/schedule.ts` |
| Change the timetable's header, time column or line colors | `--color-timetable-...` in `src/styles/theme.css` |
| Add a building or room to the Directory | nothing extra: it lists everything in `src/data/buildings.json` and `src/data/campus-rooms.json` |
| Use a different walking-route service | `routingUrl` and `routingProfile` in `src/config/directions.ts` |
| Change the area where location works | `locationBounds` in `src/data/campus.json` |
| Test directions away from campus | add `?mockLocation=123.881021,10.29485` (longitude, latitude) to the address; the orange dot can be dragged |
| Change how long pop-up messages stay | `TOAST.durationMs` in `src/config/ui.ts` |
| Change the route, dot or message colors | `--color-primary`, `--color-location...`, `--color-toast-...` in `src/styles/theme.css` |
| Change the trending searches | `trending` in `src/data/search.json` |
| Change the search box hint text | `placeholder` in `src/data/search.json` |
| Show more or fewer suggestions or recent searches | `src/config/search.ts` |
| Change the search box width on computers | `sidePanelWidthRem` in `src/config/layout.ts` |
| Add step-by-step directions to a room | add the room (its floor and place along the corridor) to its building's `rooms` in `src/data/floor-plans.json`; the route is worked out from that |
| Change how close the GPS must be to count a route step as reached | `arrivalRadiusMeters` in `src/config/route.ts` |
| Change the wording of route steps | `text` in `src/config/route.ts` |
| Draw another building in 3D | add its floors, stairs, rooms and entrance, and where it sits on the map (`anchor`, `bearing`), to `src/data/floor-plans.json` |
| Change the 3D view's colors, camera, or the guide's height and speed | `src/config/floorPlan.ts` |
| Change the guide's 3D model (face, hair, uniform, walk) | the scripts in `art/guide/`, then export it again (see "The guide's 3D model" under FloorPlan) |
| Change the "What's wrong?" choices, the floors, or the report status words | `src/data/report-options.json` |
| Change the program suggestions in the profile form | `src/data/programs.json` |
| Change the text "Try the example" fills in | `src/data/schedule-example.txt` |
| Let a user keep more favorites or classes | `src/config/lists.ts`, and the same number on the server (`MAX_FAVORITES` in `FavoriteService.java`, `MAX_CLASSES` in `ScheduleService.java`) |
| Change how long "Tap again to delete" waits | `CONFIRM_STEP.resetAfterMs` in `src/config/ui.ts` |
| Use a server on another address | `VITE_API_URL` or `VITE_API_PROXY_TARGET` in `.env` |
| Change the admin key for reviewing reports | `yourroute.admin-key` in `backend/src/main/resources/application.properties` |

## React ideas used so far

Each one is explained in a comment where it first appears in the code.

| Idea | What it means | First seen in |
| --- | --- | --- |
| Component | A function that returns what to show (JSX) | `src/App.tsx` |
| Props | Inputs passed to a component, like function arguments | `BuildingLabel.tsx` |
| `useState` | A component's own memory; changing it re-renders | `CampusMap.tsx` |
| `useEffect` | Code that runs after drawing, with optional cleanup | `CampusMap.tsx`, `useCameraOrbit.ts` |
| `useRef` | Memory that does not cause a re-render | `useCameraOrbit.ts` |
| `useCallback` | Keeps the same function between renders | `useCameraOrbit.ts` |
| Custom hook | Your own `use...` function that bundles hooks | `useCameraOrbit.ts`, `src/hooks/` |
| Store (zustand) | State shared across components | `src/store/mapStore.ts` |
| CSS modules | CSS that only applies to the component that imports it | `CampusMap.module.css` |
| Rendering a list | `array.map()` with a `key` on each item | `CampusMap.tsx` |
| Showing something conditionally | `{condition && <Thing />}` | `CampusMap.tsx` |
| Showing nothing | `return null` | `Modal.tsx` |
| `children` | Whatever is placed between a component's tags | `Modal.tsx` |
| Fragment | `<>...</>` groups elements without an extra box | `Home.tsx` |
| Controlled input | A checkbox or text box whose value lives in state | `WelcomeModal.tsx` |
| Updater function | `setValue((current) => ...)` when the new value depends on the old | `useInstallPrompt.ts` |
| Animating out | Keeping something on screen until its closing animation ends | `usePresence.ts` |
| Raw HTML | `dangerouslySetInnerHTML`, only for trusted text | `ChangelogPage.tsx` |
| Ref to an element | `useRef` pointing at a page element, to call `.focus()` on it | `Search.tsx` |
| Listening to the keyboard | `window.addEventListener` in a `useEffect`, removed in the cleanup | `Search.tsx` |
| Reading a store outside rendering | `useQueryStore.getState()` inside an event listener | `Search.tsx` |
| Derived values | Values worked out from state on each render instead of kept in their own state | `Suggestions.tsx` |
| Lookup table | An object that maps a value to what to use for it, instead of if/else | `SuggestionItem.tsx` |
| Component in a variable | `const Icon = ...; <Icon />` (must start with a capital letter) | `SuggestionItem.tsx` |
| Type guard | `value is SearchItem`, checking data that comes from outside the code | `src/lib/search.ts` |
| A table of components | Picking which component to show from an object, by a value | `SidePanel.tsx` |
| `key` to start fresh | A new `key` makes React throw away a component's state and build it again | `SidePanel.tsx` |
| Effect that follows state | `useEffect` that moves the map whenever the picked result changes | `useFlyToResult.ts` |
| Returning early | Showing something simpler (like "Room not found.") before the main JSX | `RoomDetails.tsx` |
| Reusing a small component | One `Directions` component used twice with different text | `Directions.tsx` |
| Loading data in an effect | Start loading in `useEffect`, store the result in state, ignore answers that arrive too late | `useRoomClasses.ts` |
| Loading a file only when needed | `import("...")` written like a function, which Vite turns into a separate download | `src/lib/catalog.ts` |
| Promise, `async` and `await` | A value that arrives later, and waiting for it | `src/lib/catalog.ts` |
| Rules of hooks | Hooks run on every render in the same order, never inside an `if` | `ScheduleWindow.tsx` |
| `disabled` button | A button that is greyed out and ignores clicks | `ClassesSection.tsx` |
| Inline style from data | `style={{ top: ..., height: ... }}` worked out per item | `Timetable.tsx` |
| State that belongs to one component | The filter text lives in `useState` in the window, not in a store | `DirectoryWindow.tsx` |
| Passing a function down | The window hands `onPick` to each card; the card calls it when tapped | `BuildingCard.tsx` |
| Browser APIs in a store | The Geolocation API (`watchPosition`) started from a store action | `src/store/locationStore.ts` |
| `fetch` | Asking a web service for data and reading its JSON answer | `src/lib/routing.ts` |
| Stores working together | One store calling another with `getState()` (clearing the search also clears the route) | `src/store/queryStore.ts` |
| Map layers from React | `<Source>` holds a shape, `<Layer>` says how to paint it | `RouteLine.tsx` |
| Reading theme colors in code | `getComputedStyle` for places CSS can't reach, like the map canvas | `src/lib/theme.ts` |
| Forms | `<form onSubmit>` with `event.preventDefault()`, so the browser doesn't reload the page | `ProfileForm.tsx` |
| `try` / `catch` / `finally` | Show an error when an `await` fails, and turn off "Saving…" either way | `ProfileForm.tsx` |
| `useId` | A unique id, here linking a text box to its list of suggestions | `ProfileForm.tsx` |
| Loading a component only when needed | `React.lazy()`, with `<Suspense>` showing something while it downloads | `FloorPlanHost.tsx` |
| A non-React library in an effect | three.js draws inside a `<div>` React owns; the effect's cleanup frees it | `FloorPlanView.tsx` |
| A timer in an effect | `setTimeout` started in `useEffect` and cancelled in its cleanup | `useConfirmStep.ts` |
| Reading a file the user picked | `<input type="file">`, then `await file.text()` | `ImportScheduleWindow.tsx` |
| A component passed as a prop | `icon={Star}`, renamed to `Icon` so JSX can draw it | `SettingsWindow.tsx` |
| Offline first | Save on the device first, mark it unsynced, send it when the server can be reached | `src/lib/serverSync.ts` |

## Features

### CampusMap (`src/features/campus-map/`)

| File | Job |
| --- | --- |
| `CampusMap.tsx` | The map itself: 3D buildings, the campus pin, building labels, offline switch |
| `BuildingLabel.tsx` | One building label (name tag and icon) |
| `OfflineMap.tsx` | The drawn sketch shown offline when the real map can't load |
| `useCameraOrbit.ts` | Flies the camera to a building and slowly circles it |
| `cameraPadding.ts` | Keeps the focused building clear of the side panel or bottom sheet |
| `*.module.css` | Styles for the above |

It also uses `src/lib/offlineMapCache.ts`. That file saves the map files for offline use, working out which files from the map style and the campus bounds.

### Home (`src/features/home/`)

The interface over the map, plus the pop-up windows.

| File | Job |
| --- | --- |
| `Home.tsx` | The see-through layer over the map; opens the welcome window on a first visit |
| `StatusBar.tsx` | Rooms-with-directions progress, last updated date, Contact, Developer, version |
| `WelcomeModal.tsx` | The welcome window: banner, description, developers, Get Started, Don't show again |
| `ModalHost.tsx` | Shows whichever window `src/store/modalStore.ts` says is open |

Shared pieces it uses: `src/components/Modal.tsx` (the window frame), `src/hooks/usePresence.ts` (closing animation), `src/lib/catalog.ts` (room counts), `src/lib/storage.ts` (remembering "Don't show again").

### Search (`src/features/search/`)

The search box at the top of the home screen and its dropdown.

| File | Job |
| --- | --- |
| `Search.tsx` | The box itself: typing, the X button, Escape to empty it |
| `Suggestions.tsx` | Picks what the dropdown shows: recent, trending, matches, or "no match" |
| `SuggestionItem.tsx` | One row: icon, name with the typed letters in bold, arrow |
| `Search.module.css` | Styles, including when the dropdown is visible |

Shared pieces it uses:

| File | Job |
| --- | --- |
| `src/lib/search.ts` | The search logic as plain functions: finding matches, bolding, checking saved data |
| `src/store/queryStore.ts` | What is typed, what was picked, and the recent searches (saved in the browser) |
| `src/data/search.json` | Trending searches and the hint text |
| `src/data/campus-rooms.json` | The CIT-U rooms the search can find, each with its building |
| `src/config/search.ts` | How many suggestions and recent searches |

How a search flows:

1. A key press in the box calls `setInputValue` in the query store.
2. `Suggestions` re-renders and asks `getSuggestions(text)` for matches.
3. Clicking a row calls `selectResult(item)`: the box shows the name, the type becomes `"result"`, and the item goes to the front of the recent searches.
4. The side panel and the map react to the result (see SearchResults below).

Why the dropdown is sometimes visible without focus: when the box is empty it always shows recent or trending searches, as the original app does. While typing it only shows when the box has focus, and it hides once a result is picked.

### SearchResults (`src/features/search-results/`)

What happens after a result is picked: the side panel shows it, and the map flies to it.

| File | Job |
| --- | --- |
| `SidePanel.tsx` | The panel under the search box (a bottom sheet on phones). Picks which result panel to show from the `RESULT_PANELS` table |
| `BuildingResult.tsx` | The panel for a building: its name and the rooms inside it |
| `RoomList.tsx` | A list of rooms, a page at a time, with Previous and Next |
| `RoomRow.tsx` | One room: arrow, room code, number of classes. Tapping it picks that room |
| `useFlyToResult.ts` | Flies the map to the picked building (or a room's building), and back to the start when the search is cleared. Called from `CampusMap.tsx` |
| `*.module.css` | Styles for the above |

Where the data comes from:

- **Which rooms a building has:** `src/data/campus-rooms.json`. Each room names its building.
- **Class counts:** the database. `npm run data:export` counts the classes in each room and saves the count on the room (`classCount` in `src/data/catalog/rooms.json`), so the app doesn't have to load all 4,351 classes just to count them.

To add a panel for another kind of result, write its component and add it to `RESULT_PANELS` in `SidePanel.tsx`.

### RoomDetails (`src/features/room-details/`)

The side panel for a picked room. `SidePanel.tsx` shows it through the `room` entry in its `RESULT_PANELS` table.

| File | Job |
| --- | --- |
| `RoomDetails.tsx` | Room code, its building, the room's directions, "How to get to (building)", Open in Google Maps |
| `Directions.tsx` | A paragraph of directions, or "No directions? Contribute to YourRoute" when there are none |
| `RoomDetails.module.css` | Styles for both |

Where the data comes from:

- **The room and the building it's in:** `src/data/campus-rooms.json`
- **The building's full name, position and directions:** `src/data/buildings.json`
- **The Google Maps link:** made by `googleMapsUrl()` in `src/lib/links.ts` from the building's position (base address in `src/config/links.ts`)

### Schedule (`src/features/schedule/`)

"Classes in this room" at the bottom of the room panel, and the weekly timetable window.

| File | Job |
| --- | --- |
| `ClassesSection.tsx` | The heading, the Open schedule button, and the class list (or "No classes added yet.") |
| `ClassList.tsx` | One card per class: code and type, title, section, meeting times |
| `ScheduleWindow.tsx` | The schedule window's content, for the room picked in the search |
| `Timetable.tsx` | The weekly grid: days across, hours down, one colored block per meeting |
| `useRoomClasses.ts` | Loads a room's classes and gives `null` while they are still loading |
| `*.module.css` | Styles |

Shared pieces it uses:

| File | Job |
| --- | --- |
| `src/lib/schedule.ts` | Reads schedules like `TTh 01:00PM-02:30PM` into days and hours, picks each course's color, makes the timetable blocks |
| `loadClassesForRoom` in `src/lib/catalog.ts` | Downloads the classes file the first time a room with classes is opened, then filters it |
| `src/config/schedule.ts` | Hours, days and class colors of the timetable |

How the timetable places a block: hours are numbers on a 24-hour clock (1:30 PM is 13.5). A block's `top` is how far its start is from the first hour, and its `height` is how long it lasts, both as a percentage of the whole day. For example, 8:00 to 9:30 on a 7:00 to 20:00 grid is `top: 7.7%`, `height: 11.5%`.

Why the classes load separately: the classes file is about 730 KB. Rooms without classes never download it, and the app opens faster without it.

The window is the "schedule" entry in `src/store/modalStore.ts` and `src/features/home/ModalHost.tsx`.

### Directory (`src/features/directory/`)

Not in the original app. A window listing every CIT-U building, A to Z, with its rooms. It opens from "Browse all buildings" at the bottom of the search dropdown (shown when the search box is empty).

| File | Job |
| --- | --- |
| `OpenDirectoryButton.tsx` | The "Browse all buildings" row in the search dropdown |
| `DirectoryWindow.tsx` | The window: title, counts, filter box, and the building cards |
| `BuildingCard.tsx` | One building (tap to pick it) and a button per room (tap to pick the room) |
| `Directory.module.css` | Styles |

`src/lib/directory.ts` sorts the buildings and does the filtering, as plain functions. Picking something calls the same `selectResult` as the search, so the side panel and the map react exactly as they do for a search. The window is the "directory" entry in `src/store/modalStore.ts` and `src/features/home/ModalHost.tsx`.

### GetDirections (`src/features/get-directions/`)

The user's position, the "My Location" button, and the walking route after "Get Directions".

| File | Job |
| --- | --- |
| `GetDirectionsButton.tsx` | The button on the building and room panels: switches the GPS on and sets the destination |
| `LocationButton.tsx` | The round button beside the panel: switches the GPS on, then flies the map to the user |
| `UserLocationMarker.tsx` | The blue "you are here" dot (orange and draggable in test mode) |
| `useWalkingRoute.ts` | Asks for the route once both ends are known; falls back to a dashed straight line |
| `RouteLine.tsx` | Draws the route on the map |
| `useFitToRoute.ts` | Zooms the map so the whole route shows, clear of the panel |
| `GetDirections.module.css` | Styles for the button and the dot |

Shared pieces it uses:

| File | Job |
| --- | --- |
| `src/store/locationStore.ts` | The GPS: position, destination, where the route starts, and every location message |
| `src/lib/routing.ts` | The request to the walking-route service, and checking its answer |
| `src/lib/mockLocation.ts` | Reads a pretend position from the address, for testing off campus |
| `src/store/toastStore.ts` and `src/components/Toast.tsx` | Pop-up messages like "Location found!" |
| `src/config/directions.ts` | The route service, GPS settings, zoom and speeds |

How it flows:

1. "Get Directions" calls `requestLocation()` (the browser asks for permission the first time) and `setDestination(building position)`.
2. When the first position arrives, the store checks it is on campus and saves it as `routeOrigin`.
3. `useWalkingRoute` sees both ends and fetches the path. `RouteLine` draws it, and `useFitToRoute` zooms to it.
4. Picking another result or clearing the search removes the route.

The offline sketch (`OfflineMap.tsx`) draws the same route with the user and destination pins.

### Favorites (`src/features/favorites/`)

Star a room or building to find it again quickly.

| File | Job |
| --- | --- |
| `FavoriteButton.tsx` | The star beside a room's or building's name in the side panel |
| `FavoritesSection.tsx` | "Favorites" at the top of the search dropdown: the first few, and "See all" |
| `FavoritesWindow.tsx` | Every favorite; tap one to see it on the map, tap its star to take it out |
| `Favorites.module.css` | Styles |

The list lives in `src/store/favoritesStore.ts` and is saved in the browser. With a profile it is also saved on the server (see "Saving to the server" below).

### ImportSchedule, ImportResult and My schedule (`src/features/import-schedule/`)

The student pastes their study load (or opens a .txt or .csv file), checks what the app read, and saves it as their schedule.

| File | Job |
| --- | --- |
| `ImportScheduleWindow.tsx` | The paste box, Open file, Try the example, and Read schedule |
| `ImportResultWindow.tsx` | The classes that were read, each saying whether its room is on the map; the lines that couldn't be read; Save as my schedule |
| `MyScheduleWindow.tsx` | The saved schedule as a weekly timetable and a list; Clear schedule |
| `ClassCard.tsx` | One class: code, type, section, title, meetings, room, and its buttons |
| `NextClassHint.tsx` | "Next class: CSIT340 · Today 1:00 PM · GLE 201" in the search dropdown |
| `useClassActions.ts` | What a card's buttons do: show the room on the map, or report it missing |
| `ImportSchedule.module.css` | Styles |

Shared pieces it uses:

| File | Job |
| --- | --- |
| `src/lib/scheduleImport.ts` | Reads the pasted text into classes, and finds the next class. Plain functions; the rules are explained at the top of the file |
| `src/store/myScheduleStore.ts` | The saved classes, and the draft being checked in Import result |
| `src/lib/schedule.ts` | The same schedule reading and timetable the Schedule feature uses |
| `src/data/schedule-example.txt` | The text "Try the example" fills in |

How a line is read:

```
CSIT340   Industry Elective 1   G1        LEC    3       TTh 01:00PM-02:30PM   GLE 201
code      title                 section   type   units   schedule              room
```

The line is cut into columns at tabs (a table copied from the student portal), commas (a CSV file), or two or more spaces. Each column is recognized by how it looks, so the columns can be in a different order, except that the course code comes before the schedule and the room after it. A line with a schedule but no course code is another meeting of the class above it, like its lab.

How it flows:

1. Read schedule calls `parseScheduleText(text)`. The classes go into the store as a draft, and the Import result window opens.
2. The student removes any wrong classes and taps Save as my schedule, which calls `saveDraft()`. My schedule opens.

### SetUpProfile (`src/features/profile/`)

| File | Job |
| --- | --- |
| `SetUpProfileWindow.tsx` | Without a profile: New profile, or I have a code. With one: its code, the edit form, Remove from this device, Delete profile |
| `ProfileForm.tsx` | Name, student ID, program and year level. Shows the server's message under any field it refused |
| `ProfileCodeCard.tsx` | The profile's code, big, with a Copy button |
| `Profile.module.css` | Styles |

Shared pieces: `src/store/profileStore.ts` (the profile, saved in the browser), `src/lib/serverSync.ts` (`createProfile`, `updateProfile`, `linkProfile`, `deleteProfile`), `src/data/programs.json` (program suggestions; any text is allowed) and `src/hooks/useConfirmStep.ts` ("Tap again to delete").

There are no passwords: the code is the key. "I have a code" opens a profile made on another device. The favorites from both are combined, and the profile's saved schedule (if it has one) replaces the one on this device.

### Settings (`src/features/settings/`)

| File | Job |
| --- | --- |
| `SettingsButton.tsx` | The gear button beside the side panel |
| `SettingsWindow.tsx` | Profile, Your things (links to the other windows), Preferences, This device (recent searches, offline map, server status), Reset app |
| `Settings.module.css` | Styles |

Preferences are kept by `src/store/settingsStore.ts`. Reset app removes every key listed in `STORAGE_KEYS` (`src/config/storageKeys.ts`) and reloads the page; a profile on the server stays.

### Route (`src/features/route/`)

Step-by-step directions to a room, with a little guide on the map.

| File | Job |
| --- | --- |
| `StartRouteButton.tsx` | "Start route" on the room panel, for rooms that have a route |
| `RouteCard.tsx` | The card at the top of the side panel: the step, its instruction, Previous / Next, 3D floor plan, End |
| `RouteGuideMarker.tsx` | The guide standing at the current step on the map |
| `useFollowRoute.ts` | Hands each GPS position to the store, and points the camera at the next step |
| `Route.module.css` | Styles |

Shared pieces: `src/store/routeStore.ts` (the route, the step, live or demo), `src/lib/roomRoutes.ts` (works out each route from the floor plan), `src/config/route.ts` (arrival distance, camera, the words of the steps).

A route runs in one of two modes:

- **Live**: on campus with location on. When the GPS puts the user within `arrivalRadiusMeters` (10 m) of the next step, the route moves on to it.
- **Demo**: anywhere else. The guide stands at each step, and Previous / Next move it. Tapping Previous or Next during live mode switches to demo for the rest of the route, so the GPS doesn't pull the step back.

Routes aren't written by hand. `src/lib/roomRoutes.ts` works one out for every room drawn in a floor plan (`src/data/floor-plans.json`):

1. **Your location**, when the GPS knows it. If the GPS answers only after the route has started, the route switches to start from there. Without the GPS, the route starts at the entrance.
2. **The building's entrance**, from the floor plan's `entrance`.
3. **The stairs** that make the walk shortest, for a room above the ground floor. The route climbs one flight per floor.
4. **The room's door.**

Each step's spot on the map comes from its spot in the floor plan, turned into a map position with the plan's `anchor` (where the middle of the plan is on the map) and `bearing` (which way the corridor runs). For GLE, both come from the building's outline in the map data. So far GLE 201 is the only named room in a floor plan. Adding a room to `rooms` gives it a route.

### FloorPlan (`src/features/floor-plan/`)

A 3D view of a building's floors, drawn with three.js, with the walking guide. Ported from the GLE view of the original app.

| File | Job |
| --- | --- |
| `ViewFloorPlanButton.tsx` | "View 3D floor plan" on the room panel |
| `FloorPlanHost.tsx` | Shows the view when the store says it's open. Downloads it only the first time (`React.lazy`), because with three.js it is about 670 KB (the guide's model is another 880 KB, saved for offline use like the rest of the app) |
| `FloorPlanView.tsx` | The full-screen view: toolbar, step instruction, "Back to the guide". Creates the scene, and frees it on close |
| `scene/floorPlanScene.ts` | The 3D scene: renderer, camera, lights, drag and wheel controls, the animation loop |
| `scene/buildBuilding.ts` | Floors, walls, railings, pillars, stairs, room doors and labels, built from the floor plan data |
| `scene/guideModel.ts` | The walking guide: loads its 3D model (`public/models/guide.glb`), sizes it, and mixes its Walk and Idle animations each frame |
| `scene/guideFigure.ts` | A simple stand-in guide built from shapes: shown while the model loads, and kept if it can't load |
| `scene/routeRibbon.ts` | The route through the building; the part already walked fades away, and it's never drawn over the guide |
| `scene/sceneKit.ts` | Small three.js helpers (boxes, labels, materials) and freeing them |
| `FloorPlan.module.css` | Styles |

Shared pieces: `src/store/floorPlanStore.ts` (open or not, and for which room), `src/lib/floorPlans.ts` and `src/data/floor-plans.json` (the buildings, and turning spots in a plan into map positions), `src/config/floorPlan.ts` (colors, including the stand-in guide's uniform; camera; the guide's height and speed; the shape of the stairs).

How React and three.js work together: React owns the `<div>`, and three.js draws a canvas inside it. A `useEffect` in `FloorPlanView.tsx` creates the scene when the view opens, and its cleanup calls `dispose()`, which stops the animation loop and frees the graphics memory. Drag to turn around the guide, use the mouse wheel to zoom, and press Escape to close.

How the guide walks: each frame it moves part of the way to its next spot (`walkSpeed`). Its steps keep pace with the distance it moved, so its feet don't slide, up to two walking cycles a second; when it moves faster than that, it glides. As it slows down, the Walk animation fades into Idle.

#### The guide's 3D model (`art/guide/`)

The model is a student in the uniform: light blue short-sleeved shirt with the maroon and gold stripe, necktie, lanyard and ID card, wristwatch, dark grey trousers and black shoes. It's made by Python scripts that run inside Blender (5.x), so every part can be changed by editing a number and building again. Each part is described as a shape (for example "an ellipsoid here, blended into the skull"), and Blender turns the shapes into meshes.

| File | Job |
| --- | --- |
| `build_all.py` | Builds everything, in order. Start here |
| `guidekit.py` | Shared helpers: coordinates, materials, lofts, the shape-to-mesh tool |
| `build_head.py` | Head, face, ears, eyes, brows, and the skin colors of the face |
| `build_hair.py` | The hair: short faded sides, longer on top, swept up at the front |
| `build_arms.py` | Arms, hands and the watch |
| `build_shirt.py` | Shirt, collar, placket, buttons, the chest stripe |
| `build_accessories.py` | Tie, lanyard and ID card (its picture is generic: no real logo or name) |
| `build_legs.py` | Trousers and shoes |
| `rig.py` | The skeleton (21 bones), how the skin follows it, and the Walk, Idle and Pose animations |
| `materials.py` | Fine surface detail for the pictures only (skin, hair, fabric) |
| `scene_setup.py`, `render.py` | Lights and camera; renders the front, side, back, three-quarter and face pictures into `renders/` |
| `export.py` | Makes a light copy (about 25,000 triangles) and writes `public/models/guide.glb` |
| `guide-character.blend` | The finished Blender file, full detail (about 1.6 million triangles) |

To change the model, open Blender, then in its Python console:

```python
import sys
sys.path.insert(0, r"C:\path\to\AsaKaReact\art\guide")
import build_all
build_all.reload()          # read the edited scripts again
build_all.build()           # about 40 seconds
import render, export
render.render_all()         # the pictures, if wanted
export.export()             # the file the app loads
```

The face was modeled by eye from one front photo of a student who agreed to be the model, so it's a likeness, not a scan. The app shows the guide small, so it gets the light copy; the pictures in `renders/` show the full detail.

### FlagWrongInfo, ReportMissingRoom and SavedReports (`src/features/reports/`)

| File | Job |
| --- | --- |
| `FlagWrongInfoButton.tsx` | "Something wrong here? Flag it" on the room and building panels |
| `FlagWrongInfoWindow.tsx` | What's wrong (a choice), the details, and what it should say |
| `ReportMissingRoomButton.tsx` | "Report a missing room" when a search finds nothing |
| `ReportMissingRoomWindow.tsx` | Room code, building, floor and details |
| `SavedReportsWindow.tsx` | Every report sent from this device, with its status and the team's note |
| `useSubmitReport.ts` | Sending from either window: busy state, errors, and what happens after |
| `Reports.module.css` | Styles |

Shared pieces: `src/store/reportsStore.ts` (the reports, saved in the browser, and sending them), `src/lib/reportOptions.ts` and `src/data/report-options.json` (the choices and the status words).

A report is saved on the device first, then sent. Without internet it shows "Waiting to send" and goes by itself when the app is back online. Every report has its own id (`clientId`), so a report sent twice is still kept only once on the server. The team reads and answers reports through the admin endpoints (see `backend/README.md`).

### Saving to the server

| File | Job |
| --- | --- |
| `src/lib/api.ts` | `apiRequest()`: one request to the backend. When it fails it throws an `ApiError`; its `status` is 0 when there was no answer at all |
| `src/lib/serverSync.ts` | The profile actions, and loading and sending the favorites and the schedule |
| `src/hooks/useServerSync.ts` | Decides when to sync. `Home.tsx` calls it once |
| `src/config/api.ts` | The server address (from `.env`) and how long to wait for an answer |

The rule for favorites and the schedule:

1. A change is saved on the device first, and the list is marked **unsynced**.
2. With a profile and a connection, `useServerSync` sends the whole unsynced list. When the server has it, the mark is cleared. If sending fails, the mark stays, and the list is sent again when it changes, when the connection comes back, or when the app is opened again.
3. When the app opens or comes back online, it loads the server's copy, but never over a list that is still unsynced, because the device's copy is newer.

Sending the whole list each time keeps the server simple: the last list sent is always the newest, so there is nothing to merge.

### The backend (`backend/`)

The Spring Boot server. Each feature has a package with the same five parts (Controller, Service, Repository, entity, Dtos). How to run it, the API, and the admin key are in `backend/README.md`.

### App prompts (`src/features/pwa/`)

| File | Job |
| --- | --- |
| `UpdatePrompt.tsx` | "App ready to work offline" and "New content available" card; registers the service worker |
| `InstallPrompt.tsx` | The "Install YourRoute" bar |
| `useInstallPrompt.ts` | Decides when and how to offer installing |

### Changelog page (`src/features/changelog/`)

`ChangelogPage.tsx` shows `CHANGELOG.md` at `/changelog`, one card per version.
